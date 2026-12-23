import React, { useEffect, useMemo, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Armchair,
  ArrowRight,
  Clock,
  Heart,
  MessageCircle,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { usePreferences } from '../../contexts/AppPreferencesContext';
import { Neighbor, OpenTable } from '../../data/neighbors';
import { formatKesFee } from '../../lib/i18n';
import { MeetupRequest } from '../../types';
import { SafeImage } from '../SafeImage';
import { getHonestVenueAlt, getMemberAvatarAlt } from '../../lib/placeInfo';

interface SelectionCartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  joinedTables: OpenTable[];
  waitlistTables: OpenTable[];
  favoriteTables: OpenTable[];
  favoriteNeighbors: Neighbor[];
  activeRequests: MeetupRequest[];
  onOpenTable: (tableId: string) => void;
  onOpenPerson: (personId: string) => void;
  onRemoveFavoriteTable: (tableId: string) => void;
  onRemoveFavoritePerson: (personId: string) => void;
  onLeaveJoinedTable: (tableId: string) => void;
  onLeaveWaitlistTable: (tableId: string) => void;
  onCancelRequest: (requestId: string) => void;
  onClearAll: () => void;
  onNavigateOpenTables: () => void;
  onNavigateBrowse: () => void;
  onNavigateActivity: () => void;
}

