import { Buffer } from 'buffer';
import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from '../lib/supabase';

export const ANNOUNCEMENT_IMAGES_BUCKET = 'announcement-images';
export const MAX_ANNOUNCEMENT_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_ANNOUNCEMENT_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type AllowedAnnouncementImageMimeType =
  (typeof ALLOWED_ANNOUNCEMENT_IMAGE_MIME_TYPES)[number];

export interface SelectedAnnouncementImage {
  uri: string;
  mimeType: AllowedAnnouncementImageMimeType;
  fileSize?: number;
  fileName?: string | null;
  width?: number;
  height?: number;
  file?: File;
}

export interface PickAnnouncementImageResult {
  canceled: boolean;
  asset: SelectedAnnouncementImage | null;
  error: string | null;
}

const MIME_TO_EXTENSION: Record<AllowedAnnouncementImageMimeType, 'jpg' | 'png' | 'webp'> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const EXTENSION_TO_MIME: Record<string, AllowedAnnouncementImageMimeType> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

// In-memory cache to avoid regenerating deterministic Supabase public URLs on every render
const publicUrlCache = new Map<string, string>();

/**
 * Normalizes a stored object path by stripping leading slashes or accidental bucket prefixes.
 * Returns null if the path is empty.
 */
export function normalizeAnnouncementImagePath(imagePath?: string | null): string | null {
  if (!imagePath || typeof imagePath !== 'string') return null;
  let cleaned = imagePath.trim().replace(/^\/+/, '');
  const bucketPrefix = `${ANNOUNCEMENT_IMAGES_BUCKET}/`;
  if (cleaned.startsWith(bucketPrefix)) {
    cleaned = cleaned.slice(bucketPrefix.length);
  }
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Resolves and validates MIME type against the bucket's allowed types.
 * Never overrides an explicit disallowed MIME type (e.g. image/gif, image/heic).
 */
export function resolveAllowedMimeType(asset: {
  mimeType?: string | null;
  fileName?: string | null;
  uri?: string | null;
}): AllowedAnnouncementImageMimeType | null {
  if (asset.mimeType) {
    const normalized = asset.mimeType.trim().toLowerCase();
    const mapped = normalized === 'image/jpg' ? 'image/jpeg' : normalized;
    if ((ALLOWED_ANNOUNCEMENT_IMAGE_MIME_TYPES as readonly string[]).includes(mapped)) {
      return mapped as AllowedAnnouncementImageMimeType;
    }
    return null;
  }

  const candidate = asset.fileName || asset.uri || '';
  const withoutQuery = candidate.split('?')[0].split('#')[0];
  const ext = withoutQuery.split('.').pop()?.toLowerCase() || '';
  return EXTENSION_TO_MIME[ext] || null;
}

/**
 * Builds the storage object path required by Supabase Storage RLS policies:
 *   {mosque-id}/{announcement-id}/{unique-filename}.{ext}
 *   global/{announcement-id}/{unique-filename}.{ext}
 */
export function buildAnnouncementImageObjectPath(
  mosqueId: string | null | undefined,
  announcementId: string,
  mimeType: AllowedAnnouncementImageMimeType
): string {
  const trimmedAnnouncementId = announcementId?.trim();
  if (!trimmedAnnouncementId) {
    throw new Error('Announcement ID is required to store an announcement image.');
  }

  const scope = mosqueId && mosqueId.trim() ? mosqueId.trim() : 'global';
  const randomSuffix = Math.random().toString(36).slice(2, 10);
  const ext = MIME_TO_EXTENSION[mimeType];
  return `${scope}/${trimmedAnnouncementId}/${Date.now()}-${randomSuffix}.${ext}`;
}

/**
 * Validates that a storage object path belongs to the given announcementId
 * before performing destructive storage operations.
 */
function isPathOwnedByAnnouncement(normalizedPath: string, announcementId: string): boolean {
  const segments = normalizedPath.split('/').filter(Boolean);
  // Expected: [scope, announcementId, filename]
  return segments.length === 3 && segments[1] === announcementId;
}

async function resolveAssetFileSize(asset: ImagePicker.ImagePickerAsset): Promise<number | undefined> {
  if (typeof asset.fileSize === 'number') {
    return asset.fileSize;
  }
  if (asset.file && typeof asset.file.size === 'number') {
    return asset.file.size;
  }
  if (Platform.OS !== 'web' && asset.uri) {
    try {
      const info = await FileSystem.getInfoAsync(asset.uri);
      if (info.exists && 'size' in info && typeof info.size === 'number') {
        return info.size;
      }
    } catch {
      // Fallback: byte size will still be enforced after reading the file payload
    }
  }
  return undefined;
}

async function readImagePayload(image: SelectedAnnouncementImage): Promise<Uint8Array | ArrayBuffer> {
  const webFile = image.file as (File & { arrayBuffer?: () => Promise<ArrayBuffer> }) | undefined;
  if (webFile && typeof webFile.arrayBuffer === 'function') {
    const buffer = await webFile.arrayBuffer();
    if (buffer.byteLength === 0) {
      throw new Error('Selected image file is empty.');
    }
    if (buffer.byteLength > MAX_ANNOUNCEMENT_IMAGE_SIZE_BYTES) {
      throw new Error('Image size exceeds the 5 MB limit. Please select a smaller image.');
    }
    return buffer;
  }

  if (Platform.OS === 'web') {
    const response = await fetch(image.uri);
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength === 0) {
      throw new Error('Selected image file is empty.');
    }
    if (buffer.byteLength > MAX_ANNOUNCEMENT_IMAGE_SIZE_BYTES) {
      throw new Error('Image size exceeds the 5 MB limit. Please select a smaller image.');
    }
    return buffer;
  }

  const base64 = await FileSystem.readAsStringAsync(image.uri, {
    encoding: 'base64',
  });
  const byteBuffer = Buffer.from(base64, 'base64');
  if (byteBuffer.byteLength === 0) {
    throw new Error('Selected image file is empty.');
  }
  if (byteBuffer.byteLength > MAX_ANNOUNCEMENT_IMAGE_SIZE_BYTES) {
    throw new Error('Image size exceeds the 5 MB limit. Please select a smaller image.');
  }
  return byteBuffer;
}

