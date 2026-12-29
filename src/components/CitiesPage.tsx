import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, MapPin } from 'lucide-react';
import { useT } from '../contexts/AppPreferencesContext';
import { Neighbor, OpenTable } from '../data/neighbors';
import { CITY_GUIDES } from '../data/menuPages';
import { HeroShowcaseCarousel, type CarouselSlide } from './HeroShowcaseCarousel';
import { SafeImage } from './SafeImage';
import { aiIllustrationAlt } from '../lib/placeInfo';
import type { PlaceReportInput, PlaceResult } from '../lib/placesSearch/types';
import type { SavedPlaceRecord } from '../types';
import {
  getCountyForCity,
  getVenueSizeInfo,
  sortTablesByVenueSize,
  VENUE_SIZE_META,
  VenueSizeTier,
} from '../lib/venueHierarchy';
import { CityPlaceDiscovery } from './CityPlaceDiscovery';

interface CitiesPageProps {
  neighbors: Neighbor[];
  tables: OpenTable[];
  savedPlaces?: SavedPlaceRecord[];
  onSelectNeighbor?: (person: Neighbor) => void;
  onNavigateBrowse?: (neighborhood?: string) => void;
  onNavigateOpenTables?: () => void;
  onNavigatePost?: () => void;
  onHostAtPlace?: (place: PlaceResult) => void;
  onToggleSavePlace?: (place: PlaceResult) => Promise<boolean> | boolean | void;
  onReportPlace?: (input: PlaceReportInput) => Promise<boolean> | boolean | void;
}

const CITY_TABS = ['All', 'Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Eldoret', 'Thika', 'Nanyuki'] as const;

interface CityCardItem {
  key: string;
  to: string;
  county: string;
  city: string;
  title: string;
  tagline: string;
  imageUrl: string;
  imageAlt: string;
  neighborsCount: number;
  matchedTables: OpenTable[];
  footerSpots: string[];
  sizeCounts: Record<VenueSizeTier, number>;
}

function countBySize(items: OpenTable[]): Record<VenueSizeTier, number> {
  const counts: Record<VenueSizeTier, number> = { small: 0, medium: 0, large: 0 };
  for (const item of items) {
    counts[getVenueSizeInfo(item).size] += 1;
  }
  return counts;
}

