import React from 'react';
import { useActiveMosquesQuery } from '../../queries/useMosquesQueries';
import { MasjidDirectoryLayout } from '../../components/mosque/MasjidDirectoryLayout';

export const AllMasjidsScreen: React.FC = () => {
  const { data: mosques = [], isLoading, error, refetch } = useActiveMosquesQuery();

  return (
    <MasjidDirectoryLayout
      titleEn="All Masjids"
      titleUr="تمام مساجد"
      searchPlaceholderEn="Search all masjids..."
      searchPlaceholderUr="تمام مساجد تلاش کریں"
      loadingMessageEn="Loading all masjids..."
      loadingMessageUr="تمام مساجد لوڈ ہو رہی ہیں..."
      emptyTitleEn="No Masjids Available"
      emptyTitleUr="کوئی مسجد دستیاب نہیں"
      emptyDescriptionEn="No active masjids are available in the directory right now."
      emptyDescriptionUr="اس وقت ڈائریکٹری میں کوئی فعال مسجد موجود نہیں ہے۔"
      mosques={mosques}
      loading={isLoading && mosques.length === 0}
      error={error ? (error as Error).message : null}
      onRefetch={refetch}
    />
  );
};

export default AllMasjidsScreen;