/**
 * Defense-in-depth permission check before attempting storage upload/delete.
 * Actual enforcement is guaranteed by Supabase Storage RLS policies.
 */
async function assertUploadPermissions(mosqueId: string | null | undefined): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new Error('Authentication required. Please sign in again.');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role, mosque_id, is_blocked')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error('Unable to verify account permissions.');
  }

  if (!profile) {
    throw new Error('403: Forbidden - Account profile not found.');
  }

  if (profile.is_blocked) {
    throw new Error('403: Forbidden - Your account is blocked.');
  }

  if (profile.role === 'super_admin') {
    return;
  }

  if (profile.role !== 'admin') {
    throw new Error('403: Forbidden - Only admins can manage announcement images.');
  }

  if (!mosqueId) {
    throw new Error('403: Forbidden - Only super admins can manage global announcement images.');
  }

  let assignedMosqueId = profile.mosque_id || null;
  if (!assignedMosqueId) {
    const { data: mosque } = await supabase
      .from('mosques')
      .select('id')
      .eq('admin_id', user.id)
      .maybeSingle();
    assignedMosqueId = mosque?.id || null;
  }

  if (!assignedMosqueId || assignedMosqueId !== mosqueId) {
    throw new Error('403: Forbidden - Admins can only upload images for their assigned mosque.');
  }
}

