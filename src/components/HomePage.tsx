import React from 'react';
import { KENYA_NEIGHBORHOODS, Neighbor, OPEN_TABLES } from '../data/neighbors';

interface HomePageProps {
  neighbors: Neighbor[];
  onNavigateBrowse: (neighborhood?: string) => void;
  onNavigateOpenTables: () => void;
  onNavigatePost: () => void;
  onSelectNeighbor: (person: Neighbor) => void;
}

const HIGHLIGHTS = [
  { value: '6', label: 'Kenyan neighborhoods', detail: 'Nairobi, Mombasa & Kisumu' },
  { value: 'Public', label: 'Meeting spots only', detail: 'Cafes, parks & forest trails' },
  { value: '1-on-1', label: 'Or open tables', detail: 'Small groups of 2 to 8' },
  { value: 'Private', label: 'Contact details', detail: 'Shared only when accepted' },
];

const HOW_IT_WORKS = [
  {
    step: '01.',
    title: 'Share when you are free',
    description:
      'Create a simple neighborhood card with your estate, favorite public cafe or trail, and the days you have an hour free. Your email stays private.',
  },
  {
    step: '02.',
    title: 'Browse real neighbors nearby',
    description:
      'Filter by Kilimani, Westlands, Karen, Lavington, Nyali, or Milimani, and see who is free today for Kenyan coffee, spiced chai, Bao, or a walk.',
  },
  {
    step: '03.',
    title: 'Send one short intro note',
    description:
      'Pick an open time slot and suggest a familiar spot like The Arbor or Karura Gate A. Contact details are exchanged only if both people say yes.',
  },
];

