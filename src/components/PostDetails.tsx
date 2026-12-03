import React, { useState } from 'react';
import { KENYA_NEIGHBORHOODS, Neighbor } from '../data/neighbors';

interface PostDetailsProps {
  onBack: () => void;
  onPublishNeighbor: (neighbor: Neighbor) => void;
}

const INTEREST_OPTIONS = [
  { id: 'Coffee & chai', label: 'Coffee & chai' },
  { id: 'Nature walks', label: 'Nature walks' },
  { id: 'Board games & Bao', label: 'Board games & Bao' },
  { id: 'Co-working', label: 'Co-working' },
  { id: 'Books & film', label: 'Books & film' },
  { id: 'Sketching', label: 'Sketching' },
];

export const PostDetails: React.FC<PostDetailsProps> = ({ onBack, onPublishNeighbor }) => {
  const [name, setName] = useState('Makena Muthoni');
  const [neighborhood, setNeighborhood] = useState('Kilimani');
  const [bio, setBio] = useState(
    'Recently moved to Kilimani and looking for morning Kenyan AA coffee buddies, Karura Forest walks, or a casual game of Bao or chess.',
  );
  const [selectedInterests, setSelectedInterests] = useState<string[]>(['Coffee & chai', 'Nature walks']);
  const [time, setTime] = useState('Today, 4:00 PM');
  const [spot, setSpot] = useState('The Arbor Courtyard');
  const [email, setEmail] = useState('makena.muthoni@example.co.ke');
  const [published, setPublished] = useState(false);

  const toggleInterest = (interestId: string) => {
    setSelectedInterests((prev) =>
      prev.includes(interestId) ? prev.filter((item) => item !== interestId) : [...prev, interestId],
    );
  };

  const displayName = name.trim() || 'Your Name';
  const initials =
    displayName
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'TP';
  const displaySpot = spot.trim();
  const displayLocation = displaySpot ? `${neighborhood} • ${displaySpot}` : `${neighborhood} • Nearby`;
  const displayBio = bio.trim() || 'Tell neighbors what you would like to meet up for...';
  const displayTime = time.trim() || 'Flexible';
  const isToday = displayTime.toLowerCase().includes('today');
  const displayTags = selectedInterests.length ? selectedInterests : ['Coffee & chai'];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const topicMap: Record<string, string> = {
      'Coffee & chai': 'Coffee',
      'Nature walks': 'Walks',
      'Board games & Bao': 'Board games',
      'Co-working': 'Co-working',
      'Books & film': 'Books',
      Sketching: 'Coffee',
    };
    const mappedTopics = Array.from(new Set(displayTags.map((t) => topicMap[t] || t)));

    onPublishNeighbor({
      id: `${displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
      name: displayName,
      initials,
      neighborhood,
      distanceLabel: displayLocation,
      memberSince: `${neighborhood} • Just posted`,
      statusLabel: isToday ? 'Free today' : 'Available',
      freeToday: isToday,
      cardBio: displayBio,
      fullBio: displayBio,
      tags: displayTags,
      detailInterests: displayTags,
      topics: mappedTopics,
      nextTime: displayTime,
      defaultSpot: displaySpot || neighborhood,
      openTimes: [{ slot: displayTime, duration: 'Selected' }],
      favoriteSpots: [
        {
          name: displaySpot || `${neighborhood} Spot`,
          address: `${neighborhood} • Preferred local spot`,
        },
      ],
    });
    setPublished(true);
  };

  return (
    <main
      id="profile-form"
      className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin py-5 md:py-10 flex flex-col gap-gutter-lg"
    >
      {/* Back Link & Page Title */}
      <div className="flex flex-col gap-gutter-md">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 -ml-3 font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-full cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            <span data-design-text-token="label-lg">Back to all neighbors</span>
          </button>
        </div>

        <div className="flex flex-col gap-gutter-xs max-w-2xl">
          <h1
            className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance"
            data-design-text-token="headline-lg"
          >
            Share your details to meet up nearby
          </h1>
          <p className="font-body text-body-md md:text-body-lg text-light-on-surface-variant text-pretty" data-design-text-token="body-lg">
            Tell neighbors across Kenya what you are into and when you are free. Your contact info stays private until you accept a meetup note.
          </p>
        </div>
      </div>

      {/* Two-Column Form + Live Card Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-start">
        {/* Left Column: Profile Creation Form */}
        <form
          id="create-profile-form"
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 sm:p-6 flex flex-col gap-gutter-lg"
        >
          {/* Section 1: Basics */}
          <fieldset className="flex flex-col gap-gutter-md">
            <legend className="font-title text-title-lg text-light-on-surface mb-1" data-design-text-token="title-lg">
              1. Who you are
            </legend>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label
                data-component-id="input-field-text"
                data-component-type="input-field"
                data-component-variant="text"
                className="flex flex-col gap-1.5"
              >
                <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                  Your name
                </span>
                <input
                  id="field-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Makena Muthoni"
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md transition-colors duration-state-change"
                />
                <span className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
                  First name or nickname neighbors can call you
                </span>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                  Neighborhood
                </span>
                <select
                  id="field-neighborhood"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md transition-colors duration-state-change"
                >
                  {KENYA_NEIGHBORHOODS.map((hood) => (
                    <option key={hood} value={hood}>
                      {hood}
                    </option>
                  ))}
                </select>
                <span className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
                  Used to show approximate distance
                </span>
              </label>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                What would you like to meet up for?
              </span>
              <textarea
                id="field-bio"
                rows={3}
                required
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share a quick intro, what you're into, and the kind of hangout you'd enjoy..."
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md transition-colors duration-state-change"
              />
            </label>
          </fieldset>

          {/* Section 2: Interests */}
          <fieldset className="flex flex-col gap-gutter-md pt-4 border-t border-light-outline-variant">
            <legend className="font-title text-title-lg text-light-on-surface mb-1" data-design-text-token="title-lg">
              2. Activities &amp; interests
            </legend>
            <p className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
              Select topics you enjoy so neighbors can find you by interest.
            </p>

            <div className="flex flex-wrap gap-gutter-sm" role="group" aria-label="Select interests">
              {INTEREST_OPTIONS.map((option) => {
                const selected = selectedInterests.includes(option.id);
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleInterest(option.id)}
                    data-component-id={selected ? 'chip-filter-selected' : 'chip-action'}
                    data-component-type="chip"
                    data-component-variant="filter"
                    className={`interest-toggle inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-full border transition-colors duration-state-change cursor-pointer ${
                      selected
                        ? 'bg-light-primary text-light-on-primary border-light-primary'
                        : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container'
                    }`}
                  >
                    <span className="font-label text-label-md" data-design-text-token="label-md">
                      {option.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Section 3: Availability & Preferred Spot */}
          <fieldset className="flex flex-col gap-gutter-md pt-4 border-t border-light-outline-variant">
            <legend className="font-title text-title-lg text-light-on-surface mb-1" data-design-text-token="title-lg">
              3. When &amp; where you are free
            </legend>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                  Next available time
                </span>
                <input
                  id="field-time"
                  type="text"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  placeholder="e.g. Today, 4:00 PM"
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-mono text-mono-sm tabular-nums transition-colors duration-state-change"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                  Favorite local spot
                </span>
                <input
                  id="field-spot"
                  type="text"
                  value={spot}
                  onChange={(e) => setSpot(e.target.value)}
                  placeholder="e.g. The Arbor Courtyard"
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md transition-colors duration-state-change"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                Email for meetup replies (kept private)
              </span>
              <input
                id="field-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.co.ke"
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md transition-colors duration-state-change"
              />
              <span className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
                Never shown on your public card. Only used to forward intro notes.
              </span>
            </label>
          </fieldset>

          {/* Confirmation Banner */}
          {published && (
            <div
              id="publish-banner"
              className="rounded-md bg-light-surface-container-low border border-light-tertiary p-4 flex items-center gap-3 text-light-tertiary"
            >
              <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
                check_circle
              </span>
              <p className="font-body text-body-md" data-design-text-token="body-md">
                Your details are live in the {neighborhood} directory. Neighbors can now send you an intro note.
              </p>
            </div>
          )}

          {/* Form Actions */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={onBack}
              data-component-id="button-secondary"
              data-component-type="button"
              data-component-variant="secondary"
              className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer"
            >
              <span className="font-label text-label-lg" data-design-text-token="label-lg">
                Cancel
              </span>
            </button>
            <button
              id="publish-btn"
              type="submit"
              data-component-id="button-primary"
              data-component-type="button"
              data-component-variant="primary"
              className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change cursor-pointer"
            >
              <span className="font-label text-label-lg" data-design-text-token="label-lg">
                Publish my details
              </span>
            </button>
          </div>
        </form>

        {/* Right Column: Live Directory Card Preview */}
        <aside className="lg:col-span-5 flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">
              Live directory preview
            </h2>
            <span className="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">
              Updates as you type
            </span>
          </div>

          <article
            data-component-id="card-action"
            data-component-type="card"
            data-component-variant="action"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 flex flex-col justify-between gap-4"
          >
            <div className="flex flex-col gap-3">
              <header className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    id="preview-initials"
                    className="w-12 h-12 rounded-full bg-light-surface-container flex items-center justify-center text-light-primary font-title text-title-md shrink-0 border border-light-outline-variant"
                  >
                    {initials}
                  </div>
                  <div>
                    <h3 id="preview-name" className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                      {displayName}
                    </h3>
                    <p id="preview-location" className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
                      {displayLocation}
                    </p>
                  </div>
                </div>
                <span
                  id="preview-badge"
                  className="font-label text-label-md text-light-tertiary bg-light-surface-container-low px-2.5 py-1 rounded-full shrink-0"
                  data-design-text-token="label-md"
                >
                  {isToday ? 'Free today' : 'Available'}
                </span>
              </header>

              <p id="preview-bio" className="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">
                {displayBio}
              </p>

              <div id="preview-tags" className="flex flex-wrap gap-1.5">
                {displayTags.map((tag) => (
                  <span
                    key={tag}
                    className="font-label text-label-sm bg-light-surface-container-low text-light-on-surface-variant px-2.5 py-1 rounded-full"
                    data-design-text-token="label-sm"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <footer className="flex items-center justify-between gap-3 pt-3 border-t border-light-outline-variant">
              <span id="preview-time" className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">
                {displayTime}
              </span>
              <span className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-light-primary text-light-on-primary opacity-90">
                <span className="font-label text-label-lg" data-design-text-token="label-lg">
                  Say hello
                </span>
              </span>
            </footer>
          </article>

          <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-4 flex items-start gap-3">
            <span className="material-symbols-outlined text-[20px] text-light-tertiary shrink-0 mt-0.5" aria-hidden="true">
              shield
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant text-pretty" data-design-text-token="body-sm">
              You can pause or remove your card anytime. Only your first name, neighborhood, and availability are shown publicly.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
};
