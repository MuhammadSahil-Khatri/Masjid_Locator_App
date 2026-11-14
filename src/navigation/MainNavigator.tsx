import React from 'react';
import { View, StyleSheet, TouchableOpacity, Animated, Dimensions } from 'react-native';
import { Text } from '../components/ui/Text';
import { useApp } from '../context/AppContext';
import { useAuth } from '../hooks/useAuth';
import { colors } from '../theme';
import { AppScreen } from './types';
import { useNavigation } from './NavigationContext';
import { useSystemBars, getScreenBgColor } from '../hooks/useSystemBars';
import { HomeScreen } from '../screens/Home/HomeScreen';
import { AnnouncementsScreen } from '../screens/Announcements/AnnouncementsScreen';
import { CategoryAnnouncementsScreen } from '../screens/Announcements/CategoryAnnouncementsScreen';
import { SearchScreen } from '../screens/Search/SearchScreen';
import { NearestMosquesScreen } from '../screens/Masjids/NearestMosquesScreen';
import { SettingsScreen } from '../screens/Settings/SettingsScreen';
import { ChangePasswordScreen } from '../screens/Settings/ChangePasswordScreen';
import { EditProfileScreen } from '../screens/Settings/EditProfileScreen';
import { PrayerTimesScreen } from '../screens/PrayerTimes/PrayerTimesScreen';
import { QiblaScreen } from '../screens/Qibla/QiblaScreen';
import { storageService } from '../services/storageService';
import { HadeesScreen } from '../screens/Hadees/HadeesScreen';
import { DuaScreen } from '../screens/Duas/DuaScreen';
import { DuaListScreen } from '../screens/Duas/DuaListScreen';
import { NotificationsScreen } from '../screens/Notifications/NotificationsScreen';
import { AnnouncementDetailScreen } from '../screens/Notifications/AnnouncementDetailScreen';
import { HadithDetailScreen } from '../screens/Notifications/HadithDetailScreen';

