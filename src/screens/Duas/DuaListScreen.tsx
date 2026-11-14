import React, { useMemo, useCallback, useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ImageBackground,
  Platform,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../components/ui/Text';
import { useNavigation } from '../../navigation/NavigationContext';
import { useApp } from '../../context/AppContext';
import { duaService, DuaItem } from '../../services/duaService';
import { DuaCard } from './DuaCard';
import { BackArrowIcon } from './DuaIcons';

export interface DuaListScreenProps {
  categoryId?: string | null;
  categoryTitleEn?: string;
  categoryTitleUr?: string;
}

// Preserve scroll offsets per category across navigations
const savedCategoryScrollOffsets: Record<string, number> = {};

export const DuaListScreen: React.FC<DuaListScreenProps> = ({
  categoryId: propCategoryId,
  categoryTitleEn: propTitleEn,
  categoryTitleUr: propTitleUr,
}) => {
  const insets = useSafeAreaInsets();
  const { params, goBack } = useNavigation();
  const { isRtl } = useApp();

  const categoryId = propCategoryId || params?.categoryId || '';
  const flatListRef = useRef<FlatList>(null);

  const category = useMemo(() => {
    if (!categoryId) return null;
    return duaService.getCategoryById(categoryId);
  }, [categoryId]);

  const displayedDuas = useMemo(() => {
    if (!categoryId) return [];
    return duaService.getDuasByCategory(categoryId);
  }, [categoryId]);

  // Restore scroll position for this specific category
  useEffect(() => {
    if (categoryId) {
      const savedOffset = savedCategoryScrollOffsets[categoryId] || 0;
      if (savedOffset > 0) {
        const timer = setTimeout(() => {
          flatListRef.current?.scrollToOffset({
            offset: savedOffset,
            animated: false,
          });
        }, 50);
        return () => clearTimeout(timer);
      }
    }
  }, [categoryId]);

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (categoryId) {
        savedCategoryScrollOffsets[categoryId] = event.nativeEvent.contentOffset.y;
      }
    },
    [categoryId]
  );

  const screenTitle = useMemo(() => {
    if (isRtl) {
      return propTitleUr || params?.categoryTitleUr || category?.titleUr || category?.titleEn || 'دعائیں';
    }
    return propTitleEn || params?.categoryTitleEn || category?.titleEn || category?.titleUr || 'Supplications';
  }, [isRtl, propTitleUr, propTitleEn, params, category]);

  const renderDuaItem = useCallback(
    ({ item, index }: { item: DuaItem; index: number }) => (
      <DuaCard dua={item} index={index} isRtl={isRtl} />
    ),
    [isRtl]
  );

  return (
    <ImageBackground
      source={require('../../../assets/background_image_vertical.png')}
      style={styles.container}
      imageStyle={styles.backgroundImageStyle}
      resizeMode="stretch"
    >
      {/* ── Top Floating Pill Header ── */}
      <View style={[styles.headerWrapper, { paddingTop: Math.max(insets.top - 20, 16) }]}>
        <View style={[styles.pillContainer, isRtl && styles.rowReverse]}>
          <TouchableOpacity
            style={styles.pillActionBtn}
            activeOpacity={0.7}
            onPress={goBack}
            accessibilityLabel="Go Back"
          >
            <View style={isRtl ? { transform: [{ scaleX: -1 }] } : undefined}>
              <BackArrowIcon size={14} color="#1D3B6D" />
            </View>
          </TouchableOpacity>

          <Text style={styles.pillTitle} numberOfLines={1}>
            {screenTitle}
          </Text>

          <View style={styles.pillActionPlaceholder} />
        </View>
      </View>

      {/* ── Dua List ── */}
      <View style={styles.contentArea}>
        <FlatList
          ref={flatListRef}
          data={displayedDuas}
          keyExtractor={(item) => item.id}
          renderItem={renderDuaItem}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 75 },
          ]}
          showsVerticalScrollIndicator={false}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={5}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyCard}>
                <Text style={styles.emptyIcon}>📖</Text>
                <Text style={styles.emptyTitle}>
                  {isRtl ? 'کوئی دعا نہیں ملی' : 'No Supplications Found'}
                </Text>
                <Text style={styles.emptySubtitle}>
                  {isRtl
                    ? 'اس زمرے میں فی الحال کوئی دعا دستیاب نہیں ہے۔'
                    : 'No supplications available in this category.'}
                </Text>
              </View>
            </View>
          }
        />
      </View>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backgroundImageStyle: {
    width: '100%',
    height: '100%',
  },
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
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
      default: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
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
    fontSize: 16,
    fontWeight: '700',
    color: '#1D3B6D',
    textAlign: 'center',
    letterSpacing: 0.2,
    flex: 1,
  },
  pillActionPlaceholder: {
    width: 32,
    height: 32,
  },
  contentArea: {
    flex: 1,
    overflow: 'hidden',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  rowReverse: {
    flexDirection: 'row-reverse',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#E8F3F5',
    padding: 32,
    alignItems: 'center',
    width: '100%',
    ...Platform.select({
      ios: {
        shadowColor: '#0081A0',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
      },
      android: { elevation: 4 },
      default: {
        shadowColor: '#0081A0',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
      },
    }),
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1D3B6D',
    textAlign: 'center',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#666666',
    textAlign: 'center',
    lineHeight: 18,
  },
});

export default DuaListScreen;
