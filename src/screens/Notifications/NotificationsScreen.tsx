import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
  AppState,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Bell, BookOpen, Megaphone, CheckCheck } from 'lucide-react-native';
import { Text } from '../../components/ui/Text';
import { colors } from '../../theme';
import { useNavigation } from '../../navigation/NavigationContext';
import { useApp } from '../../context/AppContext';
import { useNotifications } from '../../context/NotificationContext';
import { isExpoGo } from '../../services/pushNotificationService';
import { AppNotification } from '../../types/notifications';
import { EmptyState } from '../../components/common/EmptyState';

const BackArrowIcon = ({ color = '#1D3B6D', size = 14 }: { color?: string; size?: number }) => (
  <Svg width={size} height={size * (21 / 13)} viewBox="0 0 13 21" fill="none">
    <Path d="M12 20L1 10.5L12 1" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

interface NotificationSection {
  title: string;
  data: AppNotification[];
}

function groupNotificationsByDate(
  notifications: AppNotification[],
  isRtl: boolean
): NotificationSection[] {
  const sectionsMap = new Map<string, AppNotification[]>();
  const order: string[] = [];

  const now = new Date();
  const recent = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  for (const item of notifications) {
    const itemDate = new Date(item.createdAt);
    let title: string;

    if (isNaN(itemDate.getTime())) {
      title = isRtl ? 'دیگر' : 'Earlier';
    } else {
      const itemCalendarDay = new Date(itemDate.getFullYear(), itemDate.getMonth(), itemDate.getDate());
      const diffTime = recent.getTime() - itemCalendarDay.getTime();
      const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays === 0) {
        title = isRtl ? 'آج' : 'Recent';
      } else if (diffDays === 1) {
        title = isRtl ? 'کل' : 'Yesterday';
      } else {
        if (isRtl) {
          const weekdaysUr = ['اتوار', 'پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ'];
          title = weekdaysUr[itemDate.getDay()];
        } else {
          const weekdaysEn = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
          title = weekdaysEn[itemDate.getDay()];
        }
      }
    }

    if (!sectionsMap.has(title)) {
      sectionsMap.set(title, []);
      order.push(title);
    }
    sectionsMap.get(title)!.push(item);
  }

  return order.map((title) => ({
    title,
    data: sectionsMap.get(title)!,
  }));
}

function formatItemTime(dateString: string, isRtl: boolean): string {
  try {
    const now = Date.now();
    const time = new Date(dateString).getTime();
    if (isNaN(time)) return '';

    const diffSec = Math.floor((now - time) / 1000);
    if (diffSec < 60) {
      return isRtl ? 'ابھی' : 'Just now';
    }
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) {
      return isRtl ? `${diffMin} منٹ پہلے` : `${diffMin}m ago`;
    }
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) {
      return isRtl ? `${diffHours} گھنٹے پہلے` : `${diffHours}h ago`;
    }

    const d = new Date(dateString);
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    return `${hours}:${minutes} ${ampm}`;
  } catch {
    return '';
  }
}