export const SelectionCartDrawer: React.FC<SelectionCartDrawerProps> = ({
  isOpen,
  onClose,
  joinedTables,
  waitlistTables,
  favoriteTables,
  favoriteNeighbors,
  activeRequests,
  onOpenTable,
  onOpenPerson,
  onRemoveFavoriteTable,
  onRemoveFavoritePerson,
  onLeaveJoinedTable,
  onLeaveWaitlistTable,
  onCancelRequest,
  onClearAll,
  onNavigateOpenTables,
  onNavigateBrowse,
  onNavigateActivity,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const { locale } = usePreferences();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const totalCount =
    joinedTables.length +
    waitlistTables.length +
    favoriteTables.length +
    favoriteNeighbors.length +
    activeRequests.length;

  const likedCount = favoriteTables.length + favoriteNeighbors.length;
  const seatsCount = joinedTables.length + waitlistTables.length;

  const estimatedEntryTotalKes = useMemo(() => {
    const uniqueTables = new Map<string, OpenTable>();
    [...joinedTables, ...waitlistTables, ...favoriteTables].forEach((table) => {
      uniqueTables.set(table.id, table);
    });
    let sum = 0;
    uniqueTables.forEach((table) => {
      if (table.entryFeeKes && table.entryFeeKes > 0) {
        sum += table.entryFeeKes;
      }
    });
    return sum;
  }, [joinedTables, waitlistTables, favoriteTables]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Your selected plans and likes"
        >
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            aria-hidden="true"
          />

          <motion.aside
            initial={prefersReducedMotion ? false : { x: '100%' }}
            animate={{ x: 0 }}
            exit={prefersReducedMotion ? undefined : { x: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            className="relative z-10 w-full max-w-md h-full bg-light-surface-container-lowest text-light-on-surface border-l border-light-outline-variant shadow-2xl flex flex-col"
          >
            <header className="px-5 py-4 border-b border-light-outline-variant flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-full bg-light-surface-container text-light-primary inline-flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-title text-title-lg text-light-on-surface truncate">
                    Your meetup bag
                  </h2>
                  <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    {totalCount} {totalCount === 1 ? 'selected item' : 'selected items'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                data-no-glass="true"
                onClick={onClose}
                aria-label="Close meetup bag"
                className="w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </header>

            {totalCount > 0 && (
              <div className="px-5 py-2.5 bg-light-surface-container-low border-b border-light-outline-variant flex flex-wrap items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FDF2F8] text-[#BE185D] font-label text-label-sm">
                  <Heart className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>{likedCount} liked</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-surface-container text-light-primary font-label text-label-sm">
                  <Armchair className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{seatsCount} seats</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white text-light-on-surface-variant border border-light-outline-variant font-label text-label-sm">
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{activeRequests.length} requests</span>
                </span>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-5">
              {totalCount === 0 ? (
                <div className="my-auto py-8 text-center flex flex-col items-center gap-4">
                  <div className="w-14 h-14 rounded-full bg-light-surface-container text-light-primary inline-flex items-center justify-center">
                    <ShoppingBag className="w-7 h-7" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col gap-1.5 max-w-xs">
                    <h3 className="font-title text-title-md text-light-on-surface">
                      Nothing selected yet
                    </h3>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      Tap the heart on places or neighbors you like, save a seat at an open table, or send a meetup invite. Everything collects here.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigateBrowse();
                      }}
                      className="min-h-[42px] px-4 py-2 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors cursor-pointer"
                    >
                      Browse neighbors
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigateOpenTables();
                      }}
                      className="min-h-[42px] px-4 py-2 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md transition-colors cursor-pointer"
                    >
                      Explore open tables
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {joinedTables.length > 0 && (
                    <section className="flex flex-col gap-2.5">
                      <h3 className="font-label text-label-md uppercase tracking-wide text-light-primary flex items-center gap-1.5">
                        <Armchair className="w-4 h-4" aria-hidden="true" />
                        <span>Saved seats ({joinedTables.length})</span>
                      </h3>
                      {joinedTables.map((table) => (
                        <div
                          key={`joined-${table.id}`}
                          className="p-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-low/60 flex items-center gap-3"
                        >
                          <button
                            type="button"
                            data-no-glass="true"
                            onClick={() => {
                              onClose();
                              onOpenTable(table.id);
                            }}
                            className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group"
                          >
                            <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 border border-light-outline-variant">
                              <SafeImage
                                src={table.imageUrl}
                                alt={getHonestVenueAlt(table)}
                                width={96}
                                height={96}
                                fallbackLabel={table.placeName}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-title text-title-sm text-light-on-surface group-hover:text-light-primary truncate">
                                {table.placeName}
                              </p>
                              <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                                {table.title} · {table.schedule}
                              </p>
                              <p className="font-mono text-[12px] text-light-tertiary truncate">
                                {formatKesFee(table.entryFeeKes, locale)}
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            data-no-glass="true"
                            onClick={() => onLeaveJoinedTable(table.id)}
                            aria-label={`Leave seat at ${table.placeName}`}
                            className="w-9 h-9 rounded-full text-light-on-surface-variant hover:text-light-error hover:bg-white inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </section>
                  )}

                  {waitlistTables.length > 0 && (
                    <section className="flex flex-col gap-2.5">
                      <h3 className="font-label text-label-md uppercase tracking-wide text-light-on-surface-variant flex items-center gap-1.5">
                        <Clock className="w-4 h-4" aria-hidden="true" />
                        <span>Waitlisted ({waitlistTables.length})</span>
                      </h3>
                      {waitlistTables.map((table) => (
                        <div
                          key={`waitlist-${table.id}`}
                          className="p-2.5 rounded-xl border border-light-outline-variant bg-white flex items-center gap-3"
                        >
                          <button
                            type="button"
                            data-no-glass="true"
                            onClick={() => {
                              onClose();
                              onOpenTable(table.id);
                            }}
                            className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group"
                          >
                            <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 border border-light-outline-variant">
                              <SafeImage
                                src={table.imageUrl}
                                alt={getHonestVenueAlt(table)}
                                width={96}
                                height={96}
                                fallbackLabel={table.placeName}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-title text-title-sm text-light-on-surface group-hover:text-light-primary truncate">
                                {table.placeName}
                              </p>
                              <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                                Waitlist · {table.schedule}
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            data-no-glass="true"
                            onClick={() => onLeaveWaitlistTable(table.id)}
                            aria-label={`Leave waitlist for ${table.placeName}`}
                            className="w-9 h-9 rounded-full text-light-on-surface-variant hover:text-light-error hover:bg-light-surface-container-low inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </section>
                  )}

                  {favoriteTables.length > 0 && (
                    <section className="flex flex-col gap-2.5">
                      <h3 className="font-label text-label-md uppercase tracking-wide text-[#BE185D] flex items-center gap-1.5">
                        <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                        <span>Liked places &amp; tables ({favoriteTables.length})</span>
                      </h3>
                      {favoriteTables.map((table) => (
                        <div
                          key={`fav-table-${table.id}`}
                          className="p-2.5 rounded-xl border border-light-outline-variant bg-white flex items-center gap-3"
                        >
                          <button
                            type="button"
                            data-no-glass="true"
                            onClick={() => {
                              onClose();
                              onOpenTable(table.id);
                            }}
                            className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group"
                          >
                            <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 border border-light-outline-variant">
                              <SafeImage
                                src={table.imageUrl}
                                alt={getHonestVenueAlt(table)}
                                width={96}
                                height={96}
                                fallbackLabel={table.placeName}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-title text-title-sm text-light-on-surface group-hover:text-light-primary truncate">
                                {table.placeName}
                              </p>
                              <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                                {table.area}, {table.city} · {table.schedule}
                              </p>
                              <p className="font-mono text-[12px] text-light-tertiary truncate">
                                {formatKesFee(table.entryFeeKes, locale)}
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            data-no-glass="true"
                            onClick={() => onRemoveFavoriteTable(table.id)}
                            aria-label={`Remove ${table.placeName} from liked places`}
                            className="w-9 h-9 rounded-full text-[#EC4899] hover:bg-[#FDF2F8] inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                          >
                            <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </section>
                  )}

                  {favoriteNeighbors.length > 0 && (
                    <section className="flex flex-col gap-2.5">
                      <h3 className="font-label text-label-md uppercase tracking-wide text-[#BE185D] flex items-center gap-1.5">
                        <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                        <span>Liked neighbors ({favoriteNeighbors.length})</span>
                      </h3>
                      {favoriteNeighbors.map((person) => (
                        <div
                          key={`fav-person-${person.id}`}
                          className="p-2.5 rounded-xl border border-light-outline-variant bg-white flex items-center gap-3"
                        >
                          <button
                            type="button"
                            data-no-glass="true"
                            onClick={() => {
                              onClose();
                              onOpenPerson(person.id);
                            }}
                            className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group"
                          >
                            <div className="w-11 h-11 rounded-full overflow-hidden shrink-0 border border-light-outline-variant">
                              <SafeImage
                                src={person.avatarUrl}
                                alt={getMemberAvatarAlt(person.name)}
                                width={88}
                                height={88}
                                fallbackInitials={
                                  person.initials || person.name.slice(0, 2).toUpperCase()
                                }
                                className="w-full h-full object-cover object-top"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-title text-title-sm text-light-on-surface group-hover:text-light-primary truncate">
                                {person.name}
                              </p>
                              <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                                {person.neighborhood} · {person.nextTime}
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            data-no-glass="true"
                            onClick={() => onRemoveFavoritePerson(person.id)}
                            aria-label={`Remove ${person.name} from liked neighbors`}
                            className="w-9 h-9 rounded-full text-[#EC4899] hover:bg-[#FDF2F8] inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                          >
                            <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </section>
                  )}

                  {activeRequests.length > 0 && (
                    <section className="flex flex-col gap-2.5">
                      <h3 className="font-label text-label-md uppercase tracking-wide text-light-on-surface-variant flex items-center gap-1.5">
                        <MessageCircle className="w-4 h-4" aria-hidden="true" />
                        <span>Meetup requests ({activeRequests.length})</span>
                      </h3>
                      {activeRequests.map((req) => (
                        <div
                          key={`req-${req.id}`}
                          className="p-2.5 rounded-xl border border-light-outline-variant bg-white flex items-center gap-3"
                        >
                          <button
                            type="button"
                            data-no-glass="true"
                            onClick={() => {
                              onClose();
                              onOpenPerson(req.personId);
                            }}
                            className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group"
                          >
                            <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 border border-light-outline-variant">
                              <SafeImage
                                src={req.personAvatarUrl}
                                alt={getMemberAvatarAlt(req.personName)}
                                width={80}
                                height={80}
                                fallbackInitials={req.personName.slice(0, 2).toUpperCase()}
                                className="w-full h-full object-cover object-top"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="font-title text-title-sm text-light-on-surface group-hover:text-light-primary truncate">
                                  {req.personName}
                                </p>
                                <span
                                  className={`px-2 py-0.5 rounded-full font-label text-[12px] capitalize shrink-0 ${
                                    req.status === 'accepted'
                                      ? 'bg-light-surface-container text-light-primary'
                                      : 'bg-light-surface-container-low text-light-on-surface-variant'
                                  }`}
                                >
                                  {req.status}
                                </span>
                              </div>
                              <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                                {req.spot} · {req.slotLabel}
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            data-no-glass="true"
                            onClick={() => onCancelRequest(req.id)}
                            aria-label={`Cancel request to ${req.personName}`}
                            className="w-9 h-9 rounded-full text-light-on-surface-variant hover:text-light-error hover:bg-light-surface-container-low inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </section>
                  )}
                </>
              )}
            </div>

            {totalCount > 0 && (
              <footer className="px-5 py-4 border-t border-light-outline-variant bg-light-surface-container-low flex flex-col gap-3 shrink-0">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Est. venue entry fees
                  </span>
                  <span className="font-mono text-mono-sm font-medium text-light-on-surface tabular-nums">
                    {estimatedEntryTotalKes > 0
                      ? formatKesFee(estimatedEntryTotalKes, locale)
                      : 'Free entry'}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    data-no-glass="true"
                    onClick={onClearAll}
                    className="min-h-[42px] px-3.5 py-2 rounded-full border border-light-outline-variant bg-white text-light-on-surface-variant hover:text-light-error hover:border-light-error/40 font-label text-label-md transition-colors cursor-pointer"
                  >
                    Clear all
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigateActivity();
                    }}
                    className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#16361D] text-white hover:bg-[#1E4727] font-label text-label-md transition-colors cursor-pointer"
                  >
                    <span>Open My activity</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </footer>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
