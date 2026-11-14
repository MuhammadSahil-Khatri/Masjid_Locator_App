import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Text } from '../../components/ui/Text';
import { colors } from '../../theme';
import { typography } from '../../theme/typography';
import { useNavigation } from '../../navigation/NavigationContext';
import { useApp } from '../../context/AppContext';
import { useNotifications } from '../../context/NotificationContext';
import { notificationService } from '../../services/notificationService';
import { EmptyState } from '../../components/common/EmptyState';

const BackArrowIcon = ({ color = '#1D3B6D', size = 14 }: { color?: string; size?: number }) => (
  <Svg width={size} height={size * (21 / 13)} viewBox="0 0 13 21" fill="none">
    <Path d="M12 20L1 10.5L12 1" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const AnnouncementDetailScreen: React.FC<{ id?: string }> = ({ id: propId }) => {
  const insets = useSafeAreaInsets();
  const { isRtl } = useApp();
  const { params, goBack } = useNavigation();
  const { markRecordAsRead } = useNotifications();

  const announcementId = propId || params?.id;

  const [loading, setLoading] = useState(true);
  const [announcement, setAnnouncement] = useState<any | null>(null);
  const [isUnavailable, setIsUnavailable] = useState(false);
  const [showEnglish, setShowEnglish] = useState(!isRtl);

  useEffect(() => {
    let isMounted = true;

    async function loadRecord() {
      if (!announcementId) {
        setIsUnavailable(true);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const record = await notificationService.fetchAnnouncementById(announcementId);
        if (!isMounted) return;

        if (!record || record.is_active === false) {
          setIsUnavailable(true);
        } else {
          setAnnouncement(record);
          setIsUnavailable(false);
          markRecordAsRead('announcement', announcementId);
        }
      } catch {
        if (isMounted) setIsUnavailable(true);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadRecord();

    return () => {
      isMounted = false;
    };
  }, [announcementId, markRecordAsRead]);

  const categoryName = isRtl
    ? announcement?.announcement_categories?.name_ur || announcement?.announcement_categories?.name_en || 'اعلان'
    : announcement?.announcement_categories?.name_en || announcement?.announcement_categories?.name_ur || 'Announcement';

  const mosqueName = announcement?.mosques?.name;

  const formattedDate = announcement?.created_at
    ? new Date(announcement.created_at).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '';

  const englishText = announcement?.description_en || announcement?.description || '';
  const urduText = announcement?.description_ur || announcement?.description || announcement?.description_en || '';
  const activeContent = showEnglish ? (englishText || urduText) : (urduText || englishText);
  const isUrduContent = /[\u0600-\u06FF]/.test(activeContent);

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
            {categoryName}
          </Text>

          <View style={styles.pillActionPlaceholder} />
        </View>
      </View>

      {/* ── Content ── */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#03BECD" />
          <Text style={styles.loadingText}>
            {isRtl ? 'اعلان لوڈ ہو رہا ہے...' : 'Loading Announcement...'}
          </Text>
        </View>
      ) : isUnavailable || !announcement ? (
        <View style={styles.centered}>
          <View style={styles.emptyCard}>
            <EmptyState
              title={isRtl ? 'اعلان دستیاب نہیں ہے' : 'Announcement Unavailable'}
              description={
                isRtl
                  ? 'یہ اعلان اب دستیاب نہیں ہے یا اسے حذف/غیر فعال کر دیا گیا ہے۔'
                  : 'This announcement is no longer active or has been removed.'
              }
              onRetry={goBack}
              retryLabel={isRtl ? 'واپس جائیں' : 'Go Back'}
            />
          </View>
        </View>
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Main Announcement Card (Matching CategoryAnnouncementsScreen & HadeesScreen) */}
          <View style={styles.card}>
            {/* Announcement Body Content */}
            <Text
              style={[
                styles.bodyContentText,
                isUrduContent ? styles.bodyContentUrdu : styles.bodyContentEnglish,
                isRtl && styles.textRtl,
              ]}
            >
              {activeContent}
            </Text>

            {/* Line Breaker */}
            <View style={styles.lineBreaker} />

            {/* Footer Row */}
            <View style={styles.cardFooter}>
              <View style={[styles.footerMetaRow, isRtl && styles.rowReverse]}>
                {formattedDate ? (
                  <Text style={styles.footerDate}>{formattedDate}</Text>
                ) : null}

                {mosqueName ? (
                  <Text style={styles.footerMosque} numberOfLines={1}>
                    📍 {mosqueName}
                  </Text>
                ) : null}
              </View>

              {/* Translate Action */}
              {(!!announcement.description_en || !!announcement.description_ur) && (
                <View style={[styles.translateRow, isRtl && styles.alignRight]}>
                  <TouchableOpacity
                    style={styles.translateBtn}
                    onPress={() => setShowEnglish((prev) => !prev)}
                    activeOpacity={0.7}
                    accessibilityLabel={showEnglish ? 'Translate into Urdu' : 'Translate into English'}
                  >
                    <Text style={styles.translateBtnText}>
                      {showEnglish ? '> translate into Urdu' : '> translate into English'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        </ScrollView>
      )}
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
    paddingBottom: 16,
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

  // ── Body ──
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    width: '100%',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },

  // ── Card ──
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 16,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
      },
      android: {
        elevation: 3,
      },
      default: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
      },
    }),
  },
  bodyContentText: {
    color: '#1D3B6D',
    paddingHorizontal: 4,
  },
  bodyContentEnglish: {
    fontSize: 16,
    lineHeight: 28,
    textAlign: 'left',
    fontWeight: '500',
  },
  bodyContentUrdu: {
    fontSize: 20,
    lineHeight: 38,
    textAlign: 'right',
    fontFamily: typography.fonts.urdu.regular,
  },
  textRtl: {
    textAlign: 'right',
  },
  lineBreaker: {
    height: 0.5,
    backgroundColor: '#E5E7EB',
    width: '100%',
    alignSelf: 'center',
    marginTop: 16,
    marginBottom: 10,
  },

  // ── Card Footer ──
  cardFooter: {
    flexDirection: 'column',
    gap: 6,
  },
  footerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  footerDate: {
    fontSize: 12,
    color: '#8C9199',
    fontWeight: '500',
  },
  footerMosque: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '600',
    maxWidth: '65%',
  },
  translateRow: {
    marginTop: 2,
  },
  translateBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 2,
  },
  translateBtnText: {
    fontSize: 12,
    color: '#03BECD',
    fontWeight: '600',
  },
  rowReverse: {
    flexDirection: 'row-reverse',
  },
  alignRight: {
    alignItems: 'flex-end',
    alignSelf: 'flex-end',
  },
});

export default AnnouncementDetailScreen;