export const NotificationsScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { isRtl } = useApp();
  const { goBack, navigate } = useNavigation();
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    sync,
    refreshing,
    getNotificationPermissionStatus,
    requestNotificationPermissions,
    openNotificationSettings,
  } = useNotifications();

  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);

  const checkPermission = React.useCallback(async () => {
    if (isExpoGo()) {
      setPermissionGranted(true);
      return;
    }
    try {
      const perm = await getNotificationPermissionStatus();
      setPermissionGranted(perm.granted);
    } catch {
      setPermissionGranted(true);
    }
  }, [getNotificationPermissionStatus]);

  useEffect(() => {
    checkPermission();

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        checkPermission();
      }
    });

    return () => {
      sub.remove();
    };
  }, [checkPermission]);

  const handleBannerPress = async () => {
    if (isExpoGo()) return;
    const current = await getNotificationPermissionStatus();
    if (current.canAskAgain) {
      const res = await requestNotificationPermissions();
      setPermissionGranted(res.granted);
    } else {
      await openNotificationSettings();
    }
  };

  const handleNotificationPress = async (item: AppNotification) => {
    if (!item.isRead) {
      await markAsRead(item.id);
    }

    if (item.type === 'announcement') {
      navigate('AnnouncementDetail', { id: item.recordId });
    } else if (item.type === 'hadith') {
      navigate('HadithDetail', { id: item.recordId });
    }
  };

  const groupedSections = useMemo(
    () => groupNotificationsByDate(notifications, isRtl),
    [notifications, isRtl]
  );

  return (
    <View style={styles.rootContainer}>
      {/* Decorative Islamic Background Pattern */}
      <Image
        source={require('../../../assets/background_image_vertical.png')}
        style={styles.backgroundImage}
        resizeMode="stretch"
      />

      {/* ── Floating Pill Header ── */}
      <View style={[styles.headerWrapper, { paddingTop: Math.max(insets.top - 20, 16) }]}>
        <View style={[styles.pillContainer, isRtl && styles.pillContainerRtl]}>
          <TouchableOpacity
            style={styles.pillActionBtn}
            onPress={goBack}
            activeOpacity={0.7}
            accessibilityLabel="Go back"
          >
            <View style={isRtl ? { transform: [{ scaleX: -1 }] } : undefined}>
              <BackArrowIcon size={14} color="#1D3B6D" />
            </View>
          </TouchableOpacity>

          <Text style={styles.pillTitle} numberOfLines={1}>
            {isRtl ? 'اطلاعات' : 'Notification'}
          </Text>

          <View style={styles.pillActionPlaceholder} />
        </View>
      </View>

      {/* ── Main White Container Sheet ── */}
      <View style={[styles.mainContainer, { paddingBottom: insets.bottom }]}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            notifications.length === 0 && styles.emptyScrollContent,
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={sync}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
        >
          {/* Mark All Read row inside the white section */}
          {unreadCount > 0 && (
            <View style={[styles.markAllRow, isRtl && styles.markAllRowRtl]}>
              <TouchableOpacity
                style={styles.markAllBtn}
                onPress={markAllAsRead}
                activeOpacity={0.7}
                accessibilityLabel="Mark all as read"
              >
                <CheckCheck size={14} color={colors.primary} />
                <Text style={styles.markAllText}>
                  {isRtl ? 'سب پڑھیں' : 'Mark all as read'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Permission Banner if notifications are disabled */}
          {permissionGranted === false && (
            <TouchableOpacity
              style={[styles.permissionBanner, isRtl && styles.permissionBannerRtl]}
              activeOpacity={0.8}
              onPress={handleBannerPress}
            >
              <View style={styles.permissionBannerIcon}>
                <Bell size={18} color="#D97706" />
              </View>
              <View style={[styles.permissionBannerTextWrapper, isRtl && { alignItems: 'flex-end' }]}>
                <Text style={styles.permissionBannerTitle}>
                  {isRtl ? 'اطلاعات بند ہیں' : 'Notifications are turned off'}
                </Text>
                <Text style={styles.permissionBannerSubtitle}>
                  {isRtl
                    ? 'اعلانات اور احادیث حاصل کرنے کے لیے ٹیپ کریں'
                    : 'Tap to enable notifications for announcements'}
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {/* Empty State */}
          {notifications.length === 0 ? (
            <EmptyState
              icon={<Bell size={36} color={colors.primary} />}
              title={isRtl ? 'کوئی اطلاع نہیں' : 'No Notifications'}
              description={
                isRtl
                  ? 'ابھی تک کوئی نئی اطلاع موصول نہیں ہوئی ہے۔ اعلانات اور احادیث یہاں ظاہر ہوں گے۔'
                  : 'You have no notifications right now. New announcements and Hadith updates will appear here.'
              }
            />
          ) : (
            /* Grouped Sections: Recent, Yesterday, Day Name */
            groupedSections.map((section) => (
              <View key={section.title} style={styles.sectionWrapper}>
                <Text
                  style={[
                    styles.sectionHeaderTitle,
                    isRtl && { textAlign: 'right' },
                  ]}
                >
                  {section.title}
                </Text>

                {section.data.map((item) => {
                  const isAnnouncement = item.type === 'announcement';
                  const timeText = formatItemTime(item.createdAt, isRtl);

                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.notificationCard,
                        !item.isRead && styles.unreadCard,
                        isRtl && styles.cardRtl,
                      ]}
                      onPress={() => handleNotificationPress(item)}
                      activeOpacity={0.8}
                    >
                      {/* Content Icon Circle */}
                      <View
                        style={[
                          styles.iconWrapper,
                          isAnnouncement ? styles.announcementIconBg : styles.hadithIconBg,
                        ]}
                      >
                        {isAnnouncement ? (
                          <Megaphone size={22} color="#1D3B6D" />
                        ) : (
                          <BookOpen size={22} color="#1D3B6D" />
                        )}
                      </View>

                      {/* Content Details */}
                      <View style={[styles.textContent, isRtl && { alignItems: 'flex-end' }]}>
                        {/* Type Badge & Time Row */}
                        <View style={[styles.metaRow, isRtl && { flexDirection: 'row-reverse' }]}>
                          <View
                            style={[
                              styles.typeBadge,
                              isAnnouncement ? styles.announcementBadge : styles.hadithBadge,
                            ]}
                          >
                            <Text
                              style={[
                                styles.typeBadgeText,
                                isAnnouncement ? styles.announcementBadgeText : styles.hadithBadgeText,
                              ]}
                            >
                              {isAnnouncement
                                ? isRtl
                                  ? item.categoryName || 'اعلان'
                                  : item.categoryName || 'Announcement'
                                : isRtl
                                  ? 'حدیث'
                                  : 'Hadith'}
                            </Text>
                          </View>

                          <Text style={styles.timeText}>{timeText}</Text>
                        </View>

                        {/* Title */}
                        <Text
                          style={[
                            styles.cardTitle,
                            !item.isRead && styles.unreadTitleText,
                            isRtl && { textAlign: 'right' },
                          ]}
                          numberOfLines={1}
                        >
                          {item.title}
                        </Text>

                        {/* Description Preview */}
                        <Text
                          style={[
                            styles.cardDescription,
                            isRtl && { textAlign: 'right' },
                          ]}
                          numberOfLines={2}
                        >
                          {item.description}
                        </Text>

                        {/* Mosque Name if available */}
                        {item.mosqueName ? (
                          <Text style={[styles.mosqueNameText, isRtl && { textAlign: 'right' }]}>
                            📍 {item.mosqueName}
                          </Text>
                        ) : null}
                      </View>

                      {/* Unread Accent Dot */}
                      {!item.isRead && <View style={styles.cardUnreadDot} />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))
          )}
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: '#004D61',
  },
  backgroundImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },

  // ── Floating Pill Header ──
  headerWrapper: {
    paddingBottom: 10,
  },
  pillContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 50,
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 16,
    marginTop: 8,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.12,
        shadowRadius: 6,
      },
      android: {
        elevation: 4,
      },
      default: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.12,
        shadowRadius: 6,
      },
    }),
  },
  pillContainerRtl: {
    flexDirection: 'row-reverse',
  },
  pillActionBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActionPlaceholder: {
    width: 32,
    height: 32,
  },
  pillTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1D3B6D',
    textAlign: 'center',
    letterSpacing: 0.2,
    flex: 1,
  },

  // ── Main White Container Sheet ──
  mainContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
    marginTop: 20,
    paddingTop: 10,
    marginHorizontal: 6,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 24,
  },
  emptyScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },

  // ── Mark All Row (inside white section) ──
  markAllRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingTop: 4,
    paddingBottom: 2,
  },
  markAllRowRtl: {
    justifyContent: 'flex-start',
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(3, 190, 205, 0.08)',
  },
  markAllText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },

  // ── Date Grouping Sections ──
  sectionWrapper: {
    marginBottom: 8,
  },
  sectionHeaderTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
    marginTop: 10,
    marginBottom: 10,
    letterSpacing: -0.2,
  },

  // ── Notification Cards (Matching the Mockup Rounded Rectangles) ──
  notificationCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F3F4F6',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'transparent',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  unreadCard: {
    backgroundColor: '#F0FDFA',
    borderColor: 'rgba(3, 190, 205, 0.3)',
  },
  cardRtl: {
    flexDirection: 'row-reverse',
  },
  iconWrapper: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  announcementIconBg: {
    backgroundColor: 'rgba(3, 190, 205, 0.14)',
  },
  hadithIconBg: {
    backgroundColor: 'rgba(217, 119, 6, 0.14)',
  },

  textContent: {
    flex: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    width: '100%',
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  announcementBadge: {
    backgroundColor: 'rgba(3, 190, 205, 0.14)',
  },
  hadithBadge: {
    backgroundColor: 'rgba(217, 119, 6, 0.14)',
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  announcementBadgeText: {
    color: colors.primary,
  },
  hadithBadgeText: {
    color: '#D97706',
  },
  timeText: {
    fontSize: 11,
    color: '#9CA3AF',
    fontWeight: '500',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1D3B6D',
    marginBottom: 3,
  },
  unreadTitleText: {
    fontWeight: '700',
    color: '#0F2B4D',
  },
  cardDescription: {
    fontSize: 13,
    color: '#4B5563',
    lineHeight: 18,
  },
  mosqueNameText: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: '600',
    marginTop: 6,
  },
  cardUnreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
    marginLeft: 6,
    marginTop: 4,
  },

  // ── Permission Banner ──
  permissionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  permissionBannerRtl: {
    flexDirection: 'row-reverse',
  },
  permissionBannerIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  permissionBannerTextWrapper: {
    flex: 1,
  },
  permissionBannerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: 2,
  },
  permissionBannerSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    color: '#B45309',
  },
});

export default NotificationsScreen;

