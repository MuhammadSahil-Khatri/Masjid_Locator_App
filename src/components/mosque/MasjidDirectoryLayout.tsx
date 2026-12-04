import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  SectionList,
  TouchableOpacity,
  TextInput,
  Image,
  ImageBackground,
  Platform,
  Linking,
  BackHandler,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { ChevronLeft, ChevronRight, X, Compass } from 'lucide-react-native';
import { onlineManager } from '@tanstack/react-query';
import { Text } from '../ui/Text';
import { colors, spacing, typography } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import { AnimatedBottomSheet } from '../ui/AnimatedBottomSheet';
import { MosqueBottomSheet } from './MosqueBottomSheet';
import { LoadingState } from '../common/LoadingState';
import { EmptyState } from '../common/EmptyState';
import { SearchMosque } from '../../types/search';
import {
  filterMosquesByQuery,
  groupMosquesByArea,
  MosqueAreaGroup,
} from '../../queries/useMosquesQueries';

// ─── SVG Control Icons ─────────────────────────────────────────────────────────

const LocationPinIcon = ({ color = '#03BECD', size = 12 }: { color?: string; size?: number }) => (
  <Svg width={size} height={size * (14 / 10)} viewBox="0 0 10 14" fill="none">
    <Path
      d="M5 0C2.23858 0 0 2.23858 0 5C0 8.75 5 14 5 14C5 14 10 8.75 10 5C10 2.23858 7.76142 0 5 0ZM5 6.75C4.0335 6.75 3.25 5.9665 3.25 5C3.25 4.0335 4.0335 3.25 5 3.25C5.9665 3.25 6.75 4.0335 6.75 5C6.75 5.9665 5.9665 6.75 5 6.75Z"
      fill={color}
    />
  </Svg>
);

