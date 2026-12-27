import type { Coordinates, OpenTable, PlaceCategory } from '../../types';

export type PlaceSource = 'osm' | 'google' | 'mapbox';

export interface PlaceResult {
  id: string;
  source: PlaceSource;
  name: string;
  category: PlaceCategory;
  address: string;
  city: string;
  area: string;
  coords: Coordinates;
  distanceKm?: number;
  website?: string;
  phone?: string;
  openingHours?: string;
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  attribution: string;
  existingTablesCount?: number;
  existingTableIds?: string[];
}

export interface PlacesSearchParams {
  query?: string;
  near?: Coordinates;
  radiusKm?: number;
  categories?: PlaceCategory[];
  limit?: number;
  /** Tables currently shown in the UI; duplicates of these within 150 m are removed. */
  localTables?: OpenTable[];
  /** Full directory of tables used to annotate "N tables here" on unshown matches. */
  allTables?: OpenTable[];
  /** Explicit user trigger flag (used in demo mode so browser never hits OSM without user tap). */
  explicitUserTrigger?: boolean;
  signal?: AbortSignal;
}

export interface PlacesSearchResponse {
  results: PlaceResult[];
  totalBeforeFilter: number;
  provider: PlaceSource;
  attribution: string;
  cached: boolean;
  areaLabel?: string;
}

export type PlacesSearchErrorCode =
  | 'OFFLINE'
  | 'RATE_LIMITED'
  | 'PROVIDER_ERROR'
  | 'OUTSIDE_KENYA'
  | 'INVALID_INPUT'
  | 'ABORTED';

export class PlacesSearchError extends Error {
  readonly code: PlacesSearchErrorCode;

  constructor(code: PlacesSearchErrorCode, message: string) {
    super(message);
    this.name = 'PlacesSearchError';
    this.code = code;
  }
}

export interface PlacesProvider {
  readonly source: PlaceSource;
  readonly attribution: string;
  search: (params: {
    query?: string;
    near?: Coordinates;
    radiusKm: number;
    categories: PlaceCategory[];
    limit: number;
    explicitUserTrigger?: boolean;
    signal?: AbortSignal;
  }) => Promise<PlacesSearchResponse>;
}

export interface SavedPlace {
  id: string;
  placeId: string;
  source: PlaceSource;
  name: string;
  category: PlaceCategory;
  address: string;
  city: string;
  area: string;
  coords: Coordinates;
  website?: string;
  phone?: string;
  openingHours?: string;
  attribution: string;
  createdAtIso: string;
}

export interface PlaceReportInput {
  placeSource: PlaceSource;
  placeSourceId: string;
  placeName: string;
  reason: string;
  note?: string;
}

export interface PlaceReportRecord extends PlaceReportInput {
  id: string;
  status: 'submitted' | 'reviewed' | 'resolved';
  createdAtIso: string;
}