export const announcementImageService = {
  /**
   * Opens the device media library and validates the selected image's MIME type and size.
   * Does not upload immediately so callers can sequence DB creation before storage upload.
   */
  async pickAnnouncementImage(): Promise<PickAnnouncementImageResult> {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        return {
          canceled: false,
          asset: null,
          error: 'Permission to access media library is required to select an image.',
        };
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.85,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return { canceled: true, asset: null, error: null };
      }

      const rawAsset = result.assets[0];
      const validation = await this.validatePickedAsset(rawAsset);
      if (!validation.valid) {
        return { canceled: false, asset: null, error: validation.error };
      }

      return { canceled: false, asset: validation.image, error: null };
    } catch (err: any) {
      return {
        canceled: false,
        asset: null,
        error: err?.message || 'Failed to pick image from library.',
      };
    }
  },

  /**
   * Validates an ImagePickerAsset for supported MIME type (JPEG/PNG/WebP) and max 5 MB size.
   */
  async validatePickedAsset(
    asset: ImagePicker.ImagePickerAsset
  ): Promise<{ valid: true; image: SelectedAnnouncementImage } | { valid: false; error: string }> {
    if (!asset?.uri) {
      return { valid: false, error: 'Selected image has no readable URI.' };
    }

    const mimeType = resolveAllowedMimeType(asset);
    if (!mimeType) {
      return {
        valid: false,
        error: 'Unsupported image format. Only JPEG, PNG, and WebP images are allowed.',
      };
    }

    const fileSize = await resolveAssetFileSize(asset);
    if (typeof fileSize === 'number') {
      if (fileSize <= 0) {
        return { valid: false, error: 'Selected image file is empty.' };
      }
      if (fileSize > MAX_ANNOUNCEMENT_IMAGE_SIZE_BYTES) {
        return {
          valid: false,
          error: 'Image size exceeds the 5 MB limit. Please select a smaller image.',
        };
      }
    }

    return {
      valid: true,
      image: {
        uri: asset.uri,
        mimeType,
        fileSize,
        fileName: asset.fileName,
        width: asset.width,
        height: asset.height,
        file: asset.file,
      },
    };
  },

  /**
   * Uploads a validated announcement image to `announcement-images` under:
   *   {mosqueId}/{announcementId}/{unique-filename}.{ext} (or global/{announcementId}/...)
   * Returns only the stored object path (never the full public URL).
   */
  async uploadAnnouncementImage(params: {
    image: SelectedAnnouncementImage;
    announcementId: string;
    mosqueId?: string | null;
  }): Promise<string> {
    const { image, announcementId, mosqueId } = params;

    if (!image?.uri) {
      throw new Error('No image selected for upload.');
    }

    const validatedMime = resolveAllowedMimeType(image);
    if (!validatedMime) {
      throw new Error('Unsupported image format. Only JPEG, PNG, and WebP images are allowed.');
    }

    await assertUploadPermissions(mosqueId);

    const payload = await readImagePayload(image);
    const objectPath = buildAnnouncementImageObjectPath(mosqueId, announcementId, validatedMime);

    const { data, error } = await supabase.storage
      .from(ANNOUNCEMENT_IMAGES_BUCKET)
      .upload(objectPath, payload, {
        contentType: validatedMime,
        cacheControl: '31536000',
        upsert: false,
      });

    if (error) {
      console.error('[announcementImageService] Upload failed:', error);
      throw new Error(error.message || 'Failed to upload announcement image.');
    }

    return normalizeAnnouncementImagePath(data?.path) || objectPath;
  },

  /**
   * Generates (and caches in memory) the public URL for a stored object path.
   */
  getAnnouncementImageUrl(imagePath?: string | null): string | null {
    const normalizedPath = normalizeAnnouncementImagePath(imagePath);
    if (!normalizedPath) return null;

    const cached = publicUrlCache.get(normalizedPath);
    if (cached) return cached;

    try {
      const { data } = supabase.storage
        .from(ANNOUNCEMENT_IMAGES_BUCKET)
        .getPublicUrl(normalizedPath);

      const publicUrl = data?.publicUrl?.trim() || null;
      if (publicUrl) {
        publicUrlCache.set(normalizedPath, publicUrl);
      }
      return publicUrl;
    } catch (err) {
      console.warn('[announcementImageService] Failed to generate public URL:', err);
      return null;
    }
  },

  /**
   * Deletes an existing announcement image from storage.
   * Requires `announcementId` so cleanup can verify the path belongs to that announcement
   * and never targets unrelated files.
   */
  async deleteAnnouncementImage(
    imagePath?: string | null,
    announcementId?: string
  ): Promise<void> {
    const normalizedPath = normalizeAnnouncementImagePath(imagePath);
    if (!normalizedPath) return;

    if (announcementId && !isPathOwnedByAnnouncement(normalizedPath, announcementId)) {
      throw new Error(
        `Refusing to delete image path "${normalizedPath}": path does not match announcement "${announcementId}".`
      );
    }

    const { error } = await supabase.storage
      .from(ANNOUNCEMENT_IMAGES_BUCKET)
      .remove([normalizedPath]);

    if (error) {
      console.error('[announcementImageService] Delete failed:', error);
      throw new Error(error.message || 'Failed to remove announcement image from storage.');
    }

    publicUrlCache.delete(normalizedPath);
  },
};
