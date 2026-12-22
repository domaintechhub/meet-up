import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Compass, FileCode2, MapPin, Search, ShieldCheck, Users } from 'lucide-react';
import { ACTIVITY_GUIDES, CITY_GUIDES } from '../data/menuPages';

interface SitemapEntry {
  to: string;
  label: string;
  description: string;
}

const EXPLORE_LINKS: SitemapEntry[] = [
  { to: '/', label: 'Home', description: 'Overview of open tables, neighbors free nearby, and local guides.' },
  { to: '/browse', label: 'Browse people', description: 'Filter Kenyan neighbors by area, activity, and availability.' },
  { to: '/free-today', label: 'Free today', description: 'Neighbors and open tables available to meet today.' },
  { to: '/tables', label: 'Open tables & places', description: 'Cafes, forest trails, and neighborhood spots open for drop-in meetups.' },
  { to: '/cities', label: 'All cities & neighborhoods', description: 'Directory of 30 Kenyan neighborhood chapters.' },
  { to: '/sitemap', label: 'HTML sitemap', description: 'Index of public pages on ThirdPlace Kenya.' },
];

const TRUST_LINKS: SitemapEntry[] = [
  { to: '/about', label: 'About ThirdPlace', description: 'How our Kenyan neighborhood meetup directory works.' },
  { to: '/safety', label: 'Safety guide', description: 'Public venue standards, boundaries, reporting, and blocking.' },
  { to: '/privacy', label: 'Privacy policy', description: 'How location, contact, and profile information is handled.' },
  { to: '/terms', label: 'Terms & conditions', description: 'Community guidelines and platform usage terms.' },
  { to: '/contact', label: 'Contact & support', description: 'Reach our support team, report issues, or request updates.' },
];

const ACCOUNT_NOINDEX_LINKS: SitemapEntry[] = [
  { to: '/post', label: 'Post your details', description: 'Share when and where you are free (account page, not indexed).' },
  { to: '/me', label: 'My activity', description: 'Saved places, joined tables, and meetup requests (account page, not indexed).' },
  { to: '/settings', label: 'Settings', description: 'Manage alerts, quiet hours, and followed areas (account page, not indexed).' },
  { to: '/login', label: 'Sign in', description: 'Access your ThirdPlace Kenya account (not indexed).' },
  { to: '/signup', label: 'Create account', description: 'Join ThirdPlace Kenya (not indexed).' },
];

