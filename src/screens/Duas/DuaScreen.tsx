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
import { duaService } from '../../services/duaService';
import { DuaCategoryCard } from './DuaCategoryCard';
import { BackArrowIcon } from './DuaIcons';

export interface DuaScreenProps {
  categoryId?: string | null;
}

// Preserve category list scroll offset across screen transitions
const savedCategoryListScrollOffset = { current: 0 };

export const DuaScreen: React.FC<DuaScreenProps> = () => {
  const insets = useSafeAreaInsets();
  const { navigate, goBack } = useNavigation();
  const { isRtl } = useApp();

  const flatListRef = useRef<FlatList>(null);
  const categories = useMemo(() => duaService.getCategories(), []);

  // Restore preserved scroll position
  useEffect(() => {
    if (savedCategoryListScrollOffset.current > 0) {
      const offset = savedCategoryListScrollOffset.current;
      const timer = setTimeout(() => {
        flatListRef.current?.scrollToOffset({
          offset,
          animated: false,
        });
      }, 30);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleCategoryScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      savedCategoryListScrollOffset.current = event.nativeEvent.contentOffset.y;
    },
    []
  );

  const screenTitle = isRtl ? 'دعائیں' : 'Supplication';

  return (
    <ImageBackground
      source={require('../../../assets/background_image_vertical.png')}
      style={styles.container}
      imageStyle={styles.backgroundImageStyle}
      resizeMode="stretch"
    >
      {/* ── Floating Pill Header ── */}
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

      {/* ── Categories List ── */}
      <View style={styles.contentArea}>
        <View style={styles.scrollContainer}>
          <FlatList
            ref={flatListRef}
            data={categories}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: Math.max(insets.bottom, 20) + 75 },
            ]}
            showsVerticalScrollIndicator={false}
            onScroll={handleCategoryScroll}
            scrollEventThrottle={16}
            renderItem={({ item }) => (
              <DuaCategoryCard
                category={item}
                onPress={() =>
                  navigate('Duas', {
                    categoryId: item.id,
                    categoryTitleEn: item.titleEn,
                    categoryTitleUr: item.titleUr,
                  })
                }
                isRtl={isRtl}
              />
            )}
          />
        </View>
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
  scrollContainer: {
    flex: 1,
    backgroundColor: '#ffffff1f',
    paddingTop: 10,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    marginHorizontal: 5,
    overflow: 'hidden',
  },
  listContent: {
    paddingHorizontal: 10,
    paddingTop: 8,
  },
  rowReverse: {
    flexDirection: 'row-reverse',
  },
});

export default DuaScreen;
