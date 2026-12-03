import AsyncStorage from '@react-native-async-storage/async-storage';
import { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { AppNotification, NotificationType } from '../types/notifications';
import { onlineManager } from '@tanstack/react-query';
import { pushNotificationService } from './pushNotificationService';

const STORAGE_KEYS = {
  NOTIFICATIONS: '@masjid_notifications_list_v1',
  LAST_SYNC: '@masjid_notifications_last_sync_v1',
};

const MAX_HISTORY_LIMIT = 100;
const SEVENTY_TWO_HOURS_MS = 72 * 60 * 60 * 1000; // 72 hours

class NotificationService {
  private realtimeChannel: RealtimeChannel | null = null;
  private isSyncing = false;
  private syncPending = false;

  /**
   * Strict eligibility check for notifications:
   * 1. Requires valid installationCreatedAt and createdAt
   * 2. created_at must be >= installation_created_at (strictly rejects historical records created before installation)
   * 3. created_at must be within 72 hours of now (automatically pruned after 72 hours)
   * 4. If expires_at is present, it must be > now
   * Fails closed (returns false) if any parameter is missing or invalid.
   */
  public isNotificationEligible(
    notification: {
      createdAt?: string;
      expiresAt?: string;
      created_at?: string;
      expires_at?: string;
    },
    installationCreatedAt: string | null
  ): boolean {
    if (!installationCreatedAt) return false;

    const createdAtStr = notification.createdAt || notification.created_at;
    if (!createdAtStr) return false;

    const installTime = new Date(installationCreatedAt).getTime();
    const createdTime = new Date(createdAtStr).getTime();
    const now = Date.now();

    if (isNaN(installTime) || isNaN(createdTime)) {
      return false;
    }

    // 1. Strict installation boundary: reject anything created prior to this installation
    if (createdTime < installTime) return false;

    // 2. Strict 72-hour window: delete automatically after 72 hours from created_at
    if (now - createdTime > SEVENTY_TWO_HOURS_MS) return false;

    // 3. Authoritative expiration check (if explicit expires_at exists)
    const expiresAtStr = notification.expiresAt || notification.expires_at;
    if (expiresAtStr) {
      const expiresTime = new Date(expiresAtStr).getTime();
      if (!isNaN(expiresTime) && expiresTime <= now) return false;
    }

    return true;
  }

  /**
   * Enforces retention, installation boundary, and 100-record cap:
   * 1. Fails closed (returns empty array) if installationCreatedAt is unavailable.
   * 2. Filters strictly eligible items via isNotificationEligible.
   * 3. Sorts newest first.
   * 4. Caps history at 100 records: if unread >= 100, retains newest 100 unread records;
   *    otherwise keeps all unread and fills the remainder with newest read records.
   */
  public applyRetentionRules(
    notifications: AppNotification[],
    installationCreatedAt: string | null
  ): AppNotification[] {
    if (!installationCreatedAt) return [];

    // Filter strictly eligible notifications
    const valid = notifications.filter((item) =>
      this.isNotificationEligible(item, installationCreatedAt)
    );

    // Sort newest first
    valid.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    // Strict 100-record limit
    if (valid.length <= MAX_HISTORY_LIMIT) {
      return valid;
    }

    const unreadItems = valid.filter((n) => !n.isRead);
    const readItems = valid.filter((n) => n.isRead);

    // If unread records exceed 100, keep only the 100 newest unread records
    if (unreadItems.length >= MAX_HISTORY_LIMIT) {
      return unreadItems.slice(0, MAX_HISTORY_LIMIT);
    }

    // Keep all unread items, fill remainder up to 100 with newest read items
    const maxReadToKeep = MAX_HISTORY_LIMIT - unreadItems.length;
    const retainedReadItems = readItems.slice(0, maxReadToKeep);

    const result = [...unreadItems, ...retainedReadItems];
    result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return result;
  }

  /**
   * Load persisted notifications from AsyncStorage with retention/eligibility rules applied
   */
  public async loadStoredNotifications(): Promise<AppNotification[]> {
    try {
      const installationCreatedAt = await pushNotificationService.getInstallationCreatedAt();
      if (!installationCreatedAt) {
        return []; // Fail closed until registered
      }

      const raw = await AsyncStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
      if (!raw) return [];
      const parsed: AppNotification[] = JSON.parse(raw);
      return Array.isArray(parsed) ? this.applyRetentionRules(parsed, installationCreatedAt) : [];
    } catch (err) {
      console.warn('[NotificationService] Failed to load stored notifications:', err);
      return [];
    }
  }

  /**
   * Save notifications to AsyncStorage with retention rules applied
   */
  public async saveStoredNotifications(notifications: AppNotification[]): Promise<AppNotification[]> {
    try {
      const installationCreatedAt = await pushNotificationService.getInstallationCreatedAt();
      if (!installationCreatedAt) {
        return []; // Fail closed
      }

      const cleaned = this.applyRetentionRules(notifications, installationCreatedAt);
      await AsyncStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(cleaned));
      return cleaned;
    } catch (err) {
      console.warn('[NotificationService] Failed to save notifications:', err);
      return notifications;
    }
  }

  /**
   * Mark a single notification as read by composite ID (`${type}:${recordId}`)
   */
  public async markAsRead(notificationId: string): Promise<AppNotification[]> {
    const list = await this.loadStoredNotifications();
    let hasChanged = false;

    const updated = list.map((item) => {
      if (item.id === notificationId && !item.isRead) {
        hasChanged = true;
        return {
          ...item,
          isRead: true,
          readAt: new Date().toISOString(),
        };
      }
      return item;
    });

    if (hasChanged) {
      return this.saveStoredNotifications(updated);
    }
    return list;
  }

  /**
   * Mark notification as read by content type and original record UUID
   */
  public async markRecordAsRead(type: NotificationType, recordId: string): Promise<AppNotification[]> {
    const compositeId = `${type}:${recordId}`;
    return this.markAsRead(compositeId);
  }

  /**
   * Mark all notifications as read
   */
  public async markAllAsRead(): Promise<AppNotification[]> {
    const list = await this.loadStoredNotifications();
    const now = new Date().toISOString();
    const updated = list.map((item) => ({
      ...item,
      isRead: true,
      readAt: item.readAt || now,
    }));
    return this.saveStoredNotifications(updated);
  }

  /**
   * Core synchronization function with Supabase `notifications` table:
   * - Supabase `public.notifications` is the source of truth for notification existence
   * - Requires valid installation_created_at; fails closed if registration is pending
   * - Queries active notifications: `expires_at > now()` AND `created_at >= installation_created_at`
   * - Preserves existing composite keys `${type}:${recordId}` and local read/unread state
   * - Enforces atomic concurrency locking and queues subsequent sync requests if called during an active sync
   */
  public async sync(): Promise<AppNotification[]> {
    if (this.isSyncing) {
      this.syncPending = true;
      return this.loadStoredNotifications();
    }

    if (!onlineManager.isOnline()) {
      return this.loadStoredNotifications();
    }

    this.isSyncing = true;
    try {
      const installationCreatedAt = await pushNotificationService.getInstallationCreatedAt();
      if (!installationCreatedAt) {
        console.warn(
          '[NotificationService] Sync skipped: device registration pending (no installation_created_at).'
        );
        return [];
      }

      const currentList = await this.loadStoredNotifications();
      const existingMap = new Map<string, AppNotification>();
      currentList.forEach((n) => existingMap.set(n.id, n));

      const nowIso = new Date().toISOString();

      // Query active server notifications created at or after this device's installation
      const { data: serverNotifications, error } = await supabase
        .from('notifications')
        .select('id, type, record_id, title, body, created_at, expires_at')
        .gte('created_at', installationCreatedAt)
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('[NotificationService] Fetch error from public.notifications:', error.message);
        return currentList;
      }

      const reconciledList: AppNotification[] = [];

      if (serverNotifications && serverNotifications.length > 0) {
        for (const row of serverNotifications) {
          // Double-check eligibility (within 72h, created after installation, not expired)
          if (!this.isNotificationEligible(row, installationCreatedAt)) {
            continue;
          }

          const type = row.type as NotificationType;
          const compositeId = `${type}:${row.record_id}`;
          const existing = existingMap.get(compositeId);

          if (existing) {
            // Preserve local read state and readAt timestamp
            reconciledList.push({
              ...existing,
              title: row.title || (type === 'hadith' ? 'Hadith' : 'Announcement'),
              description: row.body || '',
              expiresAt: row.expires_at,
              serverNotificationId: row.id,
            });
          } else {
            // New record created at/after this installation
            reconciledList.push({
              id: compositeId,
              recordId: row.record_id,
              type,
              title: row.title || (type === 'hadith' ? 'Hadith' : 'Announcement'),
              description: row.body || '',
              createdAt: row.created_at,
              expiresAt: row.expires_at,
              serverNotificationId: row.id,
              isRead: false,
            });
          }
        }
      }

      // Reconciled list contains only active notifications that exist on server and match eligibility
      const saved = await this.saveStoredNotifications(reconciledList);
      await AsyncStorage.setItem(STORAGE_KEYS.LAST_SYNC, nowIso);
      return saved;
    } catch (err) {
      console.warn('[NotificationService] Sync failed:', err);
      return this.loadStoredNotifications();
    } finally {
      this.isSyncing = false;
      if (this.syncPending) {
        this.syncPending = false;
        setTimeout(() => {
          this.sync().catch((err) => console.warn('[NotificationService] Queued sync error:', err));
        }, 0);
      }
    }
  }

  /**
   * Subscribe to Supabase Realtime changes on `public.notifications`:
   * - INSERT: Add new notification to local list only if eligible, deduplicating using identifiers
   * - DELETE: Remove corresponding notification
   * - SUBSCRIBED: Triggers sync after channel confirmation to eliminate the subscription race
   */
  public subscribeRealtime(
    onNotificationAdded: (item: AppNotification) => void,
    onNotificationRemoved?: (removed: { id?: string; type?: string; record_id?: string }) => void
  ): () => void {
    if (this.realtimeChannel) {
      try {
        supabase.removeChannel(this.realtimeChannel);
      } catch {}
      this.realtimeChannel = null;
    }

    const channel = supabase.channel('public:notifications');

    // 1. Listen for new notifications (INSERT)
    channel.on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'notifications' },
      async (payload) => {
        const item = payload.new as any;
        if (!item || !item.type || !item.record_id) return;

        const installationCreatedAt = await pushNotificationService.getInstallationCreatedAt();
        if (!installationCreatedAt) {
          console.log('[NotificationService] Realtime INSERT ignored: installation_created_at not yet established.');
          return;
        }

        if (!this.isNotificationEligible(item, installationCreatedAt)) {
          console.log('[NotificationService] Realtime INSERT ignored: not eligible.', item);
          return;
        }

        const type = item.type as NotificationType;
        const compositeId = `${type}:${item.record_id}`;
        const existing = await this.loadStoredNotifications();

        if (existing.some((n) => n.id === compositeId || (item.id && n.serverNotificationId === item.id))) {
          return; // Deduplicate
        }

        const newNotification: AppNotification = {
          id: compositeId,
          recordId: item.record_id,
          type,
          title: item.title || (type === 'hadith' ? 'Hadith' : 'Announcement'),
          description: item.body || '',
          createdAt: item.created_at || new Date().toISOString(),
          expiresAt: item.expires_at,
          serverNotificationId: item.id,
          isRead: false,
        };

        await this.saveStoredNotifications([newNotification, ...existing]);
        onNotificationAdded(newNotification);
      }
    );

    // 2. Listen for deleted notifications (DELETE)
    channel.on(
      'postgres_changes',
      { event: 'DELETE', schema: 'public', table: 'notifications' },
      async (payload) => {
        const oldItem = payload.old as any;
        if (!oldItem) return;

        const existing = await this.loadStoredNotifications();
        const updated = existing.filter((n) => {
          if (oldItem.id && n.serverNotificationId === oldItem.id) return false;
          if (oldItem.id && n.id === oldItem.id) return false;
          if (oldItem.type && oldItem.record_id && n.id === `${oldItem.type}:${oldItem.record_id}`) return false;
          if (oldItem.record_id && n.recordId === oldItem.record_id) return false;
          return true;
        });

        if (updated.length !== existing.length) {
          await this.saveStoredNotifications(updated);
          if (onNotificationRemoved) {
            onNotificationRemoved(oldItem);
          }
        }
      }
    );

    // 3. Catch-up sync only after channel is confirmed SUBSCRIBED
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        console.log('[NotificationService] Realtime channel SUBSCRIBED, initiating sync.');
        this.sync().catch((err) => console.warn('[NotificationService] Subscription catch-up sync error:', err));
      }
    });

    this.realtimeChannel = channel;

    return () => {
      if (this.realtimeChannel) {
        try {
          supabase.removeChannel(this.realtimeChannel);
        } catch {}
        this.realtimeChannel = null;
      }
    };
  }

  /**
   * Fetch single announcement by UUID for Detail screen
   */
  public async fetchAnnouncementById(id: string) {
    const { data, error } = await supabase
      .from('announcements')
      .select('id, mosque_id, category_id, description_en, description_ur, image_path, is_active, created_at, updated_at, announcement_categories(name_en, name_ur), mosques(name)')
      .eq('id', id)
      .eq('is_active', true)
      .maybeSingle();

    if (error || !data) {
      return null;
    }
    return data;
  }

  /**
   * Fetch single Hadith by UUID for Detail screen
   */
  public async fetchHadithById(id: string) {
    const { data, error } = await supabase
      .from('hadith')
      .select('id, arabic_text, urdu_translation, english_translation, reference, is_active, created_at, updated_at')
      .eq('id', id)
      .eq('is_active', true)
      .maybeSingle();

    if (error || !data) {
      return null;
    }
    return data;
  }
}

export const notificationService = new NotificationService();