export const SitemapPage: React.FC = () => {
  const [query, setQuery] = useState('');
  const normalized = query.trim().toLowerCase();

  const matches = (text: string) => !normalized || text.toLowerCase().includes(normalized);

  const filteredExplore = useMemo(
    () => EXPLORE_LINKS.filter((item) => matches(`${item.label} ${item.description} ${item.to}`)),
    [normalized],
  );

  const filteredActivities = useMemo(
    () =>
      ACTIVITY_GUIDES.filter((item) =>
        matches(`${item.label} ${item.title} ${item.subtitle} /activities/${item.slug}`),
      ),
    [normalized],
  );

  const filteredCities = useMemo(
    () =>
      CITY_GUIDES.filter((item) =>
        matches(`${item.menuLabel} ${item.city} ${item.neighborhood} ${item.tagline} /cities/${item.slug}`),
      ),
    [normalized],
  );

  const filteredTrust = useMemo(
    () =>
      TRUST_LINKS.filter((item) =>
        matches(`${item.label} ${item.description} ${item.to}`),
      ),
    [normalized],
  );

  const filteredAccount = useMemo(
    () =>
      ACCOUNT_NOINDEX_LINKS.filter((item) =>
        matches(`${item.label} ${item.description} ${item.to}`),
      ),
    [normalized],
  );

  const totalVisible =
    filteredExplore.length +
    filteredActivities.length +
    filteredCities.length +
    filteredTrust.length +
    filteredAccount.length;

  const totalIndexable =
    EXPLORE_LINKS.length +
    ACTIVITY_GUIDES.length +
    CITY_GUIDES.length +
    TRUST_LINKS.length;

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-12 md:pt-10 md:pb-16 flex flex-col gap-8 focus:outline-none"
    >
      <header className="flex flex-col gap-5 border-b border-light-outline-variant pb-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-mono-sm text-light-tertiary tabular-nums">
            Site index · {totalIndexable} indexable pages ({ACCOUNT_NOINDEX_LINKS.length} account pages noindex)
          </p>
          <a
            href="/sitemap.xml"
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-full border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary font-label text-label-md text-light-on-surface transition-colors"
          >
            <FileCode2 className="w-4 h-4 text-light-primary" aria-hidden="true" />
            <span>XML Sitemap</span>
            <ArrowUpRight className="w-4 h-4 text-light-on-surface-variant" aria-hidden="true" />
          </a>
        </div>

        <div className="flex flex-col gap-2 max-w-2xl">
          <h1 className="font-headline text-headline-lg-mobile md:text-[42px] md:leading-[48px] text-light-on-surface text-balance">
            ThirdPlace Kenya Sitemap
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
            Browse every meetup directory page, activity guide, Kenyan neighborhood chapter, and trust policy in one place.
          </p>
        </div>

        <div className="relative max-w-md">
          <Search
            className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Filter sitemap links"
            placeholder="Filter pages, activities, or cities..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
          />
        </div>
      </header>

      {totalVisible === 0 ? (
        <section className="rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-8 text-center flex flex-col items-center gap-3">
          <Compass className="w-8 h-8 text-light-outline" aria-hidden="true" />
          <h2 className="font-title text-title-lg text-light-on-surface">
            No matching pages
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            No routes matched "{query}". Try a Kenyan city name, activity, or policy page.
          </p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="min-h-[44px] px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low font-label text-label-md text-light-on-surface hover:border-light-primary cursor-pointer"
          >
            Show all pages
          </button>
        </section>
      ) : (
        <div className="flex flex-col gap-10">
          {(filteredExplore.length > 0 || filteredTrust.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {filteredExplore.length > 0 && (
                <section aria-labelledby="sitemap-explore" className="flex flex-col gap-4">
                  <div className="flex items-center justify-between border-b border-light-outline-variant pb-2">
                    <h2
                      id="sitemap-explore"
                      className="font-title text-title-lg text-light-on-surface inline-flex items-center gap-2"
                    >
                      <Users className="w-5 h-5 text-light-primary" aria-hidden="true" />
                      <span>Explore &amp; Meetups</span>
                    </h2>
                    <span className="font-mono text-mono-sm text-light-tertiary tabular-nums">
                      {filteredExplore.length}
                    </span>
                  </div>
                  <ul className="divide-y divide-light-outline-variant rounded-xl border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden">
                    {filteredExplore.map((item) => (
                      <li key={item.to}>
                        <Link
                          to={item.to}
                          className="flex flex-col gap-0.5 px-4 py-3 hover:bg-light-surface-container-low transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-title text-title-sm text-light-primary">
                              {item.label}
                            </span>
                            <span className="font-mono text-[12px] text-light-tertiary">{item.to}</span>
                          </div>
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            {item.description}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {filteredTrust.length > 0 && (
                <section aria-labelledby="sitemap-trust" className="flex flex-col gap-4">
                  <div className="flex items-center justify-between border-b border-light-outline-variant pb-2">
                    <h2
                      id="sitemap-trust"
                      className="font-title text-title-lg text-light-on-surface inline-flex items-center gap-2"
                    >
                      <ShieldCheck className="w-5 h-5 text-light-primary" aria-hidden="true" />
                      <span>About, Safety &amp; Account</span>
                    </h2>
                    <span className="font-mono text-mono-sm text-light-tertiary tabular-nums">
                      {filteredTrust.length}
                    </span>
                  </div>
                  <ul className="divide-y divide-light-outline-variant rounded-xl border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden">
                    {filteredTrust.map((item) => (
                      <li key={item.to}>
                        <Link
                          to={item.to}
                          className="flex flex-col gap-0.5 px-4 py-3 hover:bg-light-surface-container-low transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-title text-title-sm text-light-primary">
                              {item.label}
                            </span>
                            <span className="font-mono text-[12px] text-light-tertiary">{item.to}</span>
                          </div>
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            {item.description}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}

          {filteredActivities.length > 0 && (
            <section aria-labelledby="sitemap-activities" className="flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-2">
                <h2
                  id="sitemap-activities"
                  className="font-title text-title-lg text-light-on-surface inline-flex items-center gap-2"
                >
                  <Compass className="w-5 h-5 text-light-primary" aria-hidden="true" />
                  <span>Activity Guides</span>
                </h2>
                <span className="font-mono text-mono-sm text-light-tertiary tabular-nums">
                  {filteredActivities.length}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
                {filteredActivities.map((guide) => (
                  <Link
                    key={guide.slug}
                    to={`/activities/${guide.slug}`}
                    className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary p-4 flex flex-col gap-1.5 transition-colors"
                  >
                    <span className="font-title text-title-sm text-light-primary">{guide.title}</span>
                    <span className="font-body text-body-sm text-light-on-surface-variant line-clamp-2">
                      {guide.subtitle}
                    </span>
                    <span className="mt-auto pt-1 font-mono text-[12px] text-light-tertiary">
                      /activities/{guide.slug}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {filteredCities.length > 0 && (
            <section aria-labelledby="sitemap-cities" className="flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-2">
                <h2
                  id="sitemap-cities"
                  className="font-title text-title-lg text-light-on-surface inline-flex items-center gap-2"
                >
                  <MapPin className="w-5 h-5 text-light-primary" aria-hidden="true" />
                  <span>Kenyan Cities &amp; Neighborhood Chapters</span>
                </h2>
                <span className="font-mono text-mono-sm text-light-tertiary tabular-nums">
                  {filteredCities.length}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
                {filteredCities.map((city) => (
                  <Link
                    key={city.slug}
                    to={`/cities/${city.slug}`}
                    className="min-h-[44px] rounded-xl border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary px-4 py-3 flex flex-col gap-0.5 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-title text-title-sm text-light-primary">
                        {city.menuLabel}
                      </span>
                      <span className="font-mono text-[12px] text-light-tertiary shrink-0">
                        /cities/{city.slug}
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-light-on-surface-variant line-clamp-1">
                      {city.tagline}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {filteredAccount.length > 0 && (
            <section aria-labelledby="sitemap-account" className="flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-2">
                <h2
                  id="sitemap-account"
                  className="font-title text-title-lg text-light-on-surface"
                >
                  Account &amp; app pages (noindex — excluded from XML sitemap)
                </h2>
                <span className="font-mono text-mono-sm text-light-tertiary tabular-nums">
                  {filteredAccount.length}
                </span>
              </div>
              <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredAccount.map((item) => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="rounded-xl border border-dashed border-light-outline-variant bg-light-surface-container-low hover:border-light-primary p-4 flex flex-col gap-1 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-title text-title-sm text-light-on-surface">
                          {item.label}
                        </span>
                        <span className="font-mono text-[12px] text-light-tertiary">{item.to}</span>
                      </div>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {item.description}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </main>
  );
};
