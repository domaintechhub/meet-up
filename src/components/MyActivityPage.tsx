import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Coffee,
  Heart,
  Inbox,
  MapPin,
  Navigation,
  PlusCircle,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { useT } from '../contexts/AppPreferencesContext';
import { Neighbor, OpenTable } from '../data/neighbors';
import { downloadCalendarIcs } from '../lib/ics';
import type { PlaceResult } from '../lib/placesSearch/types';
import { MeetupRequest, SavedPlaceRecord } from '../types';
import { SafeImage } from './SafeImage';

type ActivityTab = 'incoming' | 'requests' | 'tables' | 'posts' | 'saved';

interface MyActivityPageProps {
  requests: MeetupRequest[];
  incomingRequests: MeetupRequest[];
  tables: OpenTable[];
  joinedTableIds: string[];
  neighbors: Neighbor[];
  favoritePersonIds: string[];
  favoriteTableIds: string[];
  savedPlaces?: SavedPlaceRecord[];
  onCancelRequest: (requestId: string) => Promise<boolean> | boolean | void;
  onRespondRequest: (
    requestId: string,
    decision: 'accepted' | 'declined',
  ) => Promise<boolean> | boolean | void;
  onLeaveTable: (tableId: string) => Promise<boolean> | boolean | void;
  onDeleteOwnPost: (personId: string) => Promise<boolean> | boolean | void;
  onToggleFavoritePerson: (personId: string) => Promise<boolean> | boolean | void;
  onToggleFavoriteTable: (tableId: string) => Promise<boolean> | boolean | void;
  onToggleSavePlace?: (place: PlaceResult) => Promise<boolean> | boolean | void;
  onHostAtPlace?: (place: PlaceResult) => void;
}

