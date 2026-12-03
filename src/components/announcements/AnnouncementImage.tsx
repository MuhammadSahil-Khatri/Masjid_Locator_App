import React, { memo, useEffect, useMemo, useState } from 'react';
import {
  View,
  StyleSheet,
  Image,
  ActivityIndicator,
  StyleProp,
  ViewStyle,
  ImageLoadEvent,
} from 'react-native';
import { ImageOff } from 'lucide-react-native';
import { Text } from '../ui/Text';
import { announcementImageService } from '../../services/announcementImageService';

export type AnnouncementImageVariant = 'card' | 'compact' | 'detail';

export interface AnnouncementImageProps {
  imagePath?: string | null;
  variant?: AnnouncementImageVariant;
  isRtl?: boolean;
  style?: StyleProp<ViewStyle>;
}

// Cache natural aspect ratios (width / height) per URL so revisiting cards renders at the exact size immediately
const aspectRatioCache = new Map<string, number>();
const DEFAULT_ASPECT_RATIO = 4 / 3;

export const AnnouncementImage: React.FC<AnnouncementImageProps> = memo(
  ({ imagePath, variant = 'card', isRtl = false, style }) => {
    const imageUrl = useMemo(
      () => announcementImageService.getAnnouncementImageUrl(imagePath),
      [imagePath]
    );

    const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
    const [aspectRatio, setAspectRatio] = useState<number>(() =>
      imageUrl ? (aspectRatioCache.get(imageUrl) ?? DEFAULT_ASPECT_RATIO) : DEFAULT_ASPECT_RATIO
    );

    useEffect(() => {
      if (imageUrl) {
        setStatus('loading');
        setAspectRatio(aspectRatioCache.get(imageUrl) ?? DEFAULT_ASPECT_RATIO);
      }
    }, [imageUrl]);

    if (!imageUrl) {
      return null;
    }

    const containerVariantStyle =
      variant === 'detail'
        ? styles.detailContainer
        : variant === 'compact'
          ? styles.compactContainer
          : styles.cardContainer;

    const handleLoad = (event: ImageLoadEvent) => {
      const source = event?.nativeEvent?.source;
      if (source?.width && source?.height && source.height > 0) {
        const naturalRatio = source.width / source.height;
        aspectRatioCache.set(imageUrl, naturalRatio);
        setAspectRatio(naturalRatio);
      } else if (!aspectRatioCache.has(imageUrl)) {
        Image.getSize(
          imageUrl,
          (w, h) => {
            if (w > 0 && h > 0) {
              const naturalRatio = w / h;
              aspectRatioCache.set(imageUrl, naturalRatio);
              setAspectRatio(naturalRatio);
            }
          },
          () => {}
        );
      }
      setStatus('loaded');
    };

    return (
      <View
        style={[
          styles.baseContainer,
          containerVariantStyle,
          { aspectRatio: status === 'error' ? 16 / 9 : aspectRatio },
          style,
        ]}
      >
        {status !== 'error' && (
          <Image
            source={{ uri: imageUrl, cache: 'force-cache' }}
            style={styles.image}
            resizeMode="contain"
            resizeMethod={variant === 'detail' ? 'auto' : 'resize'}
            onLoad={handleLoad}
            onError={() => setStatus('error')}
          />
        )}

        {status === 'loading' && (
          <View style={styles.placeholderOverlay}>
            <ActivityIndicator size="small" color="#03BECD" />
          </View>
        )}

        {status === 'error' && (
          <View style={styles.errorContainer}>
            <ImageOff size={22} color="#8C9199" />
            <Text style={styles.errorText}>
              {isRtl ? 'تصویر دستیاب نہیں' : 'Image unavailable'}
            </Text>
          </View>
        )}
      </View>
    );
  }
);

AnnouncementImage.displayName = 'AnnouncementImage';

const styles = StyleSheet.create({
  baseContainer: {
    width: '100%',
    backgroundColor: '#F1F7F9',
    overflow: 'hidden',
    position: 'relative',
  },
  cardContainer: {
    borderRadius: 14,
    marginBottom: 12,
  },
  compactContainer: {
    borderRadius: 12,
    marginBottom: 10,
  },
  detailContainer: {
    borderRadius: 14,
    marginBottom: 16,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholderOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#EEF6F8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#F4F6F8',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  errorText: {
    fontSize: 12,
    color: '#8C9199',
    fontWeight: '500',
    textAlign: 'center',
  },
});

export default AnnouncementImage;
