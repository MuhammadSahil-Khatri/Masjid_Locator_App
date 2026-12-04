import React from 'react';
import { useUserLocation } from '../../hooks/useUserLocation';
import { useNearestMosques } from '../../hooks/useNearestMosques';
import {
  MasjidDirectoryLayout,
  NearbyMosqueCard,
  NearbyMosqueItem,
} from '../../components/mosque/MasjidDirectoryLayout';

export { NearbyMosqueCard };
export type { NearbyMosqueItem };

export const NearestMosquesScreen: React.FC = () => {
  const { location } = useUserLocation();
  // Fetch and cache strictly the top 10 nearest mosques
  const { mosques, loading, error, refetch } = useNearestMosques(location);

  return (
    <MasjidDirectoryLayout
      titleEn="Masjids"
      titleUr="مساجد"
      searchPlaceholderEn="Search masjids..."
      searchPlaceholderUr="قریبی مساجد تلاش کریں"
      loadingMessageEn="Finding nearby mosques..."
      loadingMessageUr="قریبی مساجد تلاش کی جا رہی ہیں..."
      emptyTitleEn="No Nearby Mosques"
      emptyTitleUr="کوئی مسجد دستیاب نہیں"
      emptyDescriptionEn="Unable to find mosques near your location. Please check your GPS location."
      emptyDescriptionUr="آپ کے مقام کے قریب کوئی مسجد نہیں ملی۔"
      mosques={mosques}
      loading={loading}
      error={error}
      onRefetch={refetch}
    />
  );
};

export default NearestMosquesScreen;