export const MyActivityPage: React.FC<MyActivityPageProps> = ({
  requests,
  incomingRequests,
  tables,
  joinedTableIds,
  neighbors,
  favoritePersonIds,
  favoriteTableIds,
  savedPlaces = [],
  onCancelRequest,
  onRespondRequest,
  onLeaveTable,
  onDeleteOwnPost,
  onToggleFavoritePerson,
  onToggleFavoriteTable,
  onToggleSavePlace,
  onHostAtPlace,
}) => {
  const t = useT();
  const pendingIncomingCount = useMemo(
    () => incomingRequests.filter((r) => r.status === 'pending').length,
    [incomingRequests],
  );
  const [activeTab, setActiveTab] = useState<ActivityTab>(() =>
    incomingRequests.some((r) => r.status === 'pending') ? 'incoming' : 'requests',
  );
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);

  const sortedIncoming = useMemo(() => {
    const rank = (status: MeetupRequest['status']) =>
      status === 'pending' ? 0 : status === 'accepted' ? 1 : 2;
    return [...incomingRequests].sort((a, b) => {
      const diff = rank(a.status) - rank(b.status);
      if (diff !== 0) return diff;
      return new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime();
    });
  }, [incomingRequests]);

  const handleDecision = async (requestId: string, decision: 'accepted' | 'declined') => {
    if (busyRequestId) return;
    setBusyRequestId(requestId);
    try {
      await onRespondRequest(requestId, decision);
    } finally {
      setBusyRequestId(null);
    }
  };

  const joinedTables = tables.filter((t) => joinedTableIds.includes(t.id));
  const ownPosts = neighbors.filter((n) => n.isOwnPost);
  const savedPeople = neighbors.filter((n) => favoritePersonIds.includes(n.id));
  const savedTables = tables.filter((t) => favoriteTableIds.includes(t.id));

  const tabs: Array<{ id: ActivityTab; label: string; count: number; highlight?: boolean }> = [
    {
      id: 'incoming',
      label: 'Incoming requests',
      count: pendingIncomingCount > 0 ? pendingIncomingCount : incomingRequests.length,
      highlight: pendingIncomingCount > 0,
    },
    { id: 'requests', label: t('activity.requestsSent'), count: requests.length },
    { id: 'tables', label: t('activity.tablesJoined'), count: joinedTables.length },
    { id: 'posts', label: t('activity.myPosts'), count: ownPosts.length },
    {
      id: 'saved',
      label: t('activity.saved'),
      count: savedPeople.length + savedTables.length + savedPlaces.length,
    },
  ];

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin py-6 md:py-10 flex flex-col gap-gutter-lg focus:outline-none"
    >
      <div className="flex flex-col gap-1 max-w-2xl">
        <p className="font-mono text-mono-sm text-light-tertiary">Activity</p>
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
          {t('activity.title')}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
          Manage incoming and sent meetup requests, saved seats at open tables, and your neighbor cards.
        </p>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Activity sections"
        className="flex items-center gap-2 border-b border-light-outline-variant pb-3 overflow-x-auto"
      >
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-full border transition-colors whitespace-nowrap shrink-0 cursor-pointer font-label text-label-md ${
                isSelected
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container-low'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`font-mono text-mono-sm px-1.5 py-0.5 rounded-full tabular-nums ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : tab.highlight
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container text-light-on-surface'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab 0: Incoming Requests */}
      {activeTab === 'incoming' && (
        <section aria-label="Incoming requests" className="flex flex-col gap-4">
          {sortedIncoming.length === 0 ? (
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-10 text-center flex flex-col items-center gap-3">
              <Inbox className="w-9 h-9 text-light-outline" aria-hidden="true" />
              <h2 className="font-title text-title-lg text-light-on-surface">
                No incoming meetup requests yet
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                When a neighbor responds to your neighbor card, their request will appear here for you to accept or decline.
              </p>
              <Link
                to="/post"
                className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg"
              >
                {t('nav.postDetails')}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sortedIncoming.map((req) => {
                const isBusy = busyRequestId === req.id;
                return (
                  <article
                    key={req.id}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="font-title text-title-md text-light-on-surface truncate">
                            Request for {req.personName}
                          </h2>
                          <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                            {req.spot} · {req.slotLabel} ({req.neighborhood})
                          </p>
                        </div>

                        <span
                          className={`font-label text-label-sm px-2.5 py-1 rounded-full shrink-0 ${
                            req.status === 'accepted'
                              ? 'bg-light-surface-container-low text-light-tertiary border border-light-tertiary/30'
                              : req.status === 'declined'
                                ? 'bg-red-50 text-light-error border border-light-error/30'
                                : req.status === 'cancelled'
                                  ? 'bg-light-surface-container-low text-light-outline border border-light-outline-variant'
                                  : 'bg-light-surface-container text-light-primary border border-light-primary/30'
                          }`}
                        >
                          {req.status === 'accepted'
                            ? 'Accepted — contact shared'
                            : req.status === 'declined'
                              ? 'Declined'
                              : req.status === 'cancelled'
                                ? 'Cancelled'
                                : 'Pending your reply'}
                        </span>
                      </div>

                      <p className="font-body text-body-md text-light-on-surface-variant bg-light-surface-container-low rounded-md p-3 border border-light-outline-variant">
                        &ldquo;{req.note}&rdquo;
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-outline-variant">
                      {req.status === 'pending' ? (
                        <div className="flex flex-wrap items-center gap-2 w-full justify-end">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDecision(req.id, 'declined')}
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-error hover:bg-light-surface-container disabled:opacity-60 font-label text-label-md cursor-pointer"
                          >
                            <XCircle className="w-4 h-4" aria-hidden="true" />
                            <span>Decline</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDecision(req.id, 'accepted')}
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-light-tertiary text-light-on-tertiary hover:opacity-90 disabled:opacity-60 font-label text-label-md cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                            <span>{isBusy ? 'Saving...' : 'Accept & share contact'}</span>
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                          <Link
                            to={`/people/${req.personId}`}
                            className="min-h-[40px] inline-flex items-center px-3 py-1.5 rounded-md text-light-primary hover:bg-light-surface-container-low font-label text-label-md"
                          >
                            View card
                          </Link>
                          {req.status === 'accepted' && (
                            <button
                              type="button"
                              onClick={() =>
                                downloadCalendarIcs({
                                  id: req.id,
                                  title: `ThirdPlace meetup at ${req.spot}`,
                                  location: `${req.spot}, ${req.neighborhood}`,
                                  description: req.note,
                                  startIso: req.slotIso,
                                })
                              }
                              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md cursor-pointer"
                            >
                              <CalendarPlus className="w-4 h-4 text-light-primary" aria-hidden="true" />
                              <span>Add to calendar</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Tab 1: Requests Sent */}
      {activeTab === 'requests' && (
        <section aria-label="Requests sent" className="flex flex-col gap-4">
          {requests.length === 0 ? (
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-10 text-center flex flex-col items-center gap-3">
              <Clock className="w-9 h-9 text-light-outline" aria-hidden="true" />
              <h2 className="font-title text-title-lg text-light-on-surface">
                No meetup requests sent yet
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Browse neighbors nearby, choose an open time slot, and send a friendly meetup request.
              </p>
              <Link
                to="/browse"
                className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg"
              >
                Browse neighbors
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {requests.map((req) => (
                <article
                  key={req.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <Link to={`/people/${req.personId}`} className="flex items-center gap-3 group min-w-0">
                        <div className="w-11 h-11 rounded-full overflow-hidden shrink-0 border border-light-outline-variant">
                          <SafeImage
                            src={req.personAvatarUrl}
                            alt={req.personName}
                            width={88}
                            height={88}
                            fallbackInitials={req.personName.slice(0, 2).toUpperCase()}
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                        <div className="min-w-0">
                          <h2 className="font-title text-title-md text-light-on-surface group-hover:text-light-primary truncate">
                            {req.personName}
                          </h2>
                          <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                            {req.spot} · {req.slotLabel}
                          </p>
                        </div>
                      </Link>

                      <span
                        className={`font-label text-label-sm px-2.5 py-1 rounded-full shrink-0 ${
                          req.status === 'accepted'
                            ? 'bg-light-surface-container-low text-light-tertiary border border-light-tertiary/30'
                            : req.status === 'declined'
                              ? 'bg-red-50 text-light-error border border-light-error/30'
                              : req.status === 'cancelled'
                                ? 'bg-light-surface-container-low text-light-outline border border-light-outline-variant'
                                : 'bg-light-surface-container text-light-on-surface-variant'
                        }`}
                      >
                        {req.status === 'accepted'
                          ? 'Accepted'
                          : req.status === 'declined'
                            ? 'Declined'
                            : req.status === 'cancelled'
                              ? 'Cancelled'
                              : 'Pending'}
                      </span>
                    </div>

                    <p className="font-body text-body-md text-light-on-surface-variant bg-light-surface-container-low rounded-md p-3 border border-light-outline-variant">
                      &ldquo;{req.note}&rdquo;
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-outline-variant">
                    <div className="flex flex-wrap items-center gap-2">
                      {req.status !== 'declined' && req.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() =>
                            downloadCalendarIcs({
                              id: req.id,
                              title: `Meetup with ${req.personName}`,
                              location: `${req.spot}, ${req.neighborhood}`,
                              description: req.note,
                              startIso: req.slotIso,
                            })
                          }
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md cursor-pointer"
                        >
                          <CalendarPlus className="w-4 h-4 text-light-primary" aria-hidden="true" />
                          <span>Add to calendar</span>
                        </button>
                      )}
                      {req.status === 'accepted' && (
                        <Link
                          to={`/people/${req.personId}`}
                          className="min-h-[40px] inline-flex items-center px-3 py-1.5 rounded-md bg-light-tertiary text-light-on-tertiary hover:opacity-90 font-label text-label-md"
                        >
                          View contact
                        </Link>
                      )}
                    </div>

                    {req.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => void onCancelRequest(req.id)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-light-error hover:bg-light-surface-container-low font-label text-label-md cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                        <span>Cancel request</span>
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab 2: Tables Joined */}
      {activeTab === 'tables' && (
        <section aria-label="Tables joined" className="flex flex-col gap-4">
          {joinedTables.length === 0 ? (
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-10 text-center flex flex-col items-center gap-3">
              <Coffee className="w-9 h-9 text-light-outline" aria-hidden="true" />
              <h2 className="font-title text-title-lg text-light-on-surface">
                No open tables joined yet
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Save a seat at a Kenyan cafe table, forest walk, or board game evening to keep track of it here.
              </p>
              <Link
                to="/tables"
                className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg"
              >
                Explore open tables
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {joinedTables.map((table) => (
                <article
                  key={table.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-1.5">
                    <p className="font-mono text-mono-sm text-light-tertiary">
                      {table.area}, {table.city} · {table.schedule}
                    </p>
                    <Link to={`/tables/${table.id}`} className="group">
                      <h2 className="font-title text-title-lg text-light-on-surface group-hover:text-light-primary">
                        {table.placeName}
                      </h2>
                    </Link>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {table.title} · Hosted by {table.hostName}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-outline-variant">
                    <button
                      type="button"
                      onClick={() =>
                        downloadCalendarIcs({
                          id: table.id,
                          title: `${table.title} at ${table.placeName}`,
                          location: table.address,
                          description: `${table.description} Hosted by ${table.hostName}.`,
                          startIso: table.scheduleIso,
                          durationMinutes: 90,
                        })
                      }
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md cursor-pointer"
                    >
                      <CalendarPlus className="w-4 h-4 text-light-primary" aria-hidden="true" />
                      <span>Add to calendar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onLeaveTable(table.id)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-light-error hover:bg-light-surface-container-low font-label text-label-md cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      <span>Leave table</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab 3: My Posts */}
      {activeTab === 'posts' && (
        <section aria-label="My posts" className="flex flex-col gap-4">
          {ownPosts.length === 0 ? (
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-10 text-center flex flex-col items-center gap-3">
              <Users className="w-9 h-9 text-light-outline" aria-hidden="true" />
              <h2 className="font-title text-title-lg text-light-on-surface">
                You haven&rsquo;t posted a neighbor card yet
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Share when you are free for coffee, chai, walks, or board games so nearby neighbors can reach out.
              </p>
              <Link
                to="/post"
                className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg"
              >
                {t('nav.postDetails')}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ownPosts.map((post) => (
                <article
                  key={post.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link to={`/people/${post.id}`} className="font-title text-title-lg text-light-on-surface hover:text-light-primary">
                          {post.name}
                        </Link>
                        <p className="font-mono text-mono-sm text-light-tertiary">
                          {post.neighborhood} · {post.nextTime}
                        </p>
                      </div>
                      <span className="font-label text-label-sm px-2.5 py-1 rounded-full bg-light-surface-container-low text-light-on-surface-variant">
                        Your card
                      </span>
                    </div>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {post.cardBio}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-light-outline-variant">
                    <Link
                      to={`/people/${post.id}`}
                      className="min-h-[40px] inline-flex items-center px-3 py-1.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-md"
                    >
                      View card
                    </Link>
                    <button
                      type="button"
                      onClick={() => onDeleteOwnPost(post.id)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-light-error hover:bg-light-surface-container-low font-label text-label-md cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      <span>Remove card</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
      {/* Tab 4: Saved Favorites */}
      {activeTab === 'saved' && (
        <section aria-label="Saved neighbors, open tables, and places" className="flex flex-col gap-6">
          {savedPeople.length === 0 && savedTables.length === 0 && savedPlaces.length === 0 ? (
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-10 text-center flex flex-col items-center gap-3">
              <Heart className="w-9 h-9 text-light-outline" aria-hidden="true" />
              <h2 className="font-title text-title-lg text-light-on-surface">
                Nothing saved yet
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Tap the heart icon on any neighbor card or open table to keep a shortlist here.
              </p>
              <div className="flex flex-wrap justify-center gap-2.5">
                <Link
                  to="/browse"
                  className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg"
                >
                  Browse neighbors
                </Link>
                <Link
                  to="/tables"
                  className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors font-label text-label-lg"
                >
                  Explore open tables
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {savedPeople.length > 0 && (
                <div className="flex flex-col gap-3">
                  <h2 className="font-title text-title-md text-light-on-surface">
                    Saved neighbors ({savedPeople.length})
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {savedPeople.map((person) => (
                      <article
                        key={person.id}
                        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 flex items-center justify-between gap-3"
                      >
                        <Link to={`/people/${person.id}`} className="flex items-center gap-3 min-w-0 group">
                          <div className="w-11 h-11 rounded-full overflow-hidden shrink-0 border border-light-outline-variant">
                            <SafeImage
                              src={person.avatarUrl}
                              alt={person.name}
                              width={88}
                              height={88}
                              fallbackInitials={person.initials || person.name.slice(0, 2).toUpperCase()}
                              className="w-full h-full object-cover object-top"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-title text-title-md text-light-on-surface group-hover:text-light-primary truncate">
                              {person.name}
                            </p>
                            <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                              {person.neighborhood} · {person.nextTime}
                            </p>
                          </div>
                        </Link>
                        <button
                          type="button"
                          onClick={() => onToggleFavoritePerson(person.id)}
                          aria-label={`Remove ${person.name} from saved`}
                          className="min-h-[40px] inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-light-surface-container-low text-light-primary border border-light-outline-variant hover:bg-light-surface-container font-label text-label-sm cursor-pointer shrink-0"
                        >
                          <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {savedTables.length > 0 && (
                <div className="flex flex-col gap-3">
                  <h2 className="font-title text-title-md text-light-on-surface">
                    Saved open tables ({savedTables.length})
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {savedTables.map((table) => (
                      <article
                        key={table.id}
                        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 flex items-center justify-between gap-3"
                      >
                        <Link to={`/tables/${table.id}`} className="min-w-0 group">
                          <p className="font-mono text-mono-sm text-light-tertiary truncate">
                            {table.area}, {table.city} · {table.schedule}
                          </p>
                          <p className="font-title text-title-md text-light-on-surface group-hover:text-light-primary truncate">
                            {table.placeName}
                          </p>
                          <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                            {table.title}
                          </p>
                        </Link>
                        <button
                          type="button"
                          onClick={() => onToggleFavoriteTable(table.id)}
                          aria-label={`Remove ${table.placeName} from saved`}
                          className="min-h-[40px] inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-light-surface-container-low text-light-primary border border-light-outline-variant hover:bg-light-surface-container font-label text-label-sm cursor-pointer shrink-0"
                        >
                          <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {savedPlaces.length > 0 && (
                <div className="flex flex-col gap-3">
                  <h2 className="font-title text-title-md text-light-on-surface">
                    {t('places.savedPlacesTitle')} ({savedPlaces.length})
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {savedPlaces.map((saved) => {
                      const asPlaceResult: PlaceResult = {
                        id: saved.placeId,
                        source: saved.source,
                        name: saved.name,
                        category: saved.category,
                        address: saved.address,
                        city: saved.city,
                        area: saved.area,
                        coords: saved.coords,
                        website: saved.website,
                        phone: saved.phone,
                        openingHours: saved.openingHours,
                        attribution: saved.attribution,
                      };
                      const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        `${saved.coords.lat},${saved.coords.lng}`,
                      )}`;
                      return (
                        <article
                          key={`${saved.source}:${saved.placeId}`}
                          className="bg-light-surface-container-lowest border border-dashed border-light-outline rounded-xl p-4 flex flex-col justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-label text-label-sm text-light-primary">
                                {saved.category}
                              </span>
                              <span className="font-body text-[11px] text-light-outline">
                                {saved.attribution}
                              </span>
                            </div>
                            <p className="font-title text-title-md text-light-on-surface mt-0.5">
                              {saved.name}
                            </p>
                            <p className="font-body text-body-sm text-light-on-surface-variant flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3.5 h-3.5 text-light-primary shrink-0" aria-hidden="true" />
                              <span>
                                {saved.area}, {saved.city}
                              </span>
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline-variant/60">
                            <div className="flex flex-wrap items-center gap-2">
                              {onHostAtPlace && (
                                <button
                                  type="button"
                                  onClick={() => onHostAtPlace(asPlaceResult)}
                                  className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1 rounded-md bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
                                >
                                  <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{t('places.hostHere')}</span>
                                </button>
                              )}
                              <a
                                href={mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary font-label text-label-sm"
                              >
                                <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{t('places.directions')}</span>
                              </a>
                            </div>

                            {onToggleSavePlace && (
                              <button
                                type="button"
                                onClick={() => onToggleSavePlace(asPlaceResult)}
                                className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1 rounded-full bg-light-surface-container-low text-light-primary border border-light-outline-variant font-label text-label-sm cursor-pointer"
                              >
                                <Bookmark className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                                <span>Remove</span>
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </main>
  );
};
