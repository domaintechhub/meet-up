/// <reference types="google.maps" />
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  Armchair,
  Bookmark,
  CheckCircle2,
  Compass,
  ExternalLink,
  Heart,
  MapPin,
  Navigation,
  PlusCircle,
  Share2,
  Star,
} from 'lucide-react';
import { usePreferences, useT } from '../contexts/AppPreferencesContext';
import { OpenTable } from '../data/neighbors';
import { formatDistanceKm, getNeighborhoodCoords, haversineKm } from '../lib/geo';
import { formatKesFee } from '../lib/i18n';
import {
  formatContactMethodShort,
  formatDomainLabel,
  formatKidsAllowedShort,
  formatPriceTierLabel,
  isOsmSuggestedPlace,
  sanitizeExternalUrl,
} from '../lib/placeInfo';
import type { PlaceResult } from '../lib/placesSearch/types';
import { buildWhatsAppShareUrl } from '../lib/share';
import type { Coordinates, SavedPlaceRecord } from '../types';

export interface GoogleOpenTablesMapProps {
  tables: OpenTable[];
  joinedTableIds: string[];
  waitlistTableIds: string[];
  favoriteTableIds?: string[];
  onSelectPlace: (place: OpenTable) => void;
  onToggleJoinTable: (tableId: string) => void;
  onToggleWaitlistTable: (tableId: string) => void;
  onToggleFavoriteTable?: (tableId: string) => void;
  mapPlaces?: PlaceResult[];
  savedPlaces?: SavedPlaceRecord[];
  focusedPlace?: PlaceResult | null;
  isSearchingArea?: boolean;
  onSearchArea?: (center: Coordinates, radiusKm: number) => void;
  onHostAtPlace?: (place: PlaceResult) => void;
  onToggleSavePlace?: (place: PlaceResult) => void;
}

const NAIROBI_CENTER = { lat: -1.2864, lng: 36.8172 };

const CameraController: React.FC<{
  tables: OpenTable[];
  mapPlaces: PlaceResult[];
  focusedPlace: PlaceResult | null;
  onUserMove: () => void;
}> = ({ tables, mapPlaces, focusedPlace, onUserMove }) => {
  const map = useMap();
  const hasFittedRef = useRef(false);
  const lastFocusIdRef = useRef<string | null>(null);
  const onUserMoveRef = useRef(onUserMove);
  onUserMoveRef.current = onUserMove;

  useEffect(() => {
    if (!map) return;
    const listener = map.addListener('dragend', () => onUserMoveRef.current());
    const zoomListener = map.addListener('zoom_changed', () => {
      if (hasFittedRef.current) onUserMoveRef.current();
    });
    return () => {
      listener.remove();
      zoomListener.remove();
    };
  }, [map]);

  useEffect(() => {
    if (!map) return;
    if (focusedPlace && lastFocusIdRef.current !== focusedPlace.id) {
      lastFocusIdRef.current = focusedPlace.id;
      map.panTo(focusedPlace.coords);
      map.setZoom(15);
      return;
    }
    if (hasFittedRef.current) return;
    if (typeof google === 'undefined' || !google.maps?.LatLngBounds) return;

    const bounds = new google.maps.LatLngBounds();
    let count = 0;
    for (const table of tables.slice(0, 60)) {
      const fallback = getNeighborhoodCoords(table.city);
      const lat = table.coords?.lat ?? fallback.lat;
      const lng = table.coords?.lng ?? fallback.lng;
      bounds.extend({ lat, lng });
      count += 1;
    }
    for (const place of mapPlaces) {
      bounds.extend(place.coords);
      count += 1;
    }
    if (count === 1) {
      const target = mapPlaces[0]?.coords ?? tables[0]?.coords ?? NAIROBI_CENTER;
      map.setCenter(target);
      map.setZoom(13);
      hasFittedRef.current = true;
    } else if (count > 1) {
      map.fitBounds(bounds, 48);
      hasFittedRef.current = true;
    }
  }, [map, tables, mapPlaces, focusedPlace]);

  return null;
};

