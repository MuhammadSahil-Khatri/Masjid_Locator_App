import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { SearchMosque } from '../types/search';
import { getDistance } from 'geolib';

export const MOSQUES_QUERY_KEYS = {
  allActive: ['mosques', 'active'] as const,
};

export interface MosqueAreaConfig {
  key: 'City Center' | 'Latifabad & Giddu Chowk' | 'Kotri';
  labelEn: string;
  labelUr: string;
}

export const MOSQUE_AREAS: readonly MosqueAreaConfig[] = [
  { key: 'City Center', labelEn: 'City Center', labelUr: 'سٹی سینٹر' },
  {
    key: 'Latifabad & Giddu Chowk',
    labelEn: 'Latifabad & Giddu Chowk',
    labelUr: 'لطیف آباد اور گڈو چوک',
  },
  { key: 'Kotri', labelEn: 'Kotri', labelUr: 'کوٹری' },
] as const;

/**
 * Fetches all active mosques with essential coordinate and detail fields.
 */
async function fetchActiveMosques(): Promise<SearchMosque[]> {
  const { data, error } = await supabase
    .from('mosques')
    .select('id, name, name_ur, address, address_ur, city, city_ur, area, area_ur, latitude, longitude, image_url, is_active')
    .eq('is_active', true)
    .order('name', { ascending: true });

  if (error) {
    console.warn('[useMosquesQueries] Error fetching mosques from Supabase:', error.message);
    throw error;
  }

  return (data || []).map((m: any) => ({
    id: m.id,
    name: m.name,
    name_ur: m.name_ur ?? null,
    address: m.address,
    address_ur: m.address_ur ?? null,
    city: m.city,
    city_ur: m.city_ur ?? null,
    area: m.area ?? null,
    area_ur: m.area_ur ?? null,
    latitude: m.latitude,
    longitude: m.longitude,
    image_url: m.image_url,
    capacity: m.capacity ?? null,
    is_active: m.is_active,
  }));
}

/**
 * Primary hook for all active mosques (cached offline & fresh in background).
 */
export function useActiveMosquesQuery() {
  return useQuery({
    queryKey: MOSQUES_QUERY_KEYS.allActive,
    queryFn: fetchActiveMosques,
    staleTime: 1000 * 60 * 5,              // 5 minutes fresh data window
    gcTime: 1000 * 60 * 60 * 24 * 7,      // 7 days in persistent storage
    refetchOnMount: true,                  // Only revalidate if stale
    refetchOnReconnect: true,              // Only revalidate if stale
  });
}

/**
 * Hook that computes the 10 nearest mosques from the cached active mosques list
 * based on user coordinates. Avoids fragmented location-keyed cache entries.
 */
export function useNearestMosquesQuery(userLocation?: { lat: number; lng: number } | null) {
  const query = useActiveMosquesQuery();

  const nearestMosques: SearchMosque[] = useMemo(() => {
    const rawList = query.data || [];
    if (rawList.length === 0) return [];

    if (!userLocation || userLocation.lat === 0 || userLocation.lng === 0) {
      return rawList.slice(0, 10).map((m) => ({ ...m, distance: 0 }));
    }

    return rawList
      .map((m) => {
        const dist = getDistance(
          { latitude: userLocation.lat, longitude: userLocation.lng },
          { latitude: m.latitude, longitude: m.longitude }
        );
        return {
          ...m,
          distance: dist / 1000, // in kilometers
        };
      })
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 10);
  }, [query.data, userLocation?.lat, userLocation?.lng]);

  return {
    ...query,
    mosques: nearestMosques,
    allMosques: query.data || [],
  };
}

export interface MosqueAreaGroup<T extends SearchMosque = SearchMosque> {
  key: MosqueAreaConfig['key'];
  titleEn: string;
  titleUr: string;
  data: T[];
}

/**
 * Filters mosque records by search text across English and Urdu fields.
 */
export function filterMosquesByQuery<T extends SearchMosque>(
  mosques: T[],
  searchQuery: string
): T[] {
  const trimmed = searchQuery.trim().toLowerCase();
  if (!trimmed) return mosques;

  return mosques.filter(
    (m) =>
      m.name?.toLowerCase().includes(trimmed) ||
      m.name_ur?.toLowerCase().includes(trimmed) ||
      m.address?.toLowerCase().includes(trimmed) ||
      m.address_ur?.toLowerCase().includes(trimmed) ||
      m.city?.toLowerCase().includes(trimmed) ||
      m.city_ur?.toLowerCase().includes(trimmed) ||
      m.area?.toLowerCase().includes(trimmed) ||
      m.area_ur?.toLowerCase().includes(trimmed)
  );
}

/**
 * Groups active mosques into the three supported Hyderabad/Kotri area buckets,
 * hiding empty groups and safely ignoring null or unexpected area values.
 */
export function groupMosquesByArea<T extends SearchMosque>(
  mosques: T[]
): MosqueAreaGroup<T>[] {
  return MOSQUE_AREAS.map((cfg) => {
    const keyLower = cfg.key.toLowerCase();
    const matched = mosques.filter((m) => {
      if (m.is_active === false) return false;
      const areaEn = typeof m.area === 'string' ? m.area.trim().toLowerCase() : '';
      if (areaEn) {
        return areaEn === keyLower;
      }
      const areaUr = typeof m.area_ur === 'string' ? m.area_ur.trim() : '';
      return areaUr.length > 0 && areaUr === cfg.labelUr;
    });

    const dbUrduLabel = matched.find(
      (m) => typeof m.area_ur === 'string' && m.area_ur.trim().length > 0
    )?.area_ur?.trim();

    return {
      key: cfg.key,
      titleEn: cfg.labelEn,
      titleUr: dbUrduLabel || cfg.labelUr,
      data: matched,
    };
  }).filter((group) => group.data.length > 0);
}