// Super Admin Imports
import { SuperAdminPanel } from '../screens/SuperAdmin/SuperAdminPanel';
import { ManageMosquesScreen } from '../screens/SuperAdmin/ManageMosquesScreen';
import { ManageAdminsScreen } from '../screens/SuperAdmin/ManageAdminsScreen';
import { ManageSuperAdminsScreen } from '../screens/SuperAdmin/ManageSuperAdminsScreen';
import { ManageHadithScreen } from '../screens/SuperAdmin/ManageHadithScreen';
import { ManageAnnouncementsScreen } from '../screens/SuperAdmin/ManageAnnouncementsScreen';
import { ManageWorshipersScreen } from '../screens/SuperAdmin/ManageWorshipersScreen';
import { AdminPanel } from '../screens/SuperAdmin/AdminPanel';
import { AssignedMosqueScreen } from '../screens/SuperAdmin/AssignedMosqueScreen';
import { LinearGradient } from 'expo-linear-gradient';
import { HomeIcon, AnnouncementIcon, MapIcon, MasjidIcon, SupplicationIcon, SettingsIcon } from './NavbarIcons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export const MainNavigator: React.FC = () => {
  const { currentScreen, params, navigate } = useNavigation();
  const { highContrast: isDark, isRtl, translations } = useApp();
  const currentTheme = colors.light;

  // Slide animation between Notifications screen and Detail screens
  const [transitionState, setTransitionState] = React.useState<{
    activeScreen: AppScreen;
    activeParams: any;
    prevScreen: AppScreen | null;
    prevParams: any;
    direction: 'forward' | 'backward' | null;
  }>({
    activeScreen: currentScreen,
    activeParams: params,
    prevScreen: null,
    prevParams: null,
    direction: null,
  });

  const slideAnim = React.useRef(new Animated.Value(0)).current;
  const prevScreenRef = React.useRef<AppScreen>(currentScreen);
  const prevParamsRef = React.useRef<any>(params);

  React.useEffect(() => {
    const prev = prevScreenRef.current;
    const prevP = prevParamsRef.current;

    // Immediately update refs for the next transition
    prevScreenRef.current = currentScreen;
    prevParamsRef.current = params;

    if (prev === currentScreen) {
      return;
    }

    // 1. Notifications to/from Detail screens
    const isPushNotifications =
      prev === 'Notifications' &&
      (currentScreen === 'HadithDetail' || currentScreen === 'AnnouncementDetail');
    const isPopNotifications =
      (prev === 'HadithDetail' || prev === 'AnnouncementDetail') &&
      currentScreen === 'Notifications';

    // 2. Announcements categories to/from CategoryAnnouncements
    const isPushAnnouncements =
      (prev === 'Announcement' || prev === 'Announcements' || prev === 'Home') &&
      currentScreen === 'CategoryAnnouncements';
    const isPopAnnouncements =
      prev === 'CategoryAnnouncements' &&
      (currentScreen === 'Announcement' || currentScreen === 'Announcements' || currentScreen === 'Home');

    // 3. Duas categories to/from DuaList
    const isPushDuas =
      (prev === 'Supplication' || prev === 'Dua' || prev === 'Home') &&
      (currentScreen === 'DuaList' || currentScreen === 'Duas');
    const isPopDuas =
      (prev === 'DuaList' || prev === 'Duas') &&
      (currentScreen === 'Supplication' || currentScreen === 'Dua' || currentScreen === 'Home');

    const isPush = isPushNotifications || isPushAnnouncements || isPushDuas;
    const isPop = isPopNotifications || isPopAnnouncements || isPopDuas;

    if (isPush) {
      slideAnim.stopAnimation();
      slideAnim.setValue(0);
      setTransitionState({
        activeScreen: currentScreen,
        activeParams: params,
        prevScreen: prev,
        prevParams: prevP,
        direction: 'forward',
      });

      Animated.timing(slideAnim, {
        toValue: 1,
        duration: 280,
        useNativeDriver: true,
      }).start(() => {
        setTransitionState({
          activeScreen: currentScreen,
          activeParams: params,
          prevScreen: null,
          prevParams: null,
          direction: null,
        });
      });
    } else if (isPop) {
      slideAnim.stopAnimation();
      slideAnim.setValue(0);
      setTransitionState({
        activeScreen: currentScreen,
        activeParams: params,
        prevScreen: prev,
        prevParams: prevP,
        direction: 'backward',
      });

      Animated.timing(slideAnim, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }).start(() => {
        setTransitionState({
          activeScreen: currentScreen,
          activeParams: params,
          prevScreen: null,
          prevParams: null,
          direction: null,
        });
      });
    } else {
      setTransitionState({
        activeScreen: currentScreen,
        activeParams: params,
        prevScreen: null,
        prevParams: null,
        direction: null,
      });
    }
  }, [currentScreen]);

  // Synchronize status bar and Android navigation bar with the active screen background
  const activeBgColor = getScreenBgColor(currentScreen, isDark);
  useSystemBars(activeBgColor);

  const { user } = useAuth();

  // Reset protected navigation and return to unauthenticated screen on logout
  React.useEffect(() => {
    const PROTECTED_SCREENS = [
      'SuperAdminPanel',
      'ManageMosques',
      'ManageAdmins',
      'ManageSuperAdmins',
      'ManageHadith',
      'ManageAnnouncements',
      'ManageWorshipers',
      'AdminPanel',
      'AssignedMosque',
      'ChangePassword',
      'EditProfile',
    ];
    if (!user && PROTECTED_SCREENS.includes(currentScreen)) {
      navigate('Settings');
    }
  }, [user, currentScreen, navigate]);

  // Hydrate storageService at app start
  React.useEffect(() => {
    storageService.hydrate();
  }, []);

  // Screen Dispatcher routing
  const renderScreen = (screenToRender: AppScreen = currentScreen, screenParams: any = params) => {
    switch (screenToRender) {
      case 'Home':
        return <HomeScreen />;
      case 'Hadees':
        return <HadeesScreen />;
      case 'Supplication':
      case 'Dua':
        return <DuaScreen />;
      case 'DuaList':
        return (
          <DuaListScreen
            categoryId={screenParams?.categoryId}
            categoryTitleEn={screenParams?.categoryTitleEn || screenParams?.titleEn}
            categoryTitleUr={screenParams?.categoryTitleUr || screenParams?.titleUr}
          />
        );
      case 'Duas':
        if (screenParams?.categoryId) {
          return (
            <DuaListScreen
              categoryId={screenParams?.categoryId}
              categoryTitleEn={screenParams?.categoryTitleEn || screenParams?.titleEn}
              categoryTitleUr={screenParams?.categoryTitleUr || screenParams?.titleUr}
            />
          );
        }
        return <DuaScreen />;
      case 'Announcement':
      case 'Announcements':
        return <AnnouncementsScreen />;
      case 'CategoryAnnouncements':
        return (
          <CategoryAnnouncementsScreen
            categoryId={screenParams?.categoryId}
            categoryNameEn={screenParams?.categoryNameEn || screenParams?.categoryName}
            categoryNameUr={screenParams?.categoryNameUr}
          />
        );
      case 'Search':
        return <SearchScreen />;
      case 'Masjids':
        return <NearestMosquesScreen />;
      case 'Settings':
        return <SettingsScreen />;
      case 'PrayerTimes':
        return <PrayerTimesScreen />;
      case 'Qibla':
        return <QiblaScreen />;
      case 'SuperAdminPanel':
        return <SuperAdminPanel />;
      case 'ManageMosques':
        return <ManageMosquesScreen />;
      case 'ManageAdmins':
        return <ManageAdminsScreen />;
      case 'ManageSuperAdmins':
        return <ManageSuperAdminsScreen />;
      case 'ManageHadith':
        return <ManageHadithScreen />;
      case 'ManageAnnouncements':
        return <ManageAnnouncementsScreen />;
      case 'ManageWorshipers':
        return <ManageWorshipersScreen />;
      case 'AdminPanel':
        return <AdminPanel />;
      case 'AssignedMosque':
        return <AssignedMosqueScreen />;
      case 'ChangePassword':
        return <ChangePasswordScreen />;
      case 'EditProfile':
        return <EditProfileScreen />;
      case 'Notifications':
        return <NotificationsScreen />;
      case 'AnnouncementDetail':
        return <AnnouncementDetailScreen id={screenParams?.id} />;
      case 'HadithDetail':
        return <HadithDetailScreen id={screenParams?.id} />;
      default:
        return <HomeScreen />;
    }
  };

  const navItems = [
    {
      key: 'Home' as const,
      label: isRtl ? 'ہوم' : 'Home',
      Icon: HomeIcon,
      iconSize: 20,
    },
    {
      key: 'Announcement' as const,
      label: isRtl ? 'اعلانات' : 'Announcement',
      Icon: AnnouncementIcon,
      iconSize: 22,
    },
    {
      key: 'Masjids' as const,
      label: isRtl ? 'نزدیکی مساجد' : 'Nearby\nMasjids',
      Icon: MasjidIcon,
      iconSize: 20,
    },
    {
      key: 'Supplication' as const,
      label: isRtl ? 'دعائیں' : 'Supplication',
      Icon: SupplicationIcon,
      iconSize: 20,
    },
    {
      key: 'Settings' as const,
      label: isRtl ? 'ترتیبات' : 'Setting',
      Icon: SettingsIcon,
      iconSize: 20,
    },
  ];

  const showBottomBar = true;

  return (
    <View style={[styles.container, { backgroundColor: currentTheme.background }]}>
      {/* Screen container */}
      <View style={styles.content}>
        {transitionState.direction === null ? (
          renderScreen(transitionState.activeScreen, transitionState.activeParams)
        ) : transitionState.direction === 'forward' ? (
          <View style={StyleSheet.absoluteFill}>
            {/* Outgoing Notifications screen slides to the left */}
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                {
                  transform: [
                    {
                      translateX: slideAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, -SCREEN_WIDTH],
                      }),
                    },
                  ],
                },
              ]}
            >
              {renderScreen(transitionState.prevScreen!, transitionState.prevParams)}
            </Animated.View>

            {/* Incoming Detail screen slides in from the right */}
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                {
                  transform: [
                    {
                      translateX: slideAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [SCREEN_WIDTH, 0],
                      }),
                    },
                  ],
                },
              ]}
            >
              {renderScreen(transitionState.activeScreen, transitionState.activeParams)}
            </Animated.View>
          </View>
        ) : (
          <View style={StyleSheet.absoluteFill}>
            {/* Incoming Notifications screen returns from the left */}
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                {
                  transform: [
                    {
                      translateX: slideAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-SCREEN_WIDTH, 0],
                      }),
                    },
                  ],
                },
              ]}
            >
              {renderScreen(transitionState.activeScreen, transitionState.activeParams)}
            </Animated.View>

            {/* Outgoing Detail screen slides out to the right */}
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                {
                  transform: [
                    {
                      translateX: slideAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, SCREEN_WIDTH],
                      }),
                    },
                  ],
                },
              ]}
            >
              {renderScreen(transitionState.prevScreen!, transitionState.prevParams)}
            </Animated.View>
          </View>
        )}
      </View>

      {/* Bottom Nav Bar */}
      {showBottomBar && (
        <View style={[
          styles.bottomBar,
          {
            backgroundColor: currentTheme.navBg,
            borderTopColor: '#0081A0',
          },
        ]}>
          {navItems.map((item) => {
            const isActive =
              currentScreen === item.key ||
              (item.key === 'Supplication' && (currentScreen === 'Duas' || currentScreen === 'Dua' || currentScreen === 'DuaList')) ||
              (item.key === 'Announcement' && (currentScreen === 'Announcements' || currentScreen === 'CategoryAnnouncements')) ||
              (item.key === 'Settings' && [
                'SuperAdminPanel',
                'AdminPanel',
                'ManageMosques',
                'ManageAdmins',
                'ManageSuperAdmins',
                'ManageHadith',
                'ManageAnnouncements',
                'ManageWorshipers',
                'AssignedMosque',
                'ChangePassword',
                'EditProfile',
              ].includes(currentScreen));
            const iconColor = isActive ? '#FFFFFF' : '#1D3B6D';

            if (isActive) {
              return (
                <TouchableOpacity
                  key={item.key}
                  style={styles.tabBtnActive}
                  onPress={() => navigate(item.key)}
                  activeOpacity={0.85}
                >
                  <LinearGradient
                    colors={colors.gradients.cyan as [string, string]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.activeGradient}
                  >
                    <item.Icon size={item.iconSize} color={iconColor} isActive={true} />
                    <Text style={styles.tabLabelActive} numberOfLines={1}>
                      {item.label}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              );
            }

            return (
              <TouchableOpacity
                key={item.key}
                style={styles.tabBtn}
                onPress={() => navigate(item.key)}
                activeOpacity={0.7}
              >
                <item.Icon size={item.iconSize} color={iconColor} isActive={false} />
                <Text style={[styles.tabLabel, { color: '#1D3B6D' }]} numberOfLines={1}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    overflow: 'hidden',
  },
  bottomBar: {
    height: 74,
    borderTopWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 4,
    elevation: 12,
    shadowColor: '#0081A0',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  tabBtn: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tabBtnActive: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeGradient: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 25,
    paddingVertical: 8,
    paddingHorizontal: 8,
    gap: 4,
    minWidth: 68,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
    letterSpacing: 0.1,
  },
  tabLabelActive: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.1,
  },
  rowReverse: {
    flexDirection: 'row-reverse',
  },
});
export default MainNavigator;
