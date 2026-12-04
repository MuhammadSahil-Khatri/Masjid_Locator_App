export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Hadees: undefined;
  Search: undefined;
  Announcement: undefined;
  Masjids: undefined;
  Favorites: undefined;
  Profile: undefined;
  Settings: undefined;
  Qibla: undefined;
  PrayerTimes: undefined;
  Supplication: undefined;
  Duas: undefined;
  Dua: undefined;
  DuaList: undefined;
};

export type AppScreen = 
  | keyof MainTabParamList 
  | 'Supplication'
  | 'Duas'
  | 'Dua'
  | 'DuaList'
  | 'Announcements'
  | 'Masjids'
  | 'AllMasjids'
  | 'AreaWiseMasjids'
  | 'Auth' 
  | 'MosqueDetails' 
  | 'PrayerTimes'
  | 'Splash' 
  | 'Welcome'
  | 'CategoryAnnouncements'
  | 'SuperAdminPanel'
  | 'ManageMosques'
  | 'ManageAdmins'
  | 'ManageSuperAdmins'
  | 'ManageHadith'
  | 'ManageAnnouncements'
  | 'ManageWorshipers'
  | 'AdminPanel'
  | 'AssignedMosque'
  | 'ChangePassword'
  | 'EditProfile'
  | 'Notifications'
  | 'AnnouncementDetail'
  | 'HadithDetail';

export interface NavigationProps {
  currentScreen: AppScreen;
  navigateTo: (screen: AppScreen, params?: any) => void;
  params?: any;
}