const SearchIcon = ({ color = '#1D3B6D', size = 18 }: { color?: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M11 19C15.4183 19 19 15.4183 19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19Z"
      stroke={color}
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M21 21L16.65 16.65"
      stroke={color}
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export type NearbyMosqueItem = SearchMosque & { distance?: number };

export interface NearbyMosqueCardProps {
  item: NearbyMosqueItem;
  isUrdu: boolean;
  onPress: (mosque: NearbyMosqueItem) => void;
}

/**
 * Shared mosque directory list card supporting English and Urdu fields with fallbacks.
 */
export const NearbyMosqueCard: React.FC<NearbyMosqueCardProps> = React.memo(
  ({ item, isUrdu, onPress }) => {
    const distanceText =
      typeof item.distance === 'number' ? `${item.distance.toFixed(1)}km` : '';

    const urduName = item.name_ur?.trim() || '';
    const urduAddress = item.address_ur?.trim() || '';
    const urduCity = item.city_ur?.trim() || '';

    const showUrduName = isUrdu && urduName.length > 0;
    const showUrduAddress = isUrdu && urduAddress.length > 0;
    const showUrduCity = isUrdu && urduCity.length > 0;

    const displayName = showUrduName ? urduName : item.name;
    const displayAddress = showUrduAddress ? urduAddress : (item.address || 'Mosque Area');
    const displayCity = showUrduCity ? urduCity : (item.city || 'Detected City');

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => onPress(item)}
        activeOpacity={0.85}
      >
        {/* Mosque Thumbnail */}
        <View style={styles.imageWrapper}>
          {item.image_url ? (
            <Image
              source={{ uri: item.image_url }}
              style={styles.mosqueImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.placeholderWrapper}>
              <Text style={styles.placeholderEmoji}>🕌</Text>
            </View>
          )}
        </View>

        {/* Mosque Details */}
        <View style={styles.infoWrapper}>
          <Text
            urdu={showUrduName}
            style={[styles.mosqueName, showUrduName && styles.textRtl]}
            numberOfLines={1}
          >
            {displayName}
          </Text>

          <Text
            urdu={showUrduAddress}
            style={[styles.mosqueAddress, showUrduAddress && styles.textRtl]}
            numberOfLines={1}
          >
            {displayAddress}
          </Text>

          <View style={[styles.metaRow, showUrduCity && styles.metaRowRtl]}>
            <Text
              urdu={showUrduCity}
              style={[styles.cityName, showUrduCity && styles.textRtl]}
              numberOfLines={1}
            >
              {displayCity}
            </Text>

            {distanceText ? (
              <View style={styles.distanceBadge}>
                <LocationPinIcon size={11} color={colors.primary} />
                <Text style={styles.distanceText}>{distanceText}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Chevron Right */}
        <View style={styles.chevronWrapper}>
          <ChevronRight size={22} color="#1D3B6D" />
        </View>
      </TouchableOpacity>
    );
  }
);

export interface MasjidDirectoryLayoutProps {
  titleEn: string;
  titleUr: string;
  searchPlaceholderEn: string;
  searchPlaceholderUr: string;
  loadingMessageEn: string;
  loadingMessageUr: string;
  emptyTitleEn: string;
  emptyTitleUr: string;
  emptyDescriptionEn: string;
  emptyDescriptionUr: string;
  mosques: NearbyMosqueItem[];
  loading: boolean;
  error: string | null;
  onRefetch: () => Promise<any> | void;
  groupByArea?: boolean;
}

const SectionItemSeparator = () => <View style={styles.sectionItemSeparator} />;

/**
 * Shared screen layout for Nearby Masjids, All Masjids, and Area-wise Masjids.
 * Keeps header, search bar, cards, loading/error/empty states, and MosqueBottomSheet identical.
 */
export const MasjidDirectoryLayout: React.FC<MasjidDirectoryLayoutProps> = ({
  titleEn,
  titleUr,
  searchPlaceholderEn,
  searchPlaceholderUr,
  loadingMessageEn,
  loadingMessageUr,
  emptyTitleEn,
  emptyTitleUr,
  emptyDescriptionEn,
  emptyDescriptionUr,
  mosques,
  loading,
  error,
  onRefetch,
  groupByArea = false,
}) => {
  const { language, isRtl, triggerToast } = useApp();
  const isUrdu = language === 'ur' || isRtl;
  const { goBack } = useNavigation();
  const insets = useSafeAreaInsets();
  const theme = colors.light;
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [selectedMosque, setSelectedMosque] = useState<NearbyMosqueItem | null>(null);
  const [isBottomSheetVisible, setBottomSheetVisible] = useState(false);
  const searchInputRef = React.useRef<any>(null);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      if (!onlineManager.isOnline()) {
        triggerToast(
          isRtl
            ? 'آپ آف لائن ہیں۔ محفوظ شدہ مساجد دکھائی جا رہی ہیں۔'
            : 'You are offline. Showing cached mosques.'
        );
        return;
      }
      await onRefetch();
    } catch (err) {
      console.warn('[MasjidDirectoryLayout] Refresh error:', err);
    } finally {
      setRefreshing(false);
    }
  }, [refreshing, onRefetch, isRtl, triggerToast]);

  const handleRowPress = useCallback((mosque: NearbyMosqueItem) => {
    setSelectedMosque(mosque);
    setBottomSheetVisible(true);
  }, []);

  const handleCloseSheet = useCallback(() => {
    setBottomSheetVisible(false);
    setSelectedMosque(null);
  }, []);

  const handleBackPress = useCallback(() => {
    if (isBottomSheetVisible) {
      handleCloseSheet();
      return;
    }
    goBack();
  }, [isBottomSheetVisible, handleCloseSheet, goBack]);

  // Intercept Android hardware back press to dismiss bottom sheet if open
  useEffect(() => {
    if (!isBottomSheetVisible) return;

    const onHardwareBackPress = () => {
      handleCloseSheet();
      return true;
    };

    const backHandlerSubscription = BackHandler.addEventListener(
      'hardwareBackPress',
      onHardwareBackPress
    );

    return () => {
      backHandlerSubscription.remove();
    };
  }, [isBottomSheetVisible, handleCloseSheet]);

  const handleOpenMaps = useCallback(async () => {
    if (!selectedMosque) return;
    const { latitude: lat, longitude: lng } = selectedMosque;
    const googleMapsUrl = Platform.select({
      ios: `comgooglemaps://?q=${lat},${lng}&daddr=${lat},${lng}`,
      android: `google.navigation:q=${lat},${lng}`,
      default: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    });
    const fallbackUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    try {
      const supported = await Linking.canOpenURL(googleMapsUrl);
      await Linking.openURL(supported ? googleMapsUrl : fallbackUrl);
    } catch {
      Linking.openURL(fallbackUrl);
    }
  }, [selectedMosque]);

  const handleSearchIconPress = useCallback(() => {
    setIsSearchActive(true);
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 50);
  }, []);

  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
    setIsSearchActive(false);
  }, []);

  const filteredMosques = useMemo(
    () => filterMosquesByQuery(mosques, searchQuery),
    [mosques, searchQuery]
  );

  const areaSections = useMemo(
    () => (groupByArea ? groupMosquesByArea(filteredMosques) : []),
    [groupByArea, filteredMosques]
  );

  const hasVisibleResults = groupByArea
    ? areaSections.length > 0
    : filteredMosques.length > 0;

  const renderMosqueCard = useCallback(
    ({ item }: { item: NearbyMosqueItem }) => (
      <NearbyMosqueCard item={item} isUrdu={isUrdu} onPress={handleRowPress} />
    ),
    [isUrdu, handleRowPress]
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: MosqueAreaGroup<NearbyMosqueItem> }) => {
      const isFirst = areaSections[0]?.key === section.key;
      const areaTitle = isUrdu ? section.titleUr : section.titleEn;

      return (
        <View
          style={[
            styles.sectionHeaderWrap,
            isFirst ? styles.sectionHeaderWrapFirst : undefined,
            isUrdu && styles.sectionHeaderWrapRtl,
          ]}
        >
          <View style={styles.sectionHeaderPill}>
            <Text
              urdu={isUrdu}
              style={[styles.sectionHeaderTitle, isUrdu && styles.sectionHeaderTitleRtl]}
            >
              {areaTitle}
            </Text>
          </View>
        </View>
      );
    },
    [areaSections, isUrdu]
  );

  return (
    <ImageBackground
      source={require('../../../assets/background_image_vertical.png')}
      style={styles.backgroundImage}
      resizeMode="stretch"
    >
      {/* ── Top Header Section with Floating Pill ── */}
      <View style={[styles.headerWrapper, { paddingTop: Math.max(insets.top - 20, 16) }]}>
        <View style={styles.pillContainer}>
          {/* Back Arrow */}
          <TouchableOpacity style={styles.pillActionBtn} onPress={handleBackPress} accessibilityLabel="Go Back">
            <ChevronLeft size={38} color="#1D3B6D" />
          </TouchableOpacity>

          {/* Title or Search Input */}
          {isSearchActive ? (
            <TextInput
              ref={searchInputRef}
              style={[styles.searchInput, isRtl && styles.textRtl]}
              placeholder={isRtl ? searchPlaceholderUr : searchPlaceholderEn}
              placeholderTextColor="#afb0b185"
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
              autoCorrect={false}
            />
          ) : (
            <Text urdu={isUrdu} style={styles.pillTitle} numberOfLines={1}>
              {isUrdu ? titleUr : titleEn}
            </Text>
          )}

          {/* Search icon or Clear button */}
          {isSearchActive ? (
            <TouchableOpacity
              style={styles.pillActionBtn}
              onPress={handleClearSearch}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Clear search"
            >
              <X size={20} color="#1D3B6D" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.pillActionBtn}
              onPress={handleSearchIconPress}
              accessibilityLabel="Search masjids"
            >
              <SearchIcon size={25} color="#1D3B6D" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* ── Main Rounded Container with List ── */}
      <View style={styles.mainContainer}>
        {loading && mosques.length === 0 ? (
          <View style={styles.centerContainer}>
            <LoadingState message={isRtl ? loadingMessageUr : loadingMessageEn} />
          </View>
        ) : hasVisibleResults ? (
          groupByArea ? (
            <SectionList
              sections={areaSections}
              extraData={language}
              keyExtractor={(item) => item.id}
              renderItem={renderMosqueCard}
              renderSectionHeader={renderSectionHeader}
              ItemSeparatorComponent={SectionItemSeparator}
              stickySectionHeadersEnabled={false}
              contentContainerStyle={styles.sectionListContent}
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  colors={[colors.primary]}
                  tintColor={colors.primary}
                />
              }
            />
          ) : (
            <FlatList
              data={filteredMosques}
              extraData={language}
              keyExtractor={(item) => item.id}
              renderItem={renderMosqueCard}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  colors={[colors.primary]}
                  tintColor={colors.primary}
                />
              }
            />
          )
        ) : (
          <View style={styles.centerContainer}>
            {!onlineManager.isOnline() && mosques.length === 0 ? (
              <EmptyState
                isOffline
                title={isRtl ? 'انٹرنیٹ دستیاب نہیں ہے' : 'Internet Unavailable'}
                description={
                  isRtl
                    ? 'آپ آف لائن ہیں۔ مساجد لوڈ کرنے کے لیے انٹرنیٹ سے رابطہ کریں۔'
                    : 'You are currently offline. Connect to the internet to load mosques.'
                }
                onRetry={onRefresh}
                retryLabel={isRtl ? 'دوبارہ کوشش کریں' : 'Retry'}
              />
            ) : error && mosques.length === 0 ? (
              <EmptyState
                title={isRtl ? 'نیٹ ورک کی خرابی' : 'Network Error'}
                description={
                  isRtl
                    ? 'مساجد لوڈ کرنے میں دشواری پیش آئی۔ براہ کرم دوبارہ کوشش کریں۔'
                    : 'Unable to connect to the network. Please check your connection and retry.'
                }
                onRetry={onRefresh}
                retryLabel={isRtl ? 'دوبارہ کوشش کریں' : 'Retry'}
              />
            ) : searchQuery ? (
              <EmptyState
                icon={<Compass size={44} color={colors.secondary} />}
                title={isRtl ? 'کوئی مسجد نہیں ملی' : 'No Mosques Found'}
                description={
                  isRtl
                    ? 'مختلف نام یا علاقے سے تلاش کرنے کی کوشش کریں۔'
                    : 'Try searching with a different mosque name or area.'
                }
              />
            ) : (
              <EmptyState
                icon={<Compass size={44} color={colors.secondary} />}
                title={isRtl ? emptyTitleUr : emptyTitleEn}
                description={isRtl ? emptyDescriptionUr : emptyDescriptionEn}
                onRetry={onRefresh}
                retryLabel={isRtl ? 'دوبارہ لوڈ کریں' : 'Refresh'}
              />
            )}
          </View>
        )}
      </View>

      {/* ── Dimmed Backdrop Overlay when Bottom Sheet is active ── */}
      {isBottomSheetVisible && (
        <TouchableOpacity
          style={styles.sheetBackdrop}
          activeOpacity={1}
          onPress={handleCloseSheet}
          accessibilityLabel="Dismiss bottom sheet"
        />
      )}

      {/* ── Mosque Details Bottom Sheet ── */}
      <AnimatedBottomSheet
        isVisible={isBottomSheetVisible}
        onClose={handleCloseSheet}
        backgroundColor={theme.surface}
      >
        {selectedMosque && (
          <MosqueBottomSheet
            mosque={selectedMosque}
            isRtl={isRtl}
            theme={theme}
            onOpenMaps={handleOpenMaps}
            onClose={handleCloseSheet}
          />
        )}
      </AnimatedBottomSheet>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  backgroundImage: {
    flex: 1,
    width: '100%',
    height: '100%',
  },

  // ── Header & Search Bar ──────────────────────────────────────────────────────
  headerWrapper: {
    paddingBottom: 8,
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
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 3,
      },
      default: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
    }),
  },
  pillActionBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#1D3B6D',
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontSize: 16,
    fontWeight: '700',
    color: '#1D3B6D',
    letterSpacing: 0.2,
    paddingVertical: 0,
  },
  textRtl: {
    textAlign: 'right',
    lineHeight: 18,
  },

  // ── Main White Container ───────────────────────────────────────────────────
  mainContainer: {
    flex: 1,
    backgroundColor: '#ffffff1f',
    paddingTop: 10,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    marginHorizontal: 5,
    overflow: 'hidden',
    marginTop: 16,
  },
  listContent: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: spacing.xxl,
    gap: 12,
  },
  sectionListContent: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: spacing.xxl,
  },
  sectionItemSeparator: {
    height: 12,
  },
  sectionHeaderWrap: {
    alignItems: 'flex-start',
    marginTop: 18,
    marginBottom: 10,
  },
  sectionHeaderWrapFirst: {
    marginTop: 2,
  },
  sectionHeaderWrapRtl: {
    alignItems: 'flex-end',
  },
  sectionHeaderPill: {
    backgroundColor: 'rgba(209, 243, 249, 0.96)',
    borderWidth: 1,
    borderColor: '#88E2EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  sectionHeaderTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1D3B6D',
    letterSpacing: 0.2,
  },
  sectionHeaderTitleRtl: {
    textAlign: 'right',
    lineHeight: 24,
  },

  // ── Mosque Card ──────────────────────────────────────────────────────────────
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#88E2EB',
    padding: 12,
    gap: 5,
    ...Platform.select({
      ios: {
        shadowColor: '#03BECD',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 5,
      },
      android: {
        elevation: 2,
      },
      default: {
        shadowColor: '#03BECD',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 5,
      },
    }),
  },

  // ── Thumbnail ────────────────────────────────────────────────────────────────
  imageWrapper: {
    marginRight: 12,
  },
  mosqueImage: {
    width: 58,
    height: 58,
    borderRadius: 12,
  },
  placeholderWrapper: {
    width: 58,
    height: 58,
    borderRadius: 12,
    backgroundColor: 'rgba(3, 190, 205, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderEmoji: {
    fontSize: 24,
  },

  // ── Info Details ─────────────────────────────────────────────────────────────
  infoWrapper: {
    flex: 1,
    justifyContent: 'center',
  },
  mosqueName: {
    fontSize: typography.sizes.sm + 1,
    fontWeight: typography.weights.bold,
    color: '#1D3B6D',
    marginBottom: 2,
  },
  mosqueAddress: {
    fontSize: typography.sizes.xs,
    color: '#8C9199',
    fontWeight: typography.weights.medium,
    marginBottom: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metaRowRtl: {
    flexDirection: 'row-reverse',
    justifyContent: 'flex-start',
  },
  cityName: {
    fontSize: typography.sizes.xs,
    color: '#1D3B6D',
    fontWeight: typography.weights.semibold,
    flexShrink: 1,
  },
  distanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  distanceText: {
    fontSize: typography.sizes.xs,
    color: colors.primary,
    fontWeight: typography.weights.bold,
  },

  // ── Chevron ──────────────────────────────────────────────────────────────────
  chevronWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingLeft: 4,
  },

  // ── State Screens ────────────────────────────────────────────────────────────
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },

  // ── Dimmed Backdrop for Bottom Sheet ─────────────────────────────────────────
  sheetBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    zIndex: 50,
  },
});

export default MasjidDirectoryLayout;