export const HomePage: React.FC<HomePageProps> = ({
  neighbors,
  onNavigateBrowse,
  onNavigateOpenTables,
  onNavigatePost,
  onSelectNeighbor,
}) => {
  const featuredNeighbors = neighbors.slice(0, 3);
  const featuredTables = OPEN_TABLES.slice(0, 2);

  return (
    <main className="flex-1 w-full max-w-[1280px] mx-auto px-gutter-md md:px-page-margin py-8 md:py-12 flex flex-col gap-section">
      {/* 1. Hero Section */}
      <section className="flex flex-col gap-gutter-xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch">
          {/* Left: Proposition & Primary CTA */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-gutter-lg py-2">
            <div className="flex flex-col gap-gutter-md">
              <p className="font-mono text-mono-sm text-light-tertiary tabular-nums" data-design-text-token="mono-sm">
                Nairobi · Mombasa · Kisumu
              </p>
              <h1
                className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance"
                data-design-text-token="display-lg"
              >
                Find your third place in Kenya, between home, work, and a cup of chai.
              </h1>
              <p
                className="font-body text-body-lg text-light-on-surface-variant max-w-xl text-pretty"
                data-design-text-token="body-lg"
              >
                ThirdPlace is a warm neighborhood directory for real-world hangouts. See who is free nearby for single-origin Nyeri coffee, Karura Forest walks, Bao games, or quiet co-working, with zero endless feeds or swiping.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-md pt-2">
              <button
                type="button"
                onClick={() => onNavigateBrowse()}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="font-label text-label-lg" data-design-text-token="label-lg">
                  Browse neighbors nearby
                </span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>

              <button
                type="button"
                onClick={onNavigatePost}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="font-label text-label-lg" data-design-text-token="label-lg">
                  Post your details
                </span>
              </button>
            </div>
          </div>

          {/* Right: Editorial 16:9 Nairobi Garden Cafe Visual */}
          <div className="lg:col-span-6">
            <div className="h-full min-h-[280px] md:min-h-[360px] rounded-lg overflow-hidden border border-light-outline-variant bg-light-surface-container-low">
              <img
                src="/src/assets/images/hero_nairobi_thirdplace_1796143846877.jpg"
                alt="Kenyan neighbors talking and laughing over pour-over coffee and spiced chai at a sunny garden cafe table in Kilimani, Nairobi"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md bg-light-surface-container-low border border-light-outline-variant rounded-lg p-5">
          {HIGHLIGHTS.map((item) => (
            <div key={item.label} className="flex flex-col gap-0.5">
              <span className="font-headline text-headline-md text-light-primary tabular-nums" data-design-text-token="headline-md">
                {item.value}
              </span>
              <span className="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">
                {item.label}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
                {item.detail}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 2. How It Works: Asymmetric Editorial Bento */}
      <section className="flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs max-w-2xl">
          <h2
            className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance"
            data-design-text-token="headline-lg"
          >
            Built for unhurried, real-world connection
          </h2>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty" data-design-text-token="body-lg">
            Designed like a trusted neighborhood noticeboard rather than a social network.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
          {/* Left: 3 Numbered Editorial Steps */}
          <div className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-6 md:p-8 flex flex-col justify-between gap-gutter-lg">
            {HOW_IT_WORKS.map((item, idx) => (
              <div
                key={item.step}
                className={`flex flex-col gap-2 ${
                  idx > 0 ? 'pt-6 border-t border-light-outline-variant' : ''
                }`}
              >
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-mono-sm text-light-primary tabular-nums" data-design-text-token="mono-sm">
                    {item.step}
                  </span>
                  <h3 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                    {item.title}
                  </h3>
                </div>
                <p className="font-body text-body-md text-light-on-surface-variant max-w-prose text-pretty pl-8" data-design-text-token="body-md">
                  {item.description}
                </p>
              </div>
            ))}
          </div>

          {/* Right: Two Grounded Kenyan Culture Photo Cards */}
          <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
            <article className="flex-1 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden flex flex-col">
              <div className="aspect-[4/3] bg-light-surface-container-low overflow-hidden">
                <img
                  src="/src/assets/images/kenya_bao_coffee_table_1796143847087.jpg"
                  alt="Carved wooden Bao game board with two cups of Kenyan coffee and warm mandazi on a patio table"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 flex flex-col gap-1">
                <h3 className="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">
                  Bao tables, mandazi &amp; pour-over
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
                  Small-table meetups at neighborhood cafes across Kilimani, Westlands, Karen, and Nyali.
                </p>
              </div>
            </article>

            <article className="flex-1 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden flex flex-col">
              <div className="aspect-[4/3] bg-light-surface-container-low overflow-hidden">
                <img
                  src="/src/assets/images/kenya_karura_walk_1796143848321.jpg"
                  alt="Two Kenyan friends walking and chatting along a shaded forest trail in Karura Forest, Nairobi"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 flex flex-col gap-1">
                <h3 className="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">
                  Karura trails &amp; Arboretum loops
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
                  Morning and late-afternoon walking partners for green spaces and lakeside paths.
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 3. Live Snapshot: Who Is Free This Week */}
      <section className="flex flex-col gap-gutter-lg pt-4 border-t border-light-outline-variant">
        <div className="flex flex-wrap items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-1">
            <h2
              className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance"
              data-design-text-token="headline-lg"
            >
              Neighbors free this week
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
              A look at who is open to meet up right now. Click any neighbor to view their schedule.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigateBrowse()}
            className="inline-flex items-center gap-1.5 font-label text-label-lg text-light-primary hover:text-light-primary-container transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span data-design-text-token="label-lg">View all {neighbors.length} neighbors</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_forward
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
          {featuredNeighbors.map((person) => (
            <article
              key={person.id}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 flex flex-col justify-between gap-4 hover:border-light-outline transition-colors duration-state-change"
            >
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  {person.avatarUrl ? (
                    <img
                      src={person.avatarUrl}
                      alt={`Portrait of ${person.name}`}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-full object-cover shrink-0 border border-light-outline-variant"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-light-surface-container flex items-center justify-center text-light-primary font-title text-title-md shrink-0 border border-light-outline-variant">
                      {person.initials || person.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="font-title text-title-lg text-light-on-surface truncate" data-design-text-token="title-lg">
                      {person.name}
                    </h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant truncate" data-design-text-token="body-sm">
                      {person.neighborhood} · {person.statusLabel}
                    </p>
                  </div>
                </div>

                <p className="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">
                  {person.cardBio}
                </p>

                <p className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
                  {person.tags.join(' · ')}
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-light-outline-variant">
                <span className="font-mono text-mono-sm text-light-tertiary tabular-nums" data-design-text-token="mono-sm">
                  {person.nextTime}
                </span>
                <button
                  type="button"
                  onClick={() => onSelectNeighbor(person)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span className="font-label text-label-md" data-design-text-token="label-md">
                    View details
                  </span>
                </button>
              </div>
            </article>
          ))}
        </div>

        {/* Open Tables Preview Strip */}
        <div className="flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <h3 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
              Featured places &amp; open tables
            </h3>
            <button
              type="button"
              onClick={onNavigateOpenTables}
              className="inline-flex items-center gap-1.5 font-label text-label-md text-light-primary hover:text-light-primary-container transition-colors duration-state-change whitespace-nowrap cursor-pointer"
            >
              <span>Explore all {OPEN_TABLES.length} Kenyan places</span>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
            {featuredTables.map((table) => (
              <button
                key={table.id}
                type="button"
                onClick={onNavigateOpenTables}
                className="text-left bg-light-surface-container-low border border-light-outline-variant hover:border-light-outline rounded-lg p-5 flex flex-col justify-between gap-2 transition-colors duration-state-change cursor-pointer"
              >
                <div className="flex items-baseline justify-between gap-3 w-full">
                  <span className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                    {table.placeName} · {table.title}
                  </span>
                  <span className="font-mono text-mono-sm text-light-tertiary tabular-nums shrink-0" data-design-text-token="mono-sm">
                    {table.goingCount}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
                  {table.locationAndTime}
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">
                  {table.description}
                </p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Explore by Neighborhood & Privacy Promise */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch pt-4 border-t border-light-outline-variant">
        <div className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-6 md:p-8 flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-2">
            <h2 className="font-headline text-headline-md text-light-on-surface" data-design-text-token="headline-md">
              Jump straight to a Kenyan neighborhood
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">
              Pick an estate or city to see neighbors, favorite cafes, and walking trails nearby.
            </p>
          </div>

          <div className="flex flex-wrap gap-gutter-sm">
            {KENYA_NEIGHBORHOODS.map((hood) => (
              <button
                key={hood}
                type="button"
                onClick={() => onNavigateBrowse(hood)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:border-light-primary hover:text-light-primary transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="font-label text-label-md" data-design-text-token="label-md">
                  {hood}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-light-surface-container-low border border-light-outline-variant rounded-lg p-6 md:p-8 flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-2">
            <h2 className="font-headline text-headline-md text-light-on-surface" data-design-text-token="headline-md">
              Ready to meet someone new nearby?
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">
              Your email stays private until you accept a meetup note, and every hangout starts at a public spot.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={onNavigatePost}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="font-label text-label-lg" data-design-text-token="label-lg">
                Share your details
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateBrowse()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="font-label text-label-lg" data-design-text-token="label-lg">
                Browse directory
              </span>
            </button>
          </div>
        </div>
      </section>
    </main>
  );
};
