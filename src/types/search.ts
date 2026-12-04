/**
 * Optimized types for Search Screen
 * Only includes fields needed for search and map display
 */

export interface SearchMosque {
  id: string;
  name: string;
  name_ur?: string | null;
  address: string;
  address_ur?: string | null;
  city: string;
  city_ur?: string | null;
  area?: string | null;
  area_ur?: string | null;
  latitude: number;
  longitude: number;
  image_url: string | null;
  capacity?: number | null;
  is_active: boolean;
}

// Extended mosque data fetched only when needed
export interface MosqueDetails {
  id: string;
  name: string;
  name_ur?: string | null;
  address: string;
  address_ur?: string | null;
  city: string;
  city_ur?: string | null;
  area?: string | null;
  area_ur?: string | null;
  latitude: number;
  longitude: number;
  image_url: string | null;
  capacity?: number | null;
  is_active: boolean;
  description?: string | null;
  tags: string[];
  admin_name: string | null;
  admin_email: string | null;
}
