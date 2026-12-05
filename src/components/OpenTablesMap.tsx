import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Armchair, CheckCircle2, ExternalLink, MapPin, Navigation } from 'lucide-react';
import { usePreferences, useT } from '../contexts/AppPreferencesContext';
import { OpenTable } from '../data/neighbors';
import { getNeighborhoodCoords } from '../lib/geo';
import { formatKesFee } from '../lib/i18n';
import {
  formatContactMethodShort,
  formatDomainLabel,
  formatKidsAllowedShort,
  formatPriceTierLabel,
  sanitizeExternalUrl,
} from '../lib/placeInfo';

interface OpenTablesMapProps {
  tables: OpenTable[];
  joinedTableIds: string[];
  waitlistTableIds: string[];
  onSelectPlace: (place: OpenTable) => void;
  onToggleJoinTable: (tableId: string) => void;
  onToggleWaitlistTable: (tableId: string) => void;
}

const KENYA_CENTER: [number, number] = [-1.2864, 36.8172];

export const OpenTablesMap: React.FC<OpenTablesMapProps> = ({
  tables,
  joinedTableIds,
  waitlistTableIds,
  onSelectPlace,
  onToggleJoinTable,
  onToggleWaitlistTable,
}) => {
  const { locale } = usePreferences();
  const t = useT();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(tables[0]?.id ?? null);

  const selectedTable = useMemo(
    () => tables.find((t) => t.id === selectedTableId) ?? tables[0] ?? null,
    [tables, selectedTableId],
  );

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: KENYA_CENTER,
      zoom: 6,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    return () => {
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
      const isSelected = selectedTable?.id === table.id;
      const isJoined = joinedTableIds.includes(table.id);

      bounds.push([lat, lng]);

      const icon = L.divIcon({
        className: 'thirdplace-map-pin',
        html: `<div style="display:flex;align-items:center;justify-content:center;min-width:34px;height:34px;padding:0 10px;border-radius:9999px;font-family:'Plus Jakarta Sans',sans-serif;font-size:12px;font-weight:700;box-shadow:0 4px 14px rgba(34,27,25,0.28);border:2px solid #FFFCF9;background:${
          isSelected ? '#B84314' : isJoined ? '#006763' : '#221B19'
        };color:#FFFFFF;white-space:nowrap;">${table.city}</div>`,
        iconSize: [86, 34],
        iconAnchor: [43, 17],
      });

      const marker = L.marker([lat, lng], { icon, title: `${table.placeName} (${table.city})` });
      marker.on('click', () => {
        setSelectedTableId(table.id);
      });
      marker.addTo(layerGroup);
    });

    if (bounds.length === 1) {
      map.setView(bounds[0], 13);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
    }
  }, [tables, selectedTable?.id, joinedTableIds]);

  const isJoined = selectedTable ? joinedTableIds.includes(selectedTable.id) : false;
  const isWaitlisted = selectedTable ? waitlistTableIds.includes(selectedTable.id) : false;
  const displayGoing = selectedTable ? selectedTable.goingNum + (isJoined ? 1 : 0) : 0;
  const capacity = selectedTable?.capacity ?? 10;
  const spotsLeft = Math.max(0, capacity - displayGoing);
  const isFull = spotsLeft === 0 && !isJoined;
  const officialUrl = selectedTable ? sanitizeExternalUrl(selectedTable.contactDetail) : null;
  const kidsSummary = selectedTable ? formatKidsAllowedShort(selectedTable.kidsAllowed) : null;
  const tierSummary = selectedTable ? formatPriceTierLabel(selectedTable.priceTier) : null;
  const contactSummary = selectedTable
    ? formatContactMethodShort(selectedTable.contactMethod, selectedTable.contactDetail)
    : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      <div className="lg:col-span-8 relative rounded-xl overflow-hidden border border-light-outline-variant bg-light-surface-container-low min-h-[360px] md:min-h-[460px]">
        <div
          ref={containerRef}
          className="w-full h-[360px] md:h-[460px] z-0"
          aria-label="Interactive map of Kenya open tables"
        />
        <div className="absolute bottom-3 left-3 z-[400] bg-light-surface-container-lowest/95 border border-light-outline-variant rounded-md px-3 py-1.5 text-body-sm text-light-on-surface-variant flex items-center gap-1.5 pointer-events-none">
          <Navigation className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
          <span>Click any city pin to inspect the table</span>
        </div>
      </div>

      <aside className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col justify-between gap-4">
        {selectedTable ? (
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
                <h3 className="font-headline text-headline-md text-light-on-surface">
                  {selectedTable.placeName}
                </h3>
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
                      <span className="text-light-on-surface font-medium">Family:</span> {kidsSummary}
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

              {isFull ? (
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
