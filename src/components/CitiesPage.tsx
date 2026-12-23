import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin } from 'lucide-react';
import { Neighbor, OpenTable } from '../data/neighbors';
import { CITY_GUIDES } from '../data/menuPages';
import { SafeImage } from './SafeImage';
import { aiIllustrationAlt } from '../lib/placeInfo';

interface CitiesPageProps {
  neighbors: Neighbor[];
  tables: OpenTable[];
}

const CITY_TABS = ['All', 'Nairobi', 'Mombasa', 'Kisumu'] as const;

export const CitiesPage: React.FC<CitiesPageProps> = ({ neighbors, tables }) => {
  const [selectedCity, setSelectedCity] = useState<(typeof CITY_TABS)[number]>('All');

  const filteredGuides = useMemo(() => {
    if (selectedCity === 'All') return CITY_GUIDES;
    return CITY_GUIDES.filter((g) => g.city === selectedCity);
  }, [selectedCity]);

  const nakuruTables = useMemo(() => tables.filter((t) => t.city === 'Nakuru'), [tables]);
  const eldoretTables = useMemo(() => tables.filter((t) => t.city === 'Eldoret'), [tables]);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-12 md:pt-10 md:pb-16 flex flex-col gap-10 focus:outline-none"
    >
      <section className="rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-6 md:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="flex flex-col gap-2 max-w-2xl">
          <p className="font-mono text-mono-sm text-light-tertiary">
            Nairobi · Mombasa · Kisumu · Nakuru · Eldoret
          </p>
          <h1 className="font-headline text-headline-lg-mobile md:text-[42px] md:leading-[48px] text-light-on-surface text-balance">
            Kenyan Cities &amp; Neighborhoods
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
            Explore local third places, neighborhood coffee spots, and neighbors free to meet in each estate and coastal town.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by city">
          {CITY_TABS.map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => setSelectedCity(city)}
              className={`min-h-[40px] px-4 py-1.5 rounded-full font-label text-label-md border transition-colors cursor-pointer ${
                selectedCity === city
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:border-light-primary'
              }`}
            >
              {city}
            </button>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
        {filteredGuides.map((guide) => {
          const guideCityLower = guide.city.toLowerCase();
          const guideHoodLower = guide.neighborhood.toLowerCase();
          const hoodNeighborsCount = neighbors.filter((n) => {
            const nbLower = n.neighborhood.toLowerCase();
            return nbLower === guideHoodLower || nbLower.includes(guideCityLower);
          }).length;
          const hoodTablesCount = tables.filter((t) => {
            const tCityLower = t.city.toLowerCase();
            const tAreaLower = t.area.toLowerCase();
            return (
              tCityLower === guideCityLower &&
              (guideHoodLower.includes(tAreaLower) || tAreaLower.includes(guideHoodLower) || tCityLower !== 'nairobi')
            );
          }).length;
          const cityTablesTotal = tables.filter((t) => t.city.toLowerCase() === guideCityLower).length;
          const shownTablesCount = hoodTablesCount > 0 ? hoodTablesCount : cityTablesTotal;

          return (
            <Link
              key={guide.slug}
              to={`/cities/${guide.slug}`}
              className="group bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary rounded-xl overflow-hidden flex flex-col justify-between transition-colors"
            >
              <div>
                <div className="aspect-[16/10] w-full bg-light-surface-container-low overflow-hidden">
                  <SafeImage
                    src={guide.imageUrl}
                    alt={aiIllustrationAlt(`city guide scene for ${guide.menuLabel}`)}
                    width={800}
                    height={500}
                    fallbackLabel={guide.menuLabel}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-5 flex flex-col gap-2">
                  <p className="font-mono text-mono-sm text-light-tertiary tabular-nums">
                    {guide.city} · {hoodNeighborsCount} {hoodNeighborsCount === 1 ? 'neighbor' : 'neighbors'} ·{' '}
                    {shownTablesCount} {shownTablesCount === 1 ? 'place' : 'places'}
                  </p>
                  <h2 className="font-title text-title-lg text-light-on-surface group-hover:text-light-primary transition-colors">
                    {guide.menuLabel}
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                    {guide.tagline}
                  </p>
                </div>
              </div>

              <div className="px-5 pb-5 pt-3 border-t border-light-outline-variant flex items-center justify-between gap-2">
                <span className="font-body text-body-sm text-light-on-surface-variant truncate">
                  {guide.signatureSpots.map((s) => s.name).slice(0, 2).join(' · ')}
                </span>
                <span className="font-label text-label-md text-light-primary inline-flex items-center gap-1 shrink-0">
                  <span>Explore</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
            </Link>
          );
        })}
      </section>

      <section className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-col gap-1.5">
          <p className="font-mono text-mono-sm text-light-tertiary inline-flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-light-primary" aria-hidden="true" />
            <span>Also hosting open tables in Rift Valley</span>
          </p>
          <h2 className="font-title text-title-lg text-light-on-surface">
            Nakuru ({nakuruTables.length}) &amp; Eldoret ({eldoretTables.length})
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Discover Rift Valley Roasters in Milimani, Nakuru and Saturday morning walks in Elgon View, Eldoret.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/tables?city=Nakuru"
            className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary font-label text-label-md text-light-on-surface"
          >
            Nakuru tables
          </Link>
          <Link
            to="/tables?city=Eldoret"
            className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary font-label text-label-md text-light-on-surface"
          >
            Eldoret tables
          </Link>
        </div>
      </section>
    </main>
  );
};