const SearchAreaButton: React.FC<{
  visible: boolean;
  isSearching: boolean;
  onTrigger: (center: Coordinates, radiusKm: number) => void;
}> = ({ visible, isSearching, onTrigger }) => {
  const map = useMap();
  const t = useT();
  if (!visible || !map) return null;

  const handleClick = () => {
    const center = map.getCenter();
    const bounds = map.getBounds();
    if (!center) return;
    const c = { lat: center.lat(), lng: center.lng() };
    let radiusKm = 10;
    if (bounds) {
      const ne = bounds.getNorthEast();
      radiusKm = Math.min(
        50,
        Math.max(2, Math.round(haversineKm(c, { lat: ne.lat(), lng: ne.lng() }))),
      );
    }
    onTrigger(c, radiusKm);
  };

  return (
    <button
      type="button"
      disabled={isSearching}
      onClick={handleClick}
      className="absolute top-3 left-1/2 -translate-x-1/2 z-10 min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant shadow-md hover:border-light-primary font-label text-label-md cursor-pointer disabled:opacity-70"
    >
      <Compass className="w-4 h-4 text-light-primary" aria-hidden="true" />
      <span>{isSearching ? 'Searching...' : t('places.searchAreaBtn')}</span>
    </button>
  );
};

export const GoogleOpenTablesMap: React.FC<GoogleOpenTablesMapProps> = ({
  tables,
  joinedTableIds,
  waitlistTableIds,
  favoriteTableIds = [],
  onSelectPlace,
  onToggleJoinTable,
  onToggleWaitlistTable,
  onToggleFavoriteTable,
  mapPlaces = [],
  savedPlaces = [],
  focusedPlace = null,
  isSearchingArea = false,
  onSearchArea,
  onHostAtPlace,
  onToggleSavePlace,
}) => {
  const { locale } = usePreferences();
  const t = useT();
  const [selectedTableId, setSelectedTableId] = useState<string | null>(tables[0]?.id ?? null);
  const [selectedMapPlaceId, setSelectedMapPlaceId] = useState<string | null>(null);
  const [showSearchAreaBtn, setShowSearchAreaBtn] = useState(Boolean(onSearchArea));

  useEffect(() => {
    if (focusedPlace) {
      setSelectedMapPlaceId(focusedPlace.id);
    }
  }, [focusedPlace]);

  const combinedPlaces = useMemo(
    () =>
      focusedPlace && !mapPlaces.some((p) => p.id === focusedPlace.id)
        ? [focusedPlace, ...mapPlaces]
        : mapPlaces,
    [focusedPlace, mapPlaces],
  );

  const selectedMapPlace = useMemo(
    () =>
      selectedMapPlaceId
        ? combinedPlaces.find((p) => p.id === selectedMapPlaceId) ?? null
        : null,
    [combinedPlaces, selectedMapPlaceId],
  );

  const selectedTable = useMemo(() => {
    if (selectedMapPlace) return null;
    return tables.find((tbl) => tbl.id === selectedTableId) ?? tables[0] ?? null;
  }, [selectedMapPlace, tables, selectedTableId]);

  const isJoined = selectedTable ? joinedTableIds.includes(selectedTable.id) : false;
  const isWaitlisted = selectedTable ? waitlistTableIds.includes(selectedTable.id) : false;
  const isSelectedFavorite = selectedTable ? favoriteTableIds.includes(selectedTable.id) : false;
  const isSelectedSuggested = selectedTable ? isOsmSuggestedPlace(selectedTable) : false;
  const isSelectedOwnTable = Boolean(selectedTable?.isOwnTable) && !isSelectedSuggested;
  const baseGoing = selectedTable?.goingNum ?? 0;
  const displayGoing = isJoined ? baseGoing + 1 : baseGoing;
  const capacity = selectedTable?.capacity ?? Math.max(displayGoing, 1);
  const spotsLeft = Math.max(0, capacity - displayGoing);
  const isFull = selectedTable ? !isJoined && spotsLeft === 0 : false;
  const tierSummary = selectedTable ? formatPriceTierLabel(selectedTable.priceTier) : '';
  const kidsSummary = selectedTable ? formatKidsAllowedShort(selectedTable.kidsAllowed) : '';
  const contactSummary = selectedTable ? formatContactMethodShort(selectedTable.contactMethod) : '';
  const officialUrl = selectedTable ? sanitizeExternalUrl(selectedTable.contactDetail) : null;

  const isSelectedMapPlaceSaved = selectedMapPlace
    ? savedPlaces.some(
        (sp) => sp.source === selectedMapPlace.source && sp.placeId === selectedMapPlace.id,
      )
    : false;

  const selectedMapPlaceUrl = selectedMapPlace
    ? sanitizeExternalUrl(selectedMapPlace.googleMapsUri) ||
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${selectedMapPlace.coords.lat},${selectedMapPlace.coords.lng}`,
      )}`
    : '';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
      <div className="lg:col-span-8 flex flex-col gap-2">
        <div className="relative rounded-xl overflow-hidden border border-light-outline-variant bg-light-surface-container-low min-h-[420px] h-[440px]">
          <GoogleMap
            defaultCenter={NAIROBI_CENTER}
            defaultZoom={11}
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            gestureHandling="greedy"
            style={{ width: '100%', height: '100%' }}
            mapTypeControl={false}
            streetViewControl={false}
          >
            <CameraController
              tables={tables}
              mapPlaces={combinedPlaces}
              focusedPlace={focusedPlace}
              onUserMove={() => {
                if (onSearchArea) setShowSearchAreaBtn(true);
              }}
            />

            {onSearchArea && (
              <SearchAreaButton
                visible={showSearchAreaBtn}
                isSearching={isSearchingArea}
                onTrigger={(center, radiusKm) => {
                  setShowSearchAreaBtn(false);
                  onSearchArea(center, radiusKm);
                }}
              />
            )}

            {tables.slice(0, 80).map((table) => {
              const fallback = getNeighborhoodCoords(table.city);
              const position = {
                lat: table.coords?.lat ?? fallback.lat,
                lng: table.coords?.lng ?? fallback.lng,
              };
              const isSelected = !selectedMapPlace && selectedTable?.id === table.id;
              const isTableJoined = joinedTableIds.includes(table.id);
              const bgClass = isSelected
                ? 'bg-[#B84314] text-white border-[#FFFCF9]'
                : isTableJoined
                  ? 'bg-[#006763] text-white border-[#FFFCF9]'
                  : 'bg-[#221B19] text-white border-[#FFFCF9]';

              return (
                <AdvancedMarker
                  key={table.id}
                  position={position}
                  title={`${table.placeName} (${table.city})`}
                  onClick={() => {
                    setSelectedMapPlaceId(null);
                    setSelectedTableId(table.id);
                  }}
                >
                  <div
                    className={`flex items-center justify-center min-w-[34px] h-[30px] px-2.5 rounded-full font-label text-[11px] font-bold shadow-md border-2 whitespace-nowrap cursor-pointer ${bgClass}`}
                  >
                    {table.area && table.area !== table.city ? table.area.slice(0, 14) : table.city}
                  </div>
                </AdvancedMarker>
              );
            })}

            {combinedPlaces.map((place) => {
              const isSelected = selectedMapPlace?.id === place.id;
              return (
                <AdvancedMarker
                  key={`gplace-${place.id}`}
                  position={place.coords}
                  title={`${place.name} (${place.category})`}
                  onClick={() => {
                    setSelectedTableId(null);
                    setSelectedMapPlaceId(place.id);
                  }}
                >
                  <div
                    className={`flex items-center justify-center min-w-[30px] h-[28px] px-2.5 rounded-full font-label text-[11px] font-semibold shadow-sm border-2 border-dashed bg-[#FFFCF9] whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'border-[#B84314] text-[#B84314]'
                        : 'border-[#006763] text-[#221B19]'
                    }`}
                  >
                    {place.name.slice(0, 18)}
                  </div>
                </AdvancedMarker>
              );
            })}
          </GoogleMap>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-light-on-surface-variant">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-[#221B19]" aria-hidden="true" />
              <span>{t('places.legendTables')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-[#FFFCF9] border-2 border-dashed border-[#006763]" aria-hidden="true" />
              <span>{t('places.legendMapPlaces')}</span>
            </span>
          </div>
          <span>Powered by Google Maps</span>
        </div>
      </div>

      <aside
        aria-label="Selected place details"
        className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col justify-between gap-4"
      >
        {selectedMapPlace ? (
          <>
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-mono-sm text-light-tertiary">
                  {selectedMapPlace.area}, {selectedMapPlace.city}
                </span>
                <span className="font-label text-label-sm px-2.5 py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant border border-light-outline-variant">
                  {selectedMapPlace.attribution}
                </span>
              </div>

              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  {selectedMapPlace.name}
                </h2>
                <p className="font-title text-title-sm text-light-primary mt-0.5 flex flex-wrap items-center gap-2">
                  <span>{selectedMapPlace.category}</span>
                  {typeof selectedMapPlace.rating === 'number' && selectedMapPlace.rating > 0 && (
                    <span className="inline-flex items-center gap-0.5 font-mono text-mono-sm text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-full tabular-nums">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" aria-hidden="true" />
                      <span>{selectedMapPlace.rating.toFixed(1)}</span>
                    </span>
                  )}
                </p>
                {typeof selectedMapPlace.distanceKm === 'number' && (
                  <p className="font-mono text-mono-sm text-light-on-surface-variant mt-1">
                    {formatDistanceKm(selectedMapPlace.distanceKm, selectedMapPlace.city)}
                  </p>
                )}
              </div>

              <p className="font-body text-body-sm text-light-on-surface-variant flex items-start gap-1.5">
                <MapPin className="w-4 h-4 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
                <span>{selectedMapPlace.address}</span>
              </p>

              {selectedMapPlace.openingHours && (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {selectedMapPlace.openingHours}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2 pt-3 border-t border-light-outline-variant">
              {onHostAtPlace && (
                <button
                  type="button"
                  onClick={() => onHostAtPlace(selectedMapPlace)}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" aria-hidden="true" />
                  <span>{t('places.hostHere')}</span>
                </button>
              )}

              {onToggleSavePlace && (
                <button
                  type="button"
                  aria-pressed={isSelectedMapPlaceSaved}
                  onClick={() => onToggleSavePlace(selectedMapPlace)}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:border-light-primary font-label text-label-lg cursor-pointer"
                >
                  <Bookmark
                    className={`w-4 h-4 ${isSelectedMapPlaceSaved ? 'fill-current text-light-tertiary' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {isSelectedMapPlaceSaved ? t('places.savedPlace') : t('places.savePlace')}
                  </span>
                </button>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <a
                  href={selectedMapPlaceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-label text-label-sm text-light-on-surface-variant hover:text-light-primary"
                >
                  <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('places.directions')}</span>
                </a>
                <a
                  href={buildWhatsAppShareUrl({
                    title: selectedMapPlace.name,
                    text: `${selectedMapPlace.name} (${selectedMapPlace.area}, ${selectedMapPlace.city})`,
                    url: selectedMapPlaceUrl,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-label text-label-sm text-light-on-surface-variant hover:text-light-primary"
                >
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('places.shareWhatsApp')}</span>
                </a>
              </div>
            </div>
          </>
        ) : selectedTable ? (
          <>
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-mono-sm text-light-tertiary">
                  {selectedTable.area}, {selectedTable.city}
                </span>
                <span
                  className={`font-label text-label-sm px-2.5 py-0.5 rounded-full ${
                    isFull
                      ? 'bg-light-surface-container text-light-error border border-light-error/30'
                      : 'bg-light-surface-container-low text-light-tertiary'
                  }`}
                >
                  {isFull ? t('tables.full') : `${spotsLeft} ${spotsLeft === 1 ? 'spot' : 'spots'} left`}
                </span>
              </div>

              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  {selectedTable.placeName}
                </h2>
                <p className="font-title text-title-md text-light-primary mt-0.5">
                  {selectedTable.title}
                </p>
                <p className="font-mono text-mono-sm text-light-on-surface-variant mt-1">
                  {selectedTable.schedule} · {displayGoing}/{capacity} going · {formatKesFee(selectedTable.entryFeeKes, locale)}
                  {tierSummary ? ` · ${tierSummary}` : ''}
                </p>
              </div>

              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                {selectedTable.description}
              </p>

              <p className="font-body text-body-sm text-light-on-surface-variant flex items-start gap-1.5">
                <MapPin className="w-4 h-4 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
                <span>{selectedTable.address}</span>
              </p>

              {(kidsSummary || contactSummary) && (
                <div className="pt-2.5 border-t border-light-outline-variant/60 flex flex-col gap-1 font-body text-body-sm text-light-on-surface-variant">
                  {kidsSummary && (
                    <p>
                      <span className="text-light-on-surface font-medium">Meetups &amp; couples:</span> {kidsSummary}
                    </p>
                  )}
                  {contactSummary && (
                    <p className="flex flex-wrap items-center gap-1.5">
                      <span className="text-light-on-surface font-medium">Contact:</span>
                      <span>{contactSummary}</span>
                      {officialUrl && (
                        <a
                          href={officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-light-primary hover:underline underline-offset-2"
                        >
                          <span>{formatDomainLabel(officialUrl)}</span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 pt-3 border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => onSelectPlace(selectedTable)}
                className="w-full min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-lg cursor-pointer"
              >
                Open table details
              </button>

              {isSelectedSuggested ? (
                <button
                  type="button"
                  onClick={() =>
                    onToggleFavoriteTable
                      ? onToggleFavoriteTable(selectedTable.id)
                      : onToggleJoinTable(selectedTable.id)
                  }
                  aria-pressed={isSelectedFavorite}
                  className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border font-label text-label-lg cursor-pointer ${
                    isSelectedFavorite
                      ? 'bg-light-surface-container-low text-light-tertiary border-light-tertiary'
                      : 'bg-light-primary text-light-on-primary border-light-primary hover:bg-light-primary-container'
                  }`}
                >
                  <Heart
                    className={`w-4 h-4 ${isSelectedFavorite ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{isSelectedFavorite ? 'Place saved' : 'Save place'}</span>
                </button>
              ) : isSelectedOwnTable ? (
                <span className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border border-light-tertiary bg-light-surface-container-low text-light-tertiary font-label text-label-lg">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>You&apos;re hosting</span>
                </span>
              ) : isFull ? (
                <button
                  type="button"
                  onClick={() => onToggleWaitlistTable(selectedTable.id)}
                  className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border font-label text-label-lg cursor-pointer ${
                    isWaitlisted
                      ? 'bg-light-surface-container-low text-light-tertiary border-light-tertiary'
                      : 'bg-light-on-surface text-light-surface border-light-on-surface'
                  }`}
                >
                  <span>{isWaitlisted ? t('tables.onWaitlist') : t('tables.joinWaitlist')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onToggleJoinTable(selectedTable.id)}
                  className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border font-label text-label-lg cursor-pointer ${
                    isJoined
                      ? 'bg-light-surface-container-low text-light-tertiary border-light-tertiary'
                      : 'bg-light-primary text-light-on-primary border-light-primary hover:bg-light-primary-container'
                  }`}
                >
                  {isJoined ? (
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Armchair className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{isJoined ? t('tables.seatSaved') : t('tables.saveSeat')}</span>
                </button>
              )}
            </div>
          </>
        ) : (
          <p className="font-body text-body-md text-light-on-surface-variant">
            No places match your current filters.
          </p>
        )}
      </aside>
    </div>
  );
};
