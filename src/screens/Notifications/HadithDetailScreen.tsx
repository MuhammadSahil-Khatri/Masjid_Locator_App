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
import Svg, { Path, Defs, LinearGradient, Stop } from 'react-native-svg';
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

const DividerSvg = () => (
  <Svg width="100%" height={29} viewBox="0 0 377 29" style={{ alignSelf: 'center', marginVertical: 6 }}>
    <Path
      d="M188.302 20.588C188.199 19.9813 187.928 19.328 187.49 18.628C187.051 17.9187 186.426 17.2607 185.614 16.654C184.811 16.0473 184.008 15.66 183.206 15.492V14.904C183.999 14.7173 184.76 14.372 185.488 13.868C186.225 13.3547 186.841 12.7387 187.336 12.02C187.84 11.2827 188.162 10.5547 188.302 9.836H188.89C188.974 10.3027 189.142 10.7833 189.394 11.278C189.646 11.7633 189.968 12.23 190.36 12.678C190.761 13.1167 191.209 13.5133 191.704 13.868C192.441 14.3907 193.192 14.736 193.958 14.904V15.492C193.444 15.5947 192.912 15.8047 192.362 16.122C191.82 16.4393 191.316 16.8173 190.85 17.256C190.383 17.6853 190 18.138 189.702 18.614C189.263 19.314 188.992 19.972 188.89 20.588H188.302Z"
      fill="#C79A5A"
    />
    <Defs>
      <LinearGradient id="hadith_lg0" x1="30" y1="14.5" x2="170.492" y2="14.5" gradientUnits="userSpaceOnUse">
        <Stop stopColor="#C79A5A" stopOpacity="0" />
        <Stop offset="0.5" stopColor="#C79A5A" stopOpacity="0.333" />
        <Stop offset="1" stopColor="#C79A5A" stopOpacity="0" />
      </LinearGradient>
      <LinearGradient id="hadith_lg1" x1="348" y1="14.5" x2="207.492" y2="14.5" gradientUnits="userSpaceOnUse">
        <Stop stopColor="#C79A5A" stopOpacity="0" />
        <Stop offset="0.5" stopColor="#C79A5A" stopOpacity="0.333" />
        <Stop offset="1" stopColor="#C79A5A" stopOpacity="0" />
      </LinearGradient>
    </Defs>
    <Path d="M30 14.497H170.492" stroke="url(#hadith_lg0)" strokeWidth="0.994" />
    <Path d="M207.492 14.497H348" stroke="url(#hadith_lg1)" strokeWidth="0.994" />
  </Svg>
);

export const HadithDetailScreen: React.FC<{ id?: string }> = ({ id: propId }) => {
  const insets = useSafeAreaInsets();
  const { isRtl } = useApp();
  const { params, goBack } = useNavigation();
  const { markRecordAsRead } = useNotifications();

  const hadithId = propId || params?.id;

  const [loading, setLoading] = useState(true);
  const [hadith, setHadith] = useState<any | null>(null);
  const [isUnavailable, setIsUnavailable] = useState(false);
  const [showEnglish, setShowEnglish] = useState(!isRtl);

  useEffect(() => {
    let isMounted = true;

    async function loadRecord() {
      if (!hadithId) {
        setIsUnavailable(true);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const record = await notificationService.fetchHadithById(hadithId);
        if (!isMounted) return;

        if (!record || record.is_active === false) {
          setIsUnavailable(true);
        } else {
          setHadith(record);
          setIsUnavailable(false);
          markRecordAsRead('hadith', hadithId);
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
  }, [hadithId, markRecordAsRead]);

  const formattedDate = hadith?.created_at
    ? new Date(hadith.created_at).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '';

  return (
    <View style={styles.rootContainer}>
      {/* Decorative Islamic Background Pattern */}
      <Image
        source={require('../../../assets/background_image_vertical.png')}
        style={styles.backgroundImage}
        resizeMode="stretch"
      />

      {/* ── Floating Pill Header matching Mockup ── */}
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
            {isRtl ? 'احادیث' : 'Ahadees'}
          </Text>

          <View style={styles.pillActionPlaceholder} />
        </View>
      </View>

      {/* ── Content ── */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#03BECD" />
          <Text style={styles.loadingText}>
            {isRtl ? 'حدیث لوڈ ہو رہی ہے...' : 'Loading Hadith...'}
          </Text>
        </View>
      ) : isUnavailable || !hadith ? (
        <View style={styles.centered}>
          <View style={styles.emptyCard}>
            <EmptyState
              title={isRtl ? 'حدیث دستیاب نہیں ہے' : 'Hadith Unavailable'}
              description={
                isRtl
                  ? 'یہ حدیث اب دستیاب نہیں ہے یا اسے حذف/غیر فعال کر دیا گیا ہے۔'
                  : 'This Hadith is no longer active or has been removed.'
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
          {/* Main Hadith Card (Matching Provided Mockup Images) */}
          <View style={styles.hadithCard}>
            {/* Arabic Text */}
            {hadith.arabic_text ? (
              <Text style={styles.arabicText}>
                {hadith.arabic_text}
              </Text>
            ) : null}

            {/* Ornamental Divider */}
            <DividerSvg />

            {/* Translation Text */}
            <Text
              style={[
                showEnglish ? styles.translationTextEnglish : styles.translationTextUrdu,
                isRtl && styles.textRtl,
              ]}
            >
              {showEnglish
                ? `“${hadith.english_translation || hadith.urdu_translation || ''}”`
                : (hadith.urdu_translation || hadith.english_translation || '')}
            </Text>

            {/* Line Breaker */}
            <View style={styles.lineBreaker} />

            {/* Footer Row */}
            <View style={styles.cardFooter}>
              <View style={[styles.footerMetaRow, isRtl && styles.rowReverse]}>
                {formattedDate ? (
                  <Text style={styles.footerDate}>{formattedDate}</Text>
                ) : null}

                {hadith.reference ? (
                  <Text style={styles.footerReference} numberOfLines={1}>
                    📖 {hadith.reference}
                  </Text>
                ) : null}
              </View>

              {/* Translate Action */}
              {(!!hadith.english_translation || !!hadith.urdu_translation) && (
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

  // ── Hadith Card (Matching Mockup) ──
  hadithCard: {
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
  arabicText: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1D3B6D',
    textAlign: 'right',
    lineHeight: 44,
    letterSpacing: 0.3,
    fontFamily: typography.fonts.arabic.regular,
  },
  translationTextEnglish: {
    fontSize: 16,
    color: '#1D3B6D',
    lineHeight: 28,
    textAlign: 'left',
    fontWeight: '500',
    marginTop: 8,
    paddingHorizontal: 4,
  },
  translationTextUrdu: {
    fontSize: 20,
    color: '#1D3B6D',
    lineHeight: 38,
    textAlign: 'right',
    marginTop: 8,
    paddingHorizontal: 4,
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
  footerReference: {
    fontSize: 12,
    color: '#1D3B6D',
    fontWeight: '600',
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

export default HadithDetailScreen;
