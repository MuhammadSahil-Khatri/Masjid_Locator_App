import React, { useEffect, useRef } from 'react';
import { onlineManager } from '@tanstack/react-query';
import { useActiveMosquesQuery } from '../../queries/useMosquesQueries';
import { MasjidDirectoryLayout } from '../../components/mosque/MasjidDirectoryLayout';

export const AreaWiseMasjidsScreen: React.FC = () => {
  const { data: mosques = [], isLoading, error, refetch } = useActiveMosquesQuery();
  const hasRefetchedMissingAreaRef = useRef(false);

  // Backfill area/area_ur once if persisted cache predates these columns
  useEffect(() => {
    if (
      !hasRefetchedMissingAreaRef.current &&
      onlineManager.isOnline() &&
      mosques.length > 0 &&
      mosques.every((m) => m.area === undefined)
    ) {
      hasRefetchedMissingAreaRef.current = true;
      refetch();
    }
  }, [mosques, refetch]);

  return (
    <MasjidDirectoryLayout
      titleEn="Area-wise Masjids"
      titleUr="علاقہ وار مساجد"
      searchPlaceholderEn="Search area or masjid..."
      searchPlaceholderUr="علاقہ یا مسجد تلاش کریں"
      loadingMessageEn="Loading area-wise masjids..."
      loadingMessageUr="علاقہ وار مساجد لوڈ ہو رہی ہیں..."
      emptyTitleEn="No Area Masjids Available"
      emptyTitleUr="کوئی مسجد دستیاب نہیں"
      emptyDescriptionEn="No active masjids are currently assigned to these areas."
      emptyDescriptionUr="ان علاقوں میں فی الحال کوئی فعال مسجد موجود نہیں ہے۔"
      mosques={mosques}
      loading={isLoading && mosques.length === 0}
      error={error ? (error as Error).message : null}
      onRefetch={refetch}
      groupByArea
    />
  );
};

export default AreaWiseMasjidsScreen;
