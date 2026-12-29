import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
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
} from 'lucide-react';
import { usePreferences, useT } from '../contexts/AppPreferencesContext';
import { OpenTable } from '../data/neighbors';
import { formatDistanceKm, getNeighborhoodCoords, haversineKm } from '../lib/geo';
import { escapeHtml } from '../lib/html';
import { formatKesFee } from '../lib/i18n';
import {
  formatContactMethodShort,
  formatDomainLabel,
  formatKidsAllowedShort,
  formatPriceTierLabel,
  isOsmSuggestedPlace,
  sanitizeExternalUrl,
} from '../lib/placeInfo';
import { isGoogleMapsClientConfigured } from '../lib/placesSearch/googlePlacesProvider';
import type { PlaceResult } from '../lib/placesSearch/types';
import { buildWhatsAppShareUrl } from '../lib/share';
import type { Coordinates, SavedPlaceRecord } from '../types';
import { GoogleOpenTablesMap } from './GoogleOpenTablesMap';

interface OpenTablesMapProps {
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

const KENYA_CENTER: [number, number] = [-1.2864, 36.8172];

const LeafletOpenTablesMap: React.FC<OpenTablesMapProps> = ({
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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const programmaticMoveRef = useRef(false);
  const onSearchAreaRef = useRef(onSearchArea);
  onSearchAreaRef.current = onSearchArea;

  const [selectedTableId, setSelectedTableId] = useState<string | null>(tables[0]?.id ?? null);
  const [selectedMapPlaceId, setSelectedMapPlaceId] = useState<string | null>(null);
  const [showSearchAreaBtn, setShowSearchAreaBtn] = useState(false);

  useEffect(() => {
    if (focusedPlace) {
      setSelectedMapPlaceId(focusedPlace.id);
    }
  }, [focusedPlace]);

  const selectedMapPlace = useMemo(
    () =>
      selectedMapPlaceId
        ? mapPlaces.find((p) => p.id === selectedMapPlaceId) ??
          (focusedPlace?.id === selectedMapPlaceId ? focusedPlace : null)
        : null,
    [focusedPlace, mapPlaces, selectedMapPlaceId],
  );

  const selectedTable = useMemo(() => {
    if (selectedMapPlace) return null;
    return tables.find((tbl) => tbl.id === selectedTableId) ?? tables[0] ?? null;
  }, [selectedMapPlace, tables, selectedTableId]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: KENYA_CENTER,
      zoom: 6,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>',
      maxZoom: 18,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    const handleUserMove = () => {
      if (programmaticMoveRef.current) {
        programmaticMoveRef.current = false;
        return;
      }
      if (onSearchAreaRef.current) {
        setShowSearchAreaBtn(true);
      }
    };

    map.on('moveend', handleUserMove);
    map.on('zoomend', handleUserMove);

    return () => {
      map.off('moveend', handleUserMove);
      map.off('zoomend', handleUserMove);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();
    const bounds: L.LatLngTuple[] = [];

    tables.forEach((table) => {
      const fallback = getNeighborhoodCoords(table.city);
      const lat = table.coords?.lat ?? fallback.lat;
      const lng = table.coords?.lng ?? fallback.lng;
      const isSelected = !selectedMapPlace && selectedTable?.id === table.id;
      const isJoined = joinedTableIds.includes(table.id);

      bounds.push([lat, lng]);

      const icon = L.divIcon({
        className: 'thirdplace-map-pin',
        html: `<div style="display:flex;align-items:center;justify-content:center;min-width:34px;height:34px;padding:0 10px;border-radius:9999px;font-family:'Plus Jakarta Sans',sans-serif;font-size:12px;font-weight:700;box-shadow:0 4px 14px rgba(34,27,25,0.28);border:2px solid #FFFCF9;background:${
          isSelected ? '#B84314' : isJoined ? '#006763' : '#221B19'
        };color:#FFFFFF;white-space:nowrap;">${escapeHtml(table.city)}</div>`,
        iconSize: [86, 34],
        iconAnchor: [43, 17],
      });

      const marker = L.marker([lat, lng], { icon, title: `${table.placeName} (${table.city})` });
      marker.on('click', () => {
        setSelectedMapPlaceId(null);
        setSelectedTableId(table.id);
      });
      marker.addTo(layerGroup);
    });

    const combinedPlaces =
      focusedPlace && !mapPlaces.some((p) => p.id === focusedPlace.id)
        ? [focusedPlace, ...mapPlaces]
        : mapPlaces;

    combinedPlaces.forEach((place) => {
      const isSelected = selectedMapPlace?.id === place.id;
      bounds.push([place.coords.lat, place.coords.lng]);

      const icon = L.divIcon({
        className: 'thirdplace-osm-pin',
        html: `<div style="display:flex;align-items:center;justify-content:center;min-width:30px;height:30px;padding:0 9px;border-radius:9999px;font-family:'Plus Jakarta Sans',sans-serif;font-size:12px;font-weight:600;box-shadow:0 2px 10px rgba(34,27,25,0.16);border:2px dashed ${
          isSelected ? '#B84314' : '#006763'
        };background:#FFFCF9;color:${isSelected ? '#B84314' : '#221B19'};white-space:nowrap;">${escapeHtml(place.name.slice(0, 18))}</div>`,
        iconSize: [96, 30],
        iconAnchor: [48, 15],
      });

      const marker = L.marker([place.coords.lat, place.coords.lng], {
        icon,
        title: `${place.name} (${place.category})`,
      });
      marker.on('click', () => {
        setSelectedTableId(null);
        setSelectedMapPlaceId(place.id);
      });
      marker.addTo(layerGroup);
    });

    if (focusedPlace) {
      programmaticMoveRef.current = true;
      map.setView([focusedPlace.coords.lat, focusedPlace.coords.lng], 15);
    } else if (bounds.length === 1) {
      programmaticMoveRef.current = true;
      map.setView(bounds[0], 13);
    } else if (bounds.length > 1 && mapPlaces.length === 0) {
      programmaticMoveRef.current = true;
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
    }
  }, [tables, mapPlaces, focusedPlace, selectedTable?.id, selectedMapPlace?.id, joinedTableIds]);

  const handleSearchThisArea = () => {
    const map = mapRef.current;
    if (!map || !onSearchArea) return;
    const center = map.getCenter();
    const bounds = map.getBounds();
    const northEast = bounds.getNorthEast();
    const radiusKm = Math.min(
      50,
      Math.max(
        2,
        Math.round(
          haversineKm(
            { lat: center.lat, lng: center.lng },
            { lat: northEast.lat, lng: northEast.lng },
          ),
        ),
      ),
    );
    setShowSearchAreaBtn(false);
    onSearchArea({ lat: center.lat, lng: center.lng }, radiusKm);
  };

  const isSelectedSuggested = selectedTable ? isOsmSuggestedPlace(selectedTable) : false;
  const isSelectedOwnTable = Boolean(selectedTable?.isOwnTable && !isSelectedSuggested);
  const isSelectedFavorite = selectedTable ? favoriteTableIds.includes(selectedTable.id) : false;
  const isJoined = selectedTable ? joinedTableIds.includes(selectedTable.id) : false;
  const isWaitlisted = selectedTable ? waitlistTableIds.includes(selectedTable.id) : false;
  const displayGoing = selectedTable?.goingNum ?? 0;
  const capacity = selectedTable?.capacity ?? 10;
  const spotsLeft = Math.max(0, capacity - displayGoing);
  const isFull = !isSelectedSuggested && spotsLeft === 0 && !isJoined;
  const officialUrl = selectedTable ? sanitizeExternalUrl(selectedTable.contactDetail) : null;
  const kidsSummary = selectedTable ? formatKidsAllowedShort(selectedTable.kidsAllowed) : null;
  const tierSummary = selectedTable ? formatPriceTierLabel(selectedTable.priceTier) : null;
  const contactSummary = selectedTable
    ? formatContactMethodShort(selectedTable.contactMethod, selectedTable.contactDetail)
    : null;

  const isSelectedMapPlaceSaved = selectedMapPlace
    ? savedPlaces.some(
        (s) => s.placeId === selectedMapPlace.id && s.source === selectedMapPlace.source,
      )
    : false;
  const selectedPlaceWebsite = selectedMapPlace
    ? sanitizeExternalUrl(selectedMapPlace.website)
    : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      <div className="lg:col-span-8 relative rounded-xl overflow-hidden border border-light-outline-variant bg-light-surface-container-low min-h-[360px] md:min-h-[460px]">
        <div
          ref={containerRef}
          className="w-full h-[360px] md:h-[460px] z-0"
          aria-label="Interactive map of Kenya open tables"
        />

        {onSearchArea && showSearchAreaBtn && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[400]">
            <button
              type="button"
              disabled={isSearchingArea}
              onClick={handleSearchThisArea}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline shadow-md hover:bg-light-surface-container font-label text-label-md cursor-pointer disabled:opacity-60"
            >
              <Compass className="w-4 h-4 text-light-primary" aria-hidden="true" />
              <span>{isSearchingArea ? t('browse.locating') : t('places.searchAreaBtn')}</span>
            </button>
          </div>
        )}

        <div className="absolute bottom-7 sm:bottom-3 left-2.5 sm:left-3 max-w-[calc(100%-1.25rem)] z-[400] bg-light-surface-container-lowest/95 border border-light-outline-variant rounded-md px-2.5 sm:px-3 py-1.5 text-body-sm text-light-on-surface-variant flex flex-wrap items-center gap-x-3 gap-y-1 pointer-events-none">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#221B19] inline-block" aria-hidden="true" />
            <span>{t('places.legendTables')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-3 rounded-full bg-[#FFFCF9] border-2 border-dashed border-[#006763] inline-block"
              aria-hidden="true"
            />
            <span>{t('places.legendMapPlaces')}</span>
          </span>
          <span className="hidden sm:inline-flex items-center gap-1">
            <Navigation className="w-3 h-3 text-light-primary" aria-hidden="true" />
            <span>{t('places.attribution')}</span>
          </span>
        </div>
      </div>

      <aside className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col justify-between gap-4">
        {selectedMapPlace ? (
          <>
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-sm px-2.5 py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant border border-light-outline-variant">
                  {t('places.fromMapBadge')}
                </span>
                <span className="font-label text-label-sm text-light-primary">
                  {selectedMapPlace.category}
                </span>
              </div>

              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  {selectedMapPlace.name}
                </h2>
                <p className="font-mono text-mono-sm text-light-on-surface-variant mt-1">
                  {selectedMapPlace.area}, {selectedMapPlace.city}
                  {typeof selectedMapPlace.distanceKm === 'number'
                    ? ` · ${formatDistanceKm(selectedMapPlace.distanceKm, selectedMapPlace.city)}`
                    : ''}
                </p>
              </div>

              <p className="font-body text-body-sm text-light-on-surface-variant flex items-start gap-1.5">
                <MapPin className="w-4 h-4 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
                <span>{selectedMapPlace.address}</span>
              </p>

              {selectedPlaceWebsite && (
                <a
                  href={selectedPlaceWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-body text-body-sm text-light-primary hover:underline underline-offset-2 self-start"
                >
                  <span>{formatDomainLabel(selectedPlaceWebsite)}</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}

              <p className="font-body text-[12px] text-light-outline">
                {selectedMapPlace.attribution}
              </p>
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
                  onClick={() => onToggleSavePlace(selectedMapPlace)}
                  className={`w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border font-label text-label-md cursor-pointer ${
                    isSelectedMapPlaceSaved
                      ? 'bg-light-surface-container-low text-light-tertiary border-light-tertiary'
                      : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  <Bookmark
                    className={`w-4 h-4 ${isSelectedMapPlaceSaved ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {isSelectedMapPlaceSaved ? t('places.savedPlace') : t('places.savePlace')}
                  </span>
                </button>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    `${selectedMapPlace.coords.lat},${selectedMapPlace.coords.lng}`,
                  )}`}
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
                    url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${selectedMapPlace.coords.lat},${selectedMapPlace.coords.lng}`,
                    )}`,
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

export const OpenTablesMap: React.FC<OpenTablesMapProps> = (props) => {
  if (isGoogleMapsClientConfigured()) {
    return <GoogleOpenTablesMap {...props} />;
  }
  return <LeafletOpenTablesMap {...props} />;
};