export const CitiesPage: React.FC<CitiesPageProps> = ({
  neighbors,
  tables,
  savedPlaces = [],
  onSelectNeighbor,
  onNavigateBrowse,
  onNavigateOpenTables,
  onNavigatePost,
  onHostAtPlace,
  onToggleSavePlace,
  onReportPlace,
}) => {
  const navigate = useNavigate();
  const t = useT();
  const [selectedCity, setSelectedCity] = useState<(typeof CITY_TABS)[number]>('All');

  const allCityCards = useMemo<CityCardItem[]>(() => {
    const guideCards: CityCardItem[] = CITY_GUIDES.map((guide) => {
      const guideCityLower = guide.city.toLowerCase();
      const guideHoodLower = guide.neighborhood.toLowerCase();
      const hoodNeighborsCount = neighbors.filter((n) => {
        const nbLower = n.neighborhood.toLowerCase();
        return nbLower === guideHoodLower || nbLower.includes(guideCityLower);
      }).length;
      const hoodMatched = tables.filter((t) => {
        const tCityLower = t.city.toLowerCase();
        const tAreaLower = t.area.toLowerCase();
        return (
          tCityLower === guideCityLower &&
          (guideHoodLower.includes(tAreaLower) ||
            tAreaLower.includes(guideHoodLower) ||
            tCityLower !== 'nairobi')
        );
      });
      const cityTables = tables.filter((t) => t.city.toLowerCase() === guideCityLower);
      const matchedTables = sortTablesByVenueSize(hoodMatched.length > 0 ? hoodMatched : cityTables);
      const smallestFirstSpots =
        matchedTables.length > 0
          ? matchedTables.map((t) => t.placeName).slice(0, 2)
          : guide.signatureSpots.map((s) => s.name).slice(0, 2);

      return {
        key: guide.slug,
        to: `/cities/${guide.slug}`,
        county: getCountyForCity(guide.city),
        city: guide.city,
        title: guide.menuLabel,
        tagline: guide.tagline,
        imageUrl: guide.imageUrl,
        imageAlt: aiIllustrationAlt(`city guide scene for ${guide.menuLabel}`),
        neighborsCount: hoodNeighborsCount,
        matchedTables,
        footerSpots: smallestFirstSpots,
        sizeCounts: countBySize(matchedTables),
      };
    });

    const coveredCities = new Set(CITY_GUIDES.map((g) => g.city.toLowerCase()));
    const extraCities: Array<{ city: string; title: string; tagline: string }> = [
      {
        city: 'Thika',
        title: 'Thika · Kiambu',
        tagline: 'Ananas Mall coffee corners, Chania Falls terraces, and Fourteen Falls open-air walks',
      },
      {
        city: 'Nanyuki',
        title: 'Nanyuki · Laikipia',
        tagline: 'Highland coffee lounges, roadside hangouts, and Mount Kenya gateway meetups',
      },
    ];

    for (const extra of extraCities) {
      if (coveredCities.has(extra.city.toLowerCase())) continue;
      const cityTables = sortTablesByVenueSize(
        tables.filter((t) => t.city.toLowerCase() === extra.city.toLowerCase()),
      );
      if (cityTables.length === 0) continue;
      const cityNeighborsCount = neighbors.filter((n) =>
        n.neighborhood.toLowerCase().includes(extra.city.toLowerCase()),
      ).length;
      guideCards.push({
        key: `city-${extra.city.toLowerCase()}`,
        to: `/tables?city=${encodeURIComponent(extra.city)}`,
        county: getCountyForCity(extra.city, cityTables[0]?.county),
        city: extra.city,
        title: extra.title,
        tagline: extra.tagline,
        imageUrl: cityTables[0]?.imageUrl ?? '',
        imageAlt: `Meetup scene for ${extra.title}`,
        neighborsCount: cityNeighborsCount,
        matchedTables: cityTables,
        footerSpots: cityTables.map((t) => t.placeName).slice(0, 2),
        sizeCounts: countBySize(cityTables),
      });
    }

    return guideCards;
  }, [neighbors, tables]);

  const filteredCards = useMemo(() => {
    if (selectedCity === 'All') return allCityCards;
    return allCityCards.filter((card) => card.city === selectedCity);
  }, [allCityCards, selectedCity]);

  const countyGroups = useMemo(() => {
    const map = new Map<string, CityCardItem[]>();
    for (const card of filteredCards) {
      const list = map.get(card.county) ?? [];
      list.push(card);
      map.set(card.county, list);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([county, cards]) => {
        const countyTables = tables.filter((t) => getCountyForCity(t.city, t.county) === county);
        return {
          county,
          cards,
          venueCount: countyTables.length,
          sizeCounts: countBySize(countyTables),
        };
      });
  }, [filteredCards, tables]);

  const moreTowns = useMemo(() => {
    const shownCityLower = new Set(allCityCards.map((c) => c.city.toLowerCase()));
    const counts = new Map<string, number>();
    for (const tbl of tables) {
      if (!shownCityLower.has(tbl.city.toLowerCase()) && tbl.city !== 'Kenya') {
        counts.set(tbl.city, (counts.get(tbl.city) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 6);
  }, [allCityCards, tables]);

  const heroCitySlides = useMemo<CarouselSlide[]>(() => {
    const source = filteredCards.length > 0 ? filteredCards : allCityCards;
    let ordered = source;
    if (selectedCity === 'All') {
      const seenCities = new Set<string>();
      const primary: CityCardItem[] = [];
      const rest: CityCardItem[] = [];
      for (const card of source) {
        const cityKey = card.city.toLowerCase();
        if (!seenCities.has(cityKey)) {
          seenCities.add(cityKey);
          primary.push(card);
        } else {
          rest.push(card);
        }
      }
      ordered = [...primary, ...rest];
    }

    return ordered.slice(0, 9).map((card) => {
      const areaName = card.title.includes('·')
        ? card.title.split('·')[1].trim()
        : card.city;
      const neighborLabel = card.neighborsCount === 1 ? 'neighbor' : 'neighbors';
      const placeLabel = card.matchedTables.length === 1 ? 'place' : 'places';
      const counts = `${card.county} · ${card.neighborsCount} ${neighborLabel} · ${card.matchedTables.length} ${placeLabel}`;
      return {
        id: `city-slide-${card.key}`,
        headline: card.title,
        quote: card.tagline,
        author: card.title,
        neighborhood: card.city,
        meta: counts,
        spotLabel: card.footerSpots.slice(0, 2).join(' · ') || card.city,
        imageUrl: card.imageUrl,
        imageAlt: card.imageAlt,
        initials: card.city.slice(0, 2).toUpperCase(),
        ctaLabel: `Explore ${areaName}`,
        onAction: () => navigate(card.to),
      };
    });
  }, [allCityCards, filteredCards, navigate, selectedCity]);

  const heroKicker = useMemo(() => {
    const uniqueCities: string[] = [];
    for (const card of allCityCards) {
      if (!uniqueCities.includes(card.city)) {
        uniqueCities.push(card.city);
      }
      if (uniqueCities.length === 5) break;
    }
    return uniqueCities.join(' · ') || 'Nairobi · Mombasa · Kisumu';
  }, [allCityCards]);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full flex flex-col focus:outline-none"
    >
      <HeroShowcaseCarousel
        neighbors={neighbors}
        openTables={tables}
        slides={heroCitySlides}
        kicker={heroKicker}
        titleLine1={t('cities.heroTitleLine1')}
        titleLine2={t('cities.heroTitleLine2')}
        primaryCtaLabel={t('cities.exploreAll')}
        onPrimaryCta={() => {
          document.getElementById('city-directory')?.scrollIntoView({ behavior: 'smooth' });
        }}
        sectionLabel="Featured Kenyan cities and neighborhoods"
        slideAriaLabel="Choose featured city or neighborhood"
        onSelectNeighbor={onSelectNeighbor ?? ((person) => navigate(`/people/${person.id}`))}
        onNavigateBrowse={
          onNavigateBrowse ??
          ((neighborhood) =>
            navigate(
              neighborhood ? `/browse?neighborhood=${encodeURIComponent(neighborhood)}` : '/browse',
            ))
        }
        onNavigateOpenTables={onNavigateOpenTables ?? (() => navigate('/tables'))}
        onNavigatePost={onNavigatePost ?? (() => navigate('/post'))}
      />

      <div
        id="city-directory"
        className="w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-4 pb-12 md:pt-6 md:pb-16 flex flex-col gap-10"
      >
      <section className="rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-6 md:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="flex flex-col gap-2 max-w-2xl">
          <p className="font-mono text-mono-sm text-light-tertiary">
            Nairobi · Mombasa · Kisumu · Nakuru · Eldoret · Thika · Nanyuki
          </p>
          <h2 className="font-headline text-headline-lg-mobile md:text-[42px] md:leading-[48px] text-light-on-surface text-balance">
            {t('cities.sectionTitle')}
          </h2>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
            {t('cities.sectionSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by city">
          {CITY_TABS.map((city) => (
            <button
              key={city}
              type="button"
              data-no-glass="true"
              onClick={() => setSelectedCity(city)}
              className={`min-h-[40px] px-4 py-1.5 rounded-full font-label text-label-md border transition-colors cursor-pointer ${
                selectedCity === city
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:border-light-primary'
              }`}
            >
              {city === 'All' ? t('cities.allTab') : city}
            </button>
          ))}
        </div>
      </section>

      {onHostAtPlace && onToggleSavePlace && (
        <CityPlaceDiscovery
          defaultArea={selectedCity === 'All' ? 'Eastleigh, Nairobi' : selectedCity}
          cityLabel={selectedCity === 'All' ? 'Nairobi' : selectedCity}
          heading="Discover more local places across Kenya"
          existingTables={tables}
          savedPlaces={savedPlaces}
          onHostAtPlace={onHostAtPlace}
          onToggleSavePlace={onToggleSavePlace}
          onReportPlace={onReportPlace}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 -mt-4">
        <p className="font-mono text-[12px] text-light-on-surface-variant">
          County to City/Town to Neighborhood · Sorted smallest to largest inside each area
        </p>
        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-light-on-surface-variant">
          {(['small', 'medium', 'large'] as const).map((tier) => (
            <span key={tier} className="inline-flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${VENUE_SIZE_META[tier].dotClass}`}
                aria-hidden="true"
              />
              <span>
                {VENUE_SIZE_META[tier].label} ({VENUE_SIZE_META[tier].defaultRange})
              </span>
            </span>
          ))}
        </div>
      </div>

      {countyGroups.map((group) => (
        <section key={group.county} className="flex flex-col gap-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-light-outline-variant">
            <h2 className="font-headline text-[24px] leading-[30px] text-light-on-surface">
              {group.county}
            </h2>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[12px] text-light-on-surface-variant tabular-nums">
              <span>
                {group.venueCount} {group.venueCount === 1 ? 'venue' : 'venues'}
              </span>
              <span className="inline-flex items-center gap-2">
                {(['small', 'medium', 'large'] as const).map((tier) =>
                  group.sizeCounts[tier] > 0 ? (
                    <span
                      key={tier}
                      className="inline-flex items-center gap-1"
                      title={`${VENUE_SIZE_META[tier].label}: ${group.sizeCounts[tier]}`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${VENUE_SIZE_META[tier].dotClass}`}
                        aria-hidden="true"
                      />
                      <span>{group.sizeCounts[tier]}</span>
                    </span>
                  ) : null,
                )}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            {group.cards.map((card) => (
              <Link
                key={card.key}
                to={card.to}
                className="group bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary rounded-xl overflow-hidden flex flex-col justify-between transition-colors"
              >
                <div>
                  <div className="aspect-[16/10] w-full bg-light-surface-container-low overflow-hidden">
                    <SafeImage
                      src={card.imageUrl}
                      alt={card.imageAlt}
                      width={800}
                      height={500}
                      fallbackLabel={card.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="p-5 flex flex-col gap-2">
                    <p className="font-mono text-mono-sm text-light-tertiary tabular-nums">
                      {card.city} · {card.neighborsCount}{' '}
                      {card.neighborsCount === 1 ? 'neighbor' : 'neighbors'} ·{' '}
                      {card.matchedTables.length}{' '}
                      {card.matchedTables.length === 1 ? 'place' : 'places'}
                    </p>
                    <h3 className="font-title text-title-lg text-light-on-surface group-hover:text-light-primary transition-colors">
                      {card.title}
                    </h3>
                    <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                      {card.tagline}
                    </p>
                    {card.matchedTables.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-1 font-mono text-[11px] text-light-on-surface-variant tabular-nums">
                        {(['small', 'medium', 'large'] as const).map((tier) =>
                          card.sizeCounts[tier] > 0 ? (
                            <span
                              key={tier}
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${VENUE_SIZE_META[tier].badgeClass}`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${VENUE_SIZE_META[tier].dotClass}`}
                                aria-hidden="true"
                              />
                              <span>
                                {card.sizeCounts[tier]} {VENUE_SIZE_META[tier].label}
                              </span>
                            </span>
                          ) : null,
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-5 pb-5 pt-3 border-t border-light-outline-variant flex items-center justify-between gap-2">
                  <span className="font-body text-body-sm text-light-on-surface-variant truncate">
                    {card.footerSpots.join(' · ')}
                  </span>
                  <span className="font-label text-label-md text-light-primary inline-flex items-center gap-1 shrink-0">
                    <span>Explore</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}

      {moreTowns.length > 0 && (
        <section className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col gap-1.5">
            <p className="font-mono text-mono-sm text-light-tertiary inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-light-primary" aria-hidden="true" />
              <span>More Kenyan towns on Open Tables</span>
            </p>
            <h2 className="font-title text-title-lg text-light-on-surface">
              Browse additional counties
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Jump directly into tables grouped by county and sorted from smallest to largest venue.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {moreTowns.map(([city, count]) => (
              <Link
                key={city}
                to={`/tables?city=${encodeURIComponent(city)}`}
                className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary font-label text-label-md text-light-on-surface"
              >
                {city} ({count})
              </Link>
            ))}
          </div>
        </section>
      )}
      </div>
    </main>
  );
};
