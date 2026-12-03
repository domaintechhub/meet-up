import React, { useEffect, useState } from 'react';
import { Neighbor } from '../data/neighbors';

interface PersonDetailProps {
  person: Neighbor;
  onBack: () => void;
}

export const PersonDetail: React.FC<PersonDetailProps> = ({ person, onBack }) => {
  const firstName = person.name.split(' ')[0];
  const initialSlot = person.openTimes[0]?.slot || person.nextTime;
  const initialSpot = person.favoriteSpots[0]?.name || person.defaultSpot;

  const [selectedSlot, setSelectedSlot] = useState(initialSlot);
  const [selectedSpot, setSelectedSpot] = useState(initialSpot);
  const [introNote, setIntroNote] = useState(
    `Jambo ${firstName}, I'm nearby in ${person.neighborhood} and would love to meet at ${initialSpot} (${initialSlot}) if you're still free!`,
  );
  const [requestSent, setRequestSent] = useState(false);

  useEffect(() => {
    const slot = person.openTimes[0]?.slot || person.nextTime;
    const spot = person.favoriteSpots[0]?.name || person.defaultSpot;
    setSelectedSlot(slot);
    setSelectedSpot(spot);
    setIntroNote(
      `Jambo ${person.name.split(' ')[0]}, I'm nearby in ${person.neighborhood} and would love to meet at ${spot} (${slot}) if you're still free!`,
    );
    setRequestSent(false);
  }, [person]);

  const updateDefaultNote = (slot: string, spot: string) => {
    setIntroNote(
      `Jambo ${firstName}, I'm nearby in ${person.neighborhood} and would love to meet at ${spot} (${slot}) if you're still free!`,
    );
  };

  const handleSelectSlot = (slot: string) => {
    setSelectedSlot(slot);
    updateDefaultNote(slot, selectedSpot);
  };

  const handleChangeSpot = (spot: string) => {
    setSelectedSpot(spot);
    updateDefaultNote(selectedSlot, spot);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRequestSent(true);
  };

  return (
    <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin py-5 md:py-10 flex flex-col gap-gutter-lg">
      {/* Back Navigation */}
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

      {/* Two-Column Detail Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-start">
        {/* Left Column: Person Profile & Meetup Details */}
        <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
          {/* Profile Header Card */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 sm:p-6 flex flex-col gap-gutter-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-3.5 sm:gap-gutter-md">
                {person.avatarUrl ? (
                  <img
                    src={person.avatarUrl}
                    alt={`Portrait of ${person.name}`}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover object-top shrink-0 border border-light-outline-variant"
                  />
                ) : (
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-light-surface-container flex items-center justify-center text-light-primary font-title text-title-lg shrink-0 border border-light-outline-variant">
                    {person.initials ||
                      person.name
                        .split(/\s+/)
                        .map((w) => w[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                  </div>
                )}

                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface" data-design-text-token="headline-lg">
                      {person.name}
                    </h1>
                    <span
                      className={`font-label text-label-md px-2.5 py-1 rounded-full shrink-0 ${
                        person.freeToday
                          ? 'text-light-tertiary bg-light-surface-container-low'
                          : 'text-light-on-surface-variant bg-light-surface-container'
                      }`}
                      data-design-text-token="label-md"
                    >
                      {person.statusLabel}
                    </span>
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
                    {person.memberSince}
                  </p>
                </div>
              </div>
            </div>

            {/* Bio & What I'm up for */}
            <div className="flex flex-col gap-gutter-sm pt-4 border-t border-light-outline-variant">
              <h2 className="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">
                About {firstName}
              </h2>
              <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose text-pretty" data-design-text-token="body-lg">
                {person.fullBio}
              </p>
            </div>

            {/* Interests */}
            <div className="flex flex-col gap-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">
                Interests &amp; topics
              </h2>
              <div className="flex flex-wrap gap-gutter-sm">
                {person.detailInterests.map((interest) => (
                  <span
                    key={interest}
                    className="font-label text-label-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant px-3 py-1.5 rounded-full"
                    data-design-text-token="label-md"
                  >
                    {interest}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* Availability & Favorite Meetup Spots */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
            {/* When I'm Free */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                  Open times this week
                </h2>
                <span className="material-symbols-outlined text-[20px] text-light-tertiary" aria-hidden="true">
                  calendar_today
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
                Pick a slot to pre-fill your meetup note.
              </p>
              <div className="flex flex-col gap-gutter-sm" role="radiogroup" aria-label="Available meetup times">
                {person.openTimes.map((item) => {
                  const isSelected = selectedSlot === item.slot;
                  return (
                    <button
                      key={item.slot}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleSelectSlot(item.slot)}
                      className={`slot-btn min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-md border transition-colors duration-state-change cursor-pointer ${
                        isSelected
                          ? 'bg-light-primary text-light-on-primary border-light-primary'
                          : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
                      }`}
                    >
                      <span className="font-mono text-mono-sm tabular-nums" data-design-text-token="mono-sm">
                        {item.slot}
                      </span>
                      <span
                        className={`font-label text-label-md ${isSelected ? '' : 'text-light-on-surface-variant'}`}
                        data-design-text-token="label-md"
                      >
                        {isSelected ? 'Selected' : item.duration === 'Selected' ? 'Open' : item.duration}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Preferred Spots */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                  Favorite local spots
                </h2>
                <span className="material-symbols-outlined text-[20px] text-light-primary" aria-hidden="true">
                  location_on
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
                Easy public places around {person.neighborhood}.
              </p>
              <ul className="flex flex-col gap-gutter-sm">
                {person.favoriteSpots.map((spot) => (
                  <li
                    key={spot.name}
                    className="p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-0.5"
                  >
                    <span className="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">
                      {spot.name}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
                      {spot.address}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>

        {/* Right Column: Suggest a Meetup Card */}
        <aside className="lg:col-span-4 bg-light-surface-container-low border border-light-outline-variant rounded-xl p-4 sm:p-6 flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-md text-light-on-surface" data-design-text-token="headline-md">
              Suggest a meetup
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
              Send {firstName} a short intro note. Your contact details are only shared if they accept.
            </p>
          </div>

          <form id="meetup-request-form" onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
            <label
              data-component-id="input-field-text"
              data-component-type="input-field"
              data-component-variant="text"
              className="flex flex-col gap-1.5"
            >
              <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                Time slot
              </span>
              <input
                id="selected-slot-input"
                type="text"
                readOnly
                value={selectedSlot}
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-mono text-mono-sm tabular-nums"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                Preferred spot
              </span>
              <select
                id="spot-select"
                value={selectedSpot}
                onChange={(e) => handleChangeSpot(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
              >
                {person.favoriteSpots.map((spot) => (
                  <option key={spot.name} value={spot.name}>
                    {spot.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                Your intro note
              </span>
              <textarea
                id="intro-note"
                rows={4}
                required
                value={introNote}
                onChange={(e) => setIntroNote(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
              />
            </label>

            {requestSent && (
              <div
                id="request-sent-banner"
                className="rounded-md bg-light-surface-container-lowest border border-light-tertiary p-3.5 text-light-tertiary font-body text-body-md"
                data-design-text-token="body-md"
              >
                Meetup note sent to {firstName}. You will get a reply once they confirm the spot.
              </div>
            )}

            <button
              id="submit-meetup-btn"
              data-component-id="button-primary"
              data-component-type="button"
              data-component-variant="primary"
              type="submit"
              disabled={requestSent}
              className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change cursor-pointer ${
                requestSent ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              <span className="font-label text-label-lg" data-design-text-token="label-lg">
                Send meetup note
              </span>
            </button>
          </form>
        </aside>
      </div>
    </main>
  );
};
