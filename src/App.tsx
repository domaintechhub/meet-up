import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { ArrowLeft, UserSearch } from 'lucide-react';
import { checkIsAdmin } from './admin/api/auth';
import { resetCircuitBreaker, shouldRehydrateOnAuthChange } from './lib/supabaseResilient';
import { adminVerifiedForUser } from './lib/adminVerified';
import { AuthGateModal } from './components/AuthGateModal';
import { CaptureProtection } from './components/CaptureProtection';
import { ConsentBanner } from './components/ConsentBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DevSetupRequiredScreen, MaintenanceScreen } from './components/AppStatusScreen';
import { Footer } from './components/Footer';
import { GoogleMapsBridge } from './components/GoogleMapsBridge';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MobilePullToRefresh } from './components/MobilePullToRefresh';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ToastContainer, ToastItem } from './components/Toast';
import { Neighbor, OpenTable } from './data/neighbors';
import { getActivityBySlug, getCityGuideBySlug } from './data/menuPages';
import { useT } from './contexts/AppPreferencesContext';
import { useAuth } from './contexts/AuthContext';
import { useGeolocation } from './hooks/useGeolocation';
import { useUnreadMessagesCount } from './hooks/useMessages';
import { configuredSiteUrl, shouldShowMaintenanceScreen } from './lib/appMode';
import * as dataService from './lib/dataService';
import { loadGtmIfConsented } from './lib/analyticsConsent';
import { isTableEnded, withFreshTableStatus } from './lib/dates';
import {
  clearPendingInviteCode,
  getPendingInviteCode,
  redeemInviteCode,
} from './lib/invitesService';
import {
  isRecreatedNearbyTableId,
  mergeTablesWithNearbyRecreated,
} from './lib/nearbyOpenPlaces';
import { emitMessagesUpdated } from './lib/messagesService';
import { isOsmSuggestedPlace } from './lib/placeInfo';
import { RETENTION_UPDATED_EVENT } from './lib/retentionService';
import { installGlobalTactileFeedback } from './lib/tactileFeedback';
import { isNonVenuePlaceholder, isPrivateHomeNeighbor } from './lib/validation';
import type { PlaceReportInput, PlaceResult } from './lib/placesSearch/types';
import { supabase } from './supabaseClient';
import { Coordinates, MeetupRequest, SafetyReport, SavedPlaceRecord } from './types';

import { STORAGE_KEYS } from './lib/storageKeys';

const LEGACY_RECREATED_TABLES_STORAGE_KEY = 'tp_recreated_nearby_tables';

function readStoredRecreatedTables(): OpenTable[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEYS.recreatedTables) ??
      window.sessionStorage.getItem(STORAGE_KEYS.recreatedTables) ??
      window.sessionStorage.getItem(LEGACY_RECREATED_TABLES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OpenTable[]) : [];
  } catch {
    return [];
  }
}

const AdminRoutes = lazy(() => import('./admin/AdminRoutes'));
const ActivityPage = lazy(() =>
  import('./components/ActivityPage').then((m) => ({ default: m.ActivityPage })),
);
const BrowseMeetups = lazy(() =>
  import('./components/BrowseMeetups').then((m) => ({ default: m.BrowseMeetups })),
);
const CitiesPage = lazy(() =>
  import('./components/CitiesPage').then((m) => ({ default: m.CitiesPage })),
);
const CityDetailPage = lazy(() =>
  import('./components/CityDetailPage').then((m) => ({ default: m.CityDetailPage })),
);
const FreeTodayPage = lazy(() =>
  import('./components/FreeTodayPage').then((m) => ({ default: m.FreeTodayPage })),
);
const InvitePage = lazy(() =>
  import('./components/InvitePage').then((m) => ({ default: m.InvitePage })),
);
const MyActivityPage = lazy(() =>
  import('./components/MyActivityPage').then((m) => ({ default: m.MyActivityPage })),
);
const NotFoundPage = lazy(() =>
  import('./components/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);
const OpenTablesPage = lazy(() =>
  import('./components/OpenTablesPage').then((m) => ({ default: m.OpenTablesPage })),
);
const PersonDetail = lazy(() =>
  import('./components/PersonDetail').then((m) => ({ default: m.PersonDetail })),
);
const PostDetails = lazy(() =>
  import('./components/PostDetails').then((m) => ({ default: m.PostDetails })),
);
const PrivacyPage = lazy(() => import('./components/PrivacyPage').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import('./components/TermsPage').then((m) => ({ default: m.TermsPage })));
const SafetyPage = lazy(() => import('./components/SafetyPage').then((m) => ({ default: m.SafetyPage })));
const AboutPage = lazy(() => import('./components/AboutPage').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('./components/ContactPage').then((m) => ({ default: m.ContactPage })));
const SitemapPage = lazy(() => import('./components/SitemapPage').then((m) => ({ default: m.SitemapPage })));

const SettingsPage = lazy(() =>
  import('./components/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const SignInPage = lazy(() =>
  import('./components/SignInPage').then((m) => ({ default: m.SignInPage })),
);
const SignUpPage = lazy(() =>
  import('./components/SignUpPage').then((m) => ({ default: m.SignUpPage })),
);
const TableDetailPage = lazy(() =>
  import('./components/TableDetailPage').then((m) => ({ default: m.TableDetailPage })),
);
const QuickSearchModal = lazy(() =>
  import('./components/header/QuickSearchModal').then((m) => ({ default: m.QuickSearchModal })),
);
const SelectionCartDrawer = lazy(() =>
  import('./components/header/SelectionCartDrawer').then((m) => ({ default: m.SelectionCartDrawer })),
);

interface PersonRouteProps {
  neighbors: Neighbor[];
  userCoords: Coordinates | null;
  favoritePersonIds: string[];
  blockedIds: string[];
  sentRequests: MeetupRequest[];
  onToggleFavoritePerson: (personId: string) => Promise<boolean>;
  onBlockPerson: (personId: string, personName: string) => Promise<boolean>;
  onUnblockPerson: (personId: string, personName: string) => Promise<boolean>;
  onReportPerson: (
    personId: string,
    personName: string,
    reason: string,
    note: string,
    alsoBlock: boolean,
  ) => Promise<boolean>;
  onTogglePauseOwnPost: (person: Neighbor) => Promise<boolean>;
  onDeleteOwnPost: (personId: string) => Promise<boolean>;
  onBack: () => void;
  onSendRequest: (request: MeetupRequest) => Promise<boolean>;
  onNotify: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

function PersonDetailRoute({
  neighbors,
  userCoords,
  favoritePersonIds,
  blockedIds,
  sentRequests,
  onToggleFavoritePerson,
  onBlockPerson,
  onUnblockPerson,
  onReportPerson,
  onTogglePauseOwnPost,
  onDeleteOwnPost,
  onBack,
  onSendRequest,
  onNotify,
}: PersonRouteProps) {
  const { id } = useParams<{ id: string }>();
  const requestedId = id ?? '';
  const person = neighbors.find(
    (n) => n.id === requestedId || n.id === `seed-${requestedId}` || n.id === requestedId.replace(/^seed-/, ''),
  );

  if (!person || (person.status !== 'active' && !person.isOwnPost)) {
    return (
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin py-12 flex flex-col items-center justify-center text-center gap-4 focus:outline-none"
      >
        <UserSearch className="w-10 h-10 text-light-outline" aria-hidden="true" />
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Neighbor profile not found
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
          This neighbor card may have been removed or the link may be incorrect.
        </p>
        <Link
          to="/browse"
          className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Browse all neighbors</span>
        </Link>
      </main>
    );
  }

  const existingRequest =
    sentRequests.find(
      (r) => r.personId === person.id && (r.status === 'pending' || r.status === 'accepted'),
    ) ??
    sentRequests.find((r) => r.personId === person.id) ??
    null;

  return (
    <PersonDetail
      person={person}
      userCoords={userCoords}
      isFavorite={favoritePersonIds.includes(person.id)}
      isBlocked={blockedIds.includes(person.id)}
      existingRequest={existingRequest}
      onToggleFavorite={() => onToggleFavoritePerson(person.id)}
      onBlockPerson={() => onBlockPerson(person.id, person.name)}
      onUnblockPerson={() => onUnblockPerson(person.id, person.name)}
      onReportPerson={(reason, note, alsoBlock) =>
        onReportPerson(person.id, person.name, reason, note, alsoBlock)
      }
      onTogglePauseOwnPost={onTogglePauseOwnPost}
      onDeleteOwnPost={onDeleteOwnPost}
      onBack={onBack}
      onSendRequest={onSendRequest}
      onNotify={onNotify}
    />
  );
}

interface PostRouteProps {
  neighbors: Neighbor[];
  onBack: () => void;
  onPublishNeighbor: (neighbor: Neighbor) => Promise<boolean>;
  onUpdateNeighbor: (personId: string, updates: Partial<Neighbor>) => Promise<boolean>;
}

function PostDetailsRoute({
  neighbors,
  onBack,
  onPublishNeighbor,
  onUpdateNeighbor,
}: PostRouteProps) {
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const isExplicitNew = searchParams.get('new') === '1';
  const ownCard = neighbors.find((n) => n.isOwnPost) ?? null;
  const candidate = editId
    ? neighbors.find((n) => n.id === editId) ?? null
    : isExplicitNew
      ? null
      : ownCard;
  const editingNeighbor = candidate?.isOwnPost ? candidate : null;
  const editUnavailableMessage = editId && !editingNeighbor
    ? 'You can only edit your own neighbor card. Create a new card below or pick one of yours in My activity.'
    : null;

  return (
    <PostDetails
      editingNeighbor={editingNeighbor}
      editUnavailableMessage={editUnavailableMessage}
      onBack={onBack}
      onPublishNeighbor={onPublishNeighbor}
      onUpdateNeighbor={onUpdateNeighbor}
    />
  );
}

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    session,
    user,
    isEmailVerified,
    requireAuth,
    peekPendingAction,
    consumePendingAction,
  } = useAuth();
  const t = useT();

  const [neighbors, setNeighbors] = useState<Neighbor[]>(() => dataService.getNeighbors());
  const [openTables, setOpenTables] = useState<OpenTable[]>(() => dataService.getOpenTables());
  const [recreatedTables, setRecreatedTables] = useState<OpenTable[]>(() =>
    readStoredRecreatedTables(),
  );
  const [joinedTableIds, setJoinedTableIds] = useState<string[]>(() =>
    dataService.getJoinedTableIds(),
  );
  const [waitlistTableIds, setWaitlistTableIds] = useState<string[]>(() =>
    dataService.getWaitlistTableIds(),
  );
  const [sentRequests, setSentRequests] = useState<MeetupRequest[]>(() =>
    dataService.getSentRequests(),
  );
  const [incomingRequests, setIncomingRequests] = useState<MeetupRequest[]>(() =>
    dataService.getIncomingRequests(),
  );
  const [favoritePersonIds, setFavoritePersonIds] = useState<string[]>(() =>
    dataService.getFavoritePersonIds(),
  );
  const [favoriteTableIds, setFavoriteTableIds] = useState<string[]>(() =>
    dataService.getFavoriteTableIds(),
  );
  const [blockedIds, setBlockedIds] = useState<string[]>(() =>
    dataService.getBlockedNeighborIds(),
  );
  const [savedPlaces, setSavedPlaces] = useState<SavedPlaceRecord[]>(() =>
    dataService.getSavedPlaces(),
  );
  const [, setReports] = useState<SafetyReport[]>(() => dataService.getReports());
  const [externalHostPlace, setExternalHostPlace] = useState<PlaceResult | null>(null);
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [hasOpenedCart, setHasOpenedCart] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [hasOpenedSearch, setHasOpenedSearch] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckedUserId, setAdminCheckedUserId] = useState<string | null>(null);
  const [adminCheckIssue, setAdminCheckIssue] = useState(false);
  const [syncIssue, setSyncIssue] = useState(false);
  const [syncLoading, setSyncLoading] = useState(() => dataService.isBackendEnabled() && Boolean(supabase));
  const [, setSyncReady] = useState(false);
  const [retryToken, setRetryToken] = useState(0);
  const unreadMessagesCount = useUnreadMessagesCount(user?.id);

  const {
    coords: userCoords,
    status: geoStatus,
    errorMessage: geoError,
    requestLocation,
    clearLocation,
  } = useGeolocation();

  const addToast = useCallback(
    (message: string, variant: 'success' | 'info' | 'error' = 'success') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, message, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4500);
    },
    [],
  );

  const currentUserId = user?.id ?? null;
  const currentUserIdRef = useRef<string | null>(currentUserId);
  currentUserIdRef.current = currentUserId;
  const effectiveIsAdmin = adminVerifiedForUser(isAdmin, adminCheckedUserId, currentUserId);

  // Reset admin verification whenever signed-in user/session id changes.
  useEffect(() => {
    setIsAdmin(false);
    setAdminCheckedUserId(null);
    setAdminCheckIssue(false);
  }, [currentUserId]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    return dataService.subscribeNeighbors((nextNeighbors) => {
      setNeighbors(nextNeighbors);
    });
  }, []);

  useEffect(() => {
    return dataService.subscribeOpenTables((nextTables) => {
      setOpenTables(nextTables);
    });
  }, []);

  useEffect(() => {
    if (!dataService.isBackendEnabled() || !supabase) return;
    let cancelled = false;
    let pendingOnVisible = false;
    let pendingRealtime = new Set<dataService.PublicRealtimeTable>();
    let hydrationInFlight: Promise<void> | null = null;
    let hydrationSeq = 0;
    let lastHydrationStartedAt = 0;
    let hydrationQueued = false;
    let hydrationQueuedForce = false;
    let hydrationTrailingTimer: number | null = null;

    const isTabHidden = () =>
      typeof document !== 'undefined' && document.visibilityState === 'hidden';

    const force = retryToken > 0;

    const applySnapshot = (snapshot: dataService.SupabaseHydrationSnapshot) => {
      if (cancelled) return;
      setNeighbors(snapshot.neighbors);
      setOpenTables(snapshot.openTables);
      setJoinedTableIds(snapshot.joinedTableIds);
      setWaitlistTableIds(snapshot.waitlistTableIds);
      setSentRequests(snapshot.sentRequests);
      setIncomingRequests(snapshot.incomingRequests);
      setFavoritePersonIds(snapshot.favoritePersonIds);
      setFavoriteTableIds(snapshot.favoriteTableIds);
      setSavedPlaces(snapshot.savedPlaces);
      setBlockedIds(snapshot.blockedIds);
      setReports(snapshot.reports);
    };

    const hydrateFromSupabaseInner = async (opts: { force?: boolean } = {}): Promise<void> => {
      if (cancelled) return;
      if (isTabHidden() && !opts.force) {
        pendingOnVisible = true; // paused; resume on visibility
        return;
      }
      pendingOnVisible = false;
      const requestId = ++hydrationSeq;
      const userIdAtStart = currentUserIdRef.current;   // keyed session id for this hydration run
      if (!cancelled) setSyncLoading(true);
      try {
        const adminRequestId = hydrationSeq;
        const checkedUserId = userIdAtStart;
        void checkIsAdmin()
          .then((nextIsAdmin) => {
            if (cancelled || adminRequestId !== hydrationSeq) return;
            if (checkedUserId !== currentUserIdRef.current) return; // session/user changed; newer check wins
            setIsAdmin(nextIsAdmin);
            // Only a completed check for this user can unlock admin; errors preserve safe last-known only if id unchanged.
            setAdminCheckedUserId(nextIsAdmin && checkedUserId ? checkedUserId : null);
            if (!nextIsAdmin) setIsAdmin(false);
            setAdminCheckIssue(false);
          })
          .catch(() => {
            // Timeout / backend error != proven non-admin.
            // Keep previously verified admin only for the same user; never transfer across ids.
            if (!cancelled && adminRequestId === hydrationSeq) {
              setSyncIssue(true);
              setAdminCheckIssue(true);
            }
          });

        const snapshot = await dataService.syncAllFromSupabase({ force: Boolean(opts.force) || force });
        if (cancelled || requestId !== hydrationSeq) return; // stale request; newer hydration wins
        if (userIdAtStart !== currentUserIdRef.current) return; // signed-in user changed; newer session wins
        if (snapshot) applySnapshot(snapshot);
        if (!cancelled && requestId === hydrationSeq) {
          setSyncIssue(false);
          setSyncReady(true);
        }
      } catch (error) {
        if (cancelled || requestId !== hydrationSeq) return;
        if (userIdAtStart !== currentUserIdRef.current) return; // old session failure ignored
        console.warn('[Supabase] Hydration failed, showing retry; cached state kept:', error);
        if (!cancelled) setSyncIssue(true);
      } finally {
        if (!cancelled && requestId === hydrationSeq) setSyncLoading(false);
      }
    };

    const hydrateFromSupabase = (opts: { force?: boolean } = {}): Promise<void> => {
      if (cancelled) return Promise.resolve();

      // Coalesce concurrent calls; queue trailing reload for session/screen changes.
      if (hydrationInFlight) {
        hydrationQueued = true;
        hydrationQueuedForce = hydrationQueuedForce || Boolean(opts.force);
        return hydrationInFlight;
      }

      // A single scheduled trailing run can serve any later request; it reads
      // current user/session + latest app state when it starts.
      if (hydrationTrailingTimer !== null) {
        // reschedule only if explicitly forced; otherwise leave scheduled run.
        if (opts.force) {
          window.clearTimeout(hydrationTrailingTimer);
          hydrationTrailingTimer = window.setTimeout(() => {
            hydrationTrailingTimer = null;
            if (!cancelled) void hydrateFromSupabase({ force: true });
          }, 0);
        }
        return Promise.resolve();
      }

      // ~500ms throttle for incidental calls; explicit force bypasses.
      if (!opts.force && Date.now() - lastHydrationStartedAt < 500) {
        const elapsed = Date.now() - lastHydrationStartedAt;
        if (hydrationTrailingTimer !== null) window.clearTimeout(hydrationTrailingTimer);
        const delay = Math.max(0, 500 - elapsed);
        hydrationTrailingTimer = window.setTimeout(() => {
          hydrationTrailingTimer = null;
          if (!cancelled) void hydrateFromSupabase({ force: Boolean(opts.force) });
        }, delay);
        return Promise.resolve();
      }
      lastHydrationStartedAt = Date.now();

      let promise!: Promise<void>;
      promise = hydrateFromSupabaseInner(opts).finally(() => {
        hydrationInFlight = null;
        if (!cancelled && hydrationQueued) {
          hydrationQueued = false;
          const queuedForce = hydrationQueuedForce || Boolean(opts.force);
          hydrationQueuedForce = false;
          // Schedule trailing reload; don't let ~500ms throttle DROP queued work.
          if (hydrationTrailingTimer !== null) window.clearTimeout(hydrationTrailingTimer);
          const elapsed = Date.now() - lastHydrationStartedAt;
          const delay = queuedForce ? 0 : Math.max(0, 500 - elapsed);
          hydrationTrailingTimer = window.setTimeout(() => {
            hydrationTrailingTimer = null;
            if (!cancelled) void hydrateFromSupabase({ force: queuedForce });
          }, delay);
        }
      });
      hydrationInFlight = promise;
      return promise;
    };

    const refetchRealtimeTable = async (table: dataService.PublicRealtimeTable) => {
      if (cancelled) return;
      if (isTabHidden()) {
        pendingRealtime.add(table);
        return;
      }
      try {
        const snapshot = await dataService.syncAllFromSupabase({ onlyTable: table, force: true });
        if (cancelled || !snapshot) return;
        switch (table) {
          case 'neighbors':
            setNeighbors(snapshot.neighbors);
            break;
          case 'open_tables':
            setOpenTables(snapshot.openTables);
            break;
          case 'table_rsvps':
            setJoinedTableIds(snapshot.joinedTableIds);
            setWaitlistTableIds(snapshot.waitlistTableIds);
            break;
          case 'meetup_requests':
            setSentRequests(snapshot.sentRequests);
            setIncomingRequests(snapshot.incomingRequests);
            break;
        }
        if (!cancelled) setSyncIssue(false);
      } catch {
        if (!cancelled) setSyncIssue(true);
      }
    };

    void hydrateFromSupabase();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (cancelled) return;
      if (!shouldRehydrateOnAuthChange(event)) return;
      void hydrateFromSupabase({ force: true });
    });

    const unsubscribeRealtime = dataService.subscribePublicRealtime((table) => {
      if (cancelled) return;
      if (!table) {
        void hydrateFromSupabase({ force: true });
        return;
      }
      void refetchRealtimeTable(table);
    });

    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      if (pendingOnVisible) void hydrateFromSupabase();
      for (const table of pendingRealtime) void refetchRealtimeTable(table);
      pendingRealtime = new Set();
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    return () => {
      cancelled = true;
      if (hydrationTrailingTimer !== null) {
        window.clearTimeout(hydrationTrailingTimer);
        hydrationTrailingTimer = null;
      }
      subscription.unsubscribe();
      unsubscribeRealtime();
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [retryToken]);

  useEffect(() => {
    if (!user?.id) return;
    const pendingCode = getPendingInviteCode();
    if (!pendingCode) return;
    let cancelled = false;
    void redeemInviteCode(pendingCode, user.id)
      .then((res) => {
        if (cancelled) return;
        if (res.status === 'redeemed') {
          addToast(`Accepted ${res.creatorName}'s invite!`);
        }
      })
      .catch(() => {
        clearPendingInviteCode();
      });
    return () => {
      cancelled = true;
    };
  }, [addToast, user?.id]);

  useEffect(() => {
    if (dataService.isBackendEnabled()) return;
    return dataService.subscribeLocalDataChanges(() => {
      setNeighbors(dataService.getNeighbors());
      setOpenTables(dataService.getOpenTables());
      setJoinedTableIds(dataService.getJoinedTableIds());
      setWaitlistTableIds(dataService.getWaitlistTableIds());
      setSentRequests(dataService.getSentRequests());
      setIncomingRequests(dataService.getIncomingRequests());
      setFavoritePersonIds(dataService.getFavoritePersonIds());
      setFavoriteTableIds(dataService.getFavoriteTableIds());
      setSavedPlaces(dataService.getSavedPlaces());
      setBlockedIds(dataService.getBlockedNeighborIds());
      setReports(dataService.getReports());
    });
  }, []);

  useEffect(() => {
    const syncOnRetentionUpdate = () => {
      if (dataService.isBackendEnabled() && supabase) {
        // Scoped per-table refetch, not full re-sync.
        void dataService
          .syncAllFromSupabase({ onlyTable: 'table_rsvps', force: true })
          .then((snapshot) => {
            if (!snapshot) return;
            setJoinedTableIds(snapshot.joinedTableIds);
            setWaitlistTableIds(snapshot.waitlistTableIds);
          })
          .catch(() => {})
          .then(() => dataService.syncAllFromSupabase({ onlyTable: 'open_tables', force: true }))
          .then((snapshot) => {
            if (!snapshot) return;
            setOpenTables(snapshot.openTables);
          })
          .catch(() => {});
      } else {
        setJoinedTableIds(dataService.getJoinedTableIds());
        setWaitlistTableIds(dataService.getWaitlistTableIds());
      }
    };
    window.addEventListener(RETENTION_UPDATED_EVENT, syncOnRetentionUpdate);
    return () => window.removeEventListener(RETENTION_UPDATED_EVENT, syncOnRetentionUpdate);
  }, []);

  useEffect(() => {
    loadGtmIfConsented();
    return installGlobalTactileFeedback();
  }, []);

  useEffect(() => {
    setIsPostModalOpen(false);
    setIsCartOpen(false);
    setIsSearchOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (location.pathname.startsWith('/admin')) return;
        e.preventDefault();
        setIsCartOpen(false);
        setHasOpenedSearch(true);
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [location.pathname]);

  useEffect(() => {
    const pathname = location.pathname;
    let title = 'ThirdPlace Kenya · Neighborhood Meetups for Coffee, Chai & Walks';
    let description =
      'Kenyan neighborhood meetup directory for coffee, chai, walks, and real-world hangouts across Nairobi, Mombasa, and Kisumu.';

    if (pathname === '/browse') {
      title = 'ThirdPlace Kenya · Browse People & Meetups';
      description = 'Filter neighbors by neighborhood, interest, and today’s availability to meet up in person.';
    } else if (pathname === '/free-today') {
      title = 'Free Today · ThirdPlace Kenya';
      description = 'See neighbors and open tables free to meet today across Nairobi, Mombasa, and Kisumu.';
    } else if (pathname.startsWith('/activities/')) {
      const slug = pathname.replace('/activities/', '');
      const activity = getActivityBySlug(slug);
      if (activity) {
        title = `${activity.label} · ThirdPlace Kenya`;
        description = activity.subtitle;
      } else {
        title = 'Activity Guide Not Found · ThirdPlace Kenya';
      }
    } else if (pathname === '/cities') {
      title = 'Cities & Neighborhoods · ThirdPlace Kenya';
      description = 'Explore Kenyan neighborhood meetup chapters in Kilimani, Westlands, Lavington, Karen, Nyali, and Kisumu.';
    } else if (pathname.startsWith('/cities/')) {
      const slug = pathname.replace('/cities/', '');
      const cityGuide = getCityGuideBySlug(slug);
      if (cityGuide) {
        title = `${cityGuide.menuLabel} · ThirdPlace Kenya`;
        description = cityGuide.tagline;
      } else {
        title = 'Neighborhood Not Found · ThirdPlace Kenya';
      }
    } else if (pathname === '/tables') {
      title = 'ThirdPlace Kenya · Open Tables & Places to Visit';
      description = 'Explore friendly Kenyan cafes, forest trails, markets, and open tables welcoming newcomers this week.';
    } else if (pathname.startsWith('/tables/')) {
      const tableId = pathname.replace('/tables/', '');
      const table = openTables.find((t) => t.id === tableId && t.status !== 'cancelled');
      if (table) {
        title = `${table.placeName} · ${table.title} · ThirdPlace Kenya`;
        description = table.whyVisit;
      } else {
        title = 'Open Table Not Found · ThirdPlace Kenya';
      }
    } else if (pathname.startsWith('/people/') || pathname.startsWith('/neighbors/')) {
      const personId = pathname.replace(/^\/(people|neighbors)\//, '');
      const person = neighbors.find((n) => n.id === personId && (n.status === 'active' || n.isOwnPost));
      if (person) {
        title = `${person.name} (${person.neighborhood}) · ThirdPlace Kenya`;
        description = person.cardBio;
      } else {
        title = 'Neighbor Not Found · ThirdPlace Kenya';
      }
    } else if (pathname === '/post') {
      title = 'Post Your Details · ThirdPlace Kenya';
      description = 'Share when you are free for Kenyan coffee, chai, forest walks, or board games.';
    } else if (pathname === '/me') {
      title = 'My Activity · ThirdPlace Kenya';
      description = 'View meetup requests sent, open tables joined, and neighbor cards you posted.';
    } else if (pathname === '/settings') {
      title = 'Notification Settings · ThirdPlace Kenya';
      description = 'Manage email digest cadence, quiet hours, notifications, and followed neighborhoods or hosts.';
    } else if (pathname === '/privacy') {
      title = 'Privacy Policy · ThirdPlace Kenya';
      description = 'How ThirdPlace Kenya handles personal data, contacts, messages, profiles, and safety information.';
    } else if (pathname === '/terms') {
      title = 'Terms & Conditions · ThirdPlace Kenya';
      description = 'Service + user responsibilities + content + availability + legal terms for ThirdPlace Kenya.';
    } else if (pathname === '/safety') {
      title = 'Safety Policy · ThirdPlace Kenya';
      description = 'Meet safely, consent + boundaries + report + block + real public meetups + emergency contacts.';
    } else if (pathname === '/about') {
      title = 'About ThirdPlace Kenya';
      description = 'Real neighbors + real meetups; community directory + meetup helper for Kenyan communities.';
    } else if (pathname === '/contact') {
      title = 'Contact + Support · ThirdPlace Kenya';
      description = 'Contact + support + safety + privacy + data-deletion + content corrections for ThirdPlace Kenya.';
    } else if (pathname === '/sitemap') {
      title = 'Sitemap · ThirdPlace Kenya';
      description = 'Full site index of ThirdPlace Kenya meetup guides, neighborhood chapters, open tables, and policy pages.';
    } else if (pathname.startsWith('/admin')) {
      title = 'Admin Dashboard · ThirdPlace Kenya';
      description = 'Moderation and directory operations console for ThirdPlace Kenya.';
    } else if (pathname === '/signin' || pathname === '/login') {
      title = 'Sign In · ThirdPlace Kenya';
      description = 'Sign in to your ThirdPlace Kenya account.';
    } else if (pathname === '/signup') {
      title = 'Create Account · ThirdPlace Kenya';
      description = 'Create your ThirdPlace Kenya account.';
    } else if (
      pathname === '/forgot-password' ||
      pathname === '/reset-password' ||
      pathname === '/auth/callback'
    ) {
      title = 'Reset Password · ThirdPlace Kenya';
      description = 'Reset your ThirdPlace Kenya account password.';
    } else if (pathname.startsWith('/invite/')) {
      title = 'Neighbor Invitation · ThirdPlace Kenya';
      description = 'You have been invited to join ThirdPlace Kenya for local meetups and open tables.';
    } else if (pathname !== '/') {
      title = 'Page Not Found · ThirdPlace Kenya';
      description = 'The page you requested could not be found on ThirdPlace Kenya.';
    }

    document.title = title;
    document.documentElement.lang = 'en';
    const setMeta = (selector: string, content: string) => {
      const el = document.querySelector<HTMLMetaElement>(selector);
      if (el) el.setAttribute('content', content);
    };
    const origin =
      configuredSiteUrl || (typeof window !== 'undefined' ? window.location.origin : '');
    setMeta('meta[name="description"]', description);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', description);
    setMeta('meta[name="twitter:title"]', title);
    setMeta('meta[name="twitter:description"]', description);
    setMeta('meta[property="og:image:width"]', '1200');
    setMeta('meta[property="og:image:height"]', '670');
    if (origin) {
      const pageUrl = `${origin}${pathname}`;
      const socialImage = `${origin}/og-image.jpg`;
      setMeta('meta[property="og:image"]', socialImage);
      setMeta('meta[name="twitter:image"]', socialImage);
      setMeta('meta[property="og:url"]', pageUrl);

      let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.setAttribute('rel', 'canonical');
        document.head.appendChild(canonical);
      }
      canonical.setAttribute('href', pageUrl);
    }

    const existingRobots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const isNotFound = title.includes('Not Found');
    const isNoindexRoute =
      pathname.startsWith('/admin') ||
      pathname === '/me' ||
      pathname === '/post' ||
      pathname === '/settings' ||
      pathname === '/login' ||
      pathname === '/signin' ||
      pathname === '/signup' ||
      pathname === '/forgot-password' ||
      pathname === '/reset-password' ||
      pathname === '/auth/callback' ||
      pathname === '/setup' ||
      pathname.startsWith('/invite/');
    if (isNoindexRoute || isNotFound) {
      if (existingRobots) {
        existingRobots.setAttribute('content', 'noindex,nofollow');
      } else {
        const robotsMeta = document.createElement('meta');
        robotsMeta.setAttribute('name', 'robots');
        robotsMeta.setAttribute('content', 'noindex,nofollow');
        document.head.appendChild(robotsMeta);
      }
    } else if (existingRobots) {
      existingRobots.remove();
    }
  }, [location.pathname, neighbors, openTables]);

  const navigateHome = () => {
    setIsPostModalOpen(false);
    navigate('/');
  };

  const navigateBrowse = (neighborhood = 'all', topic?: string, freeToday?: boolean) => {
    setIsPostModalOpen(false);
    const params = new URLSearchParams();
    if (neighborhood && neighborhood !== 'all') params.set('neighborhood', neighborhood);
    if (topic && topic !== 'all') params.set('topic', topic);
    if (freeToday) params.set('free', '1');
    const qs = params.toString();
    navigate(qs ? `/browse?${qs}` : '/browse');
  };

  const navigateOpenTables = () => {
    setIsPostModalOpen(false);
    navigate('/tables');
  };

  const navigateTableDetail = (tableId: string) => {
    setIsPostModalOpen(false);
    navigate(`/tables/${tableId}`);
  };

  const navigateActivityGuide = (slug: string) => {
    setIsPostModalOpen(false);
    navigate(`/activities/${slug}`);
  };

  const navigateFreeToday = () => {
    setIsPostModalOpen(false);
    navigate('/free-today');
  };

  const navigateCities = () => {
    setIsPostModalOpen(false);
    navigate('/cities');
  };

  const navigateCityDetail = (slug: string) => {
    setIsPostModalOpen(false);
    navigate(`/cities/${slug}`);
  };

  const navigateMyDetails = () => {
    setIsPostModalOpen(false);
    navigate('/post');
  };

  const navigateActivity = () => {
    setIsPostModalOpen(false);
    navigate('/me');
  };

  const handleClickPostYourDetails = () => {
    if (location.pathname === '/browse') {
      setIsPostModalOpen(true);
    } else {
      navigateMyDetails();
    }
  };

  const handleSelectNeighbor = (person: Neighbor) => {
    navigate(`/people/${person.id}`);
  };

  const handleAddNeighbor = useCallback(
    async (newNeighbor: Neighbor): Promise<boolean> => {
      if (
        !requireAuth({
          actionLabel: 'publish your neighbor card',
          requireVerified: true,
          pendingAction: { type: 'add_neighbor', neighbor: newNeighbor },
        })
      ) {
        return false;
      }
      try {
        const nextNeighbors = await dataService.createNeighbor(newNeighbor);
        setNeighbors(nextNeighbors);
        addToast(`Published ${newNeighbor.name}'s card to ${newNeighbor.neighborhood}.`);
        return true;
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : 'Could not publish your neighbor card.',
          'error',
        );
        return false;
      }
    },
    [addToast, requireAuth],
  );

  const handleSendRequest = useCallback(
    async (request: MeetupRequest): Promise<boolean> => {
      const targetNeighbor = neighbors.find((n) => n.id === request.personId);
      if (
        targetNeighbor?.isOwnPost ||
        (user?.id && targetNeighbor?.userId && targetNeighbor.userId === user.id)
      ) {
        addToast('You cannot send a meetup request to your own card.', 'info');
        return false;
      }

      if (
        !requireAuth({
          actionLabel: 'send a meetup request',
          requireVerified: true,
          pendingAction: { type: 'send_request', request },
        })
      ) {
        return false;
      }

      try {
        const nextSent = await dataService.sendMeetupRequest(request);
        setSentRequests(nextSent);
        addToast(`Meetup request sent to ${request.personName}.`);
        return true;
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : 'Could not send your meetup request.',
          'error',
        );
        return false;
      }
    },
    [addToast, neighbors, requireAuth, user?.id],
  );

  const handleCancelRequest = useCallback(
    async (requestId: string): Promise<boolean> => {
      if (
        !requireAuth({
          actionLabel: 'cancel this meetup request',
          pendingAction: { type: 'cancel_request', requestId },
        })
      ) {
        return false;
      }
      try {
        const nextSent = await dataService.cancelMeetupRequest(requestId);
        setSentRequests(nextSent);
        addToast('Meetup request cancelled.', 'info');
        return true;
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : 'Could not cancel this request.',
          'error',
        );
        return false;
      }
    },
    [addToast, requireAuth],
  );

  const handleRespondRequest = useCallback(
    async (requestId: string, decision: 'accepted' | 'declined'): Promise<boolean> => {
      if (
        !requireAuth({
          actionLabel: 'respond to this meetup request',
          requireVerified: true,
          pendingAction: { type: 'respond_request', requestId, decision },
        })
      ) {
        return false;
      }
      try {
        const nextIncoming = await dataService.respondToMeetupRequest(requestId, decision);
        setIncomingRequests(nextIncoming);
        setSentRequests(dataService.getSentRequests());
        addToast(
          decision === 'accepted'
            ? 'Request accepted. Your private contact details are now shared with them.'
            : 'Meetup request declined.',
          decision === 'accepted' ? 'success' : 'info',
        );
        return true;
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : 'Could not update this meetup request.',
          'error',
        );
        return false;
      }
    },
    [addToast, requireAuth],
  );

  const registerRecreatedTables = useCallback((incoming: OpenTable[]) => {
    if (incoming.length === 0) return;
    setRecreatedTables((prev) => {
      const nextMap = new Map<string, OpenTable>();
      for (const item of prev) nextMap.set(item.id, item);
      let changed = false;
      for (const item of incoming) {
        if (!nextMap.has(item.id)) {
          nextMap.set(item.id, item);
          changed = true;
        }
      }
      if (!changed) return prev;
      const merged = Array.from(nextMap.values()).slice(-60);
      if (typeof window !== 'undefined') {
        const serialized = JSON.stringify(merged);
        try {
          window.localStorage.setItem(STORAGE_KEYS.recreatedTables, serialized);
        } catch {
          // ignore storage quota errors
        }
        try {
          window.sessionStorage.setItem(STORAGE_KEYS.recreatedTables, serialized);
        } catch {
          // ignore storage quota errors
        }
      }
      return merged;
    });
  }, []);

  const allCombinedOpenTables = useMemo(
    () => mergeTablesWithNearbyRecreated(openTables, recreatedTables),
    [openTables, recreatedTables],
  );

  const ensureRecreatedTablePersistedIfNeeded = useCallback(
    async (tableId: string) => {
      if (!dataService.isBackendEnabled() || !isRecreatedNearbyTableId(tableId)) return;
      if (openTables.some((t) => t.id === tableId)) return;
      const recreated = recreatedTables.find((t) => t.id === tableId);
      if (!recreated) return;
      const persisted = await dataService.createOpenTable(recreated);
      setOpenTables(persisted);
    },
    [openTables, recreatedTables],
  );

  const handleToggleJoinTable = useCallback(
    async (tableId: string): Promise<boolean> => {
      const table = allCombinedOpenTables.find((t) => t.id === tableId);
      if (table && isOsmSuggestedPlace(table)) {
        if (
          !requireAuth({
            actionLabel: 'save this place',
            pendingAction: { type: 'toggle_favorite_table', tableId },
          })
        ) {
          return false;
        }
        try {
          if (!favoriteTableIds.includes(tableId)) {
            await ensureRecreatedTablePersistedIfNeeded(tableId);
          }
          const { ids, isFavorite } = await dataService.toggleFavoriteTable(tableId);
          setFavoriteTableIds(ids);
          addToast(
            isFavorite
              ? `Saved ${table.placeName} to My activity.`
              : `Removed ${table.placeName} from saved.`,
            isFavorite ? 'success' : 'info',
          );
          return true;
        } catch (err) {
          addToast(
            err instanceof Error ? err.message : 'Could not update saved places.',
            'error',
          );
          return false;
        }
      }
      if (table?.isOwnTable) {
        addToast("You're hosting this table, so your spot is already saved.", 'info');
        return false;
      }
      if (
        !requireAuth({
          actionLabel: 'save a seat at this open table',
          pendingAction: { type: 'toggle_join_table', tableId },
        })
      ) {
        return false;
      }
      try {
        await ensureRecreatedTablePersistedIfNeeded(tableId);
        const { ids, joined, waitlisted } = await dataService.toggleJoinTable(tableId);
        setJoinedTableIds(ids);
        setWaitlistTableIds(dataService.getWaitlistTableIds());
        if (table) {
          if (waitlisted) {
            addToast(
              `This table just filled up. You're on the waitlist for ${table.placeName}.`,
              'info',
            );
          } else {
            addToast(
              joined ? `Seat saved at ${table.placeName}.` : `Left ${table.placeName} table.`,
              joined ? 'success' : 'info',
            );
          }
        }
        return true;
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : 'Could not update your seat.',
          'error',
        );
        return false;
      }
    },
    [addToast, allCombinedOpenTables, ensureRecreatedTablePersistedIfNeeded, favoriteTableIds, requireAuth],
  );

  const handleToggleWaitlistTable = useCallback(
    async (tableId: string): Promise<boolean> => {
      const table = allCombinedOpenTables.find((t) => t.id === tableId);
      if (table && isOsmSuggestedPlace(table)) {
        return handleToggleJoinTable(tableId);
      }
      if (table?.isOwnTable) {
        addToast("You're hosting this table, so you don't need the waitlist.", 'info');
        return false;
      }
      if (
        !requireAuth({
          actionLabel: 'update your waitlist status',
          pendingAction: { type: 'toggle_waitlist_table', tableId },
        })
      ) {
        return false;
      }
      try {
        await ensureRecreatedTablePersistedIfNeeded(tableId);
        const { ids, waitlisted } = await dataService.toggleWaitlistTable(tableId);
        setWaitlistTableIds(ids);
        if (table) {
          addToast(
            waitlisted
              ? `Added to waitlist for ${table.placeName}.`
              : `Removed from waitlist for ${table.placeName}.`,
            waitlisted ? 'success' : 'info',
          );
        }
        return true;
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : 'Could not update waitlist.',
          'error',
        );
        return false;
      }
    },
    [addToast, allCombinedOpenTables, ensureRecreatedTablePersistedIfNeeded, handleToggleJoinTable, requireAuth],
  );

  const handleToggleFavoritePerson = useCallback(
    async (personId: string): Promise<boolean> => {
      if (
        !requireAuth({
          actionLabel: 'save this neighbor',
          pendingAction: { type: 'toggle_favorite_person', personId },
        })
      ) {
        return false;
      }
      try {
        const person = neighbors.find((n) => n.id === personId);
        const { ids, isFavorite } = await dataService.toggleFavoritePerson(personId);
        setFavoritePersonIds(ids);
        if (person) {
          addToast(
            isFavorite
              ? `Saved ${person.name} to My activity.`
              : `Removed ${person.name} from saved.`,
            isFavorite ? 'success' : 'info',
          );
        }
        return true;
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : 'Could not update saved neighbors.',
          'error',
        );
        return false;
      }
    },
    [addToast, neighbors, requireAuth],
  );

  const handleToggleFavoriteTable = useCallback(
    async (tableId: string): Promise<boolean> => {
      if (
        !requireAuth({
          actionLabel: 'save this open table',
          pendingAction: { type: 'toggle_favorite_table', tableId },
        })
      ) {
        return false;
      }
      try {
        const table = allCombinedOpenTables.find((t) => t.id === tableId);
        if (!favoriteTableIds.includes(tableId)) {
          await ensureRecreatedTablePersistedIfNeeded(tableId);
        }
        const { ids, isFavorite } = await dataService.toggleFavoriteTable(tableId);
        setFavoriteTableIds(ids);
        if (table) {
          addToast(
            isFavorite
              ? `Saved ${table.placeName} to My activity.`
              : `Removed ${table.placeName} from saved.`,
            isFavorite ? 'success' : 'info',
          );
        }
        return true;
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : 'Could not update saved tables.',
          'error',
        );
        return false;
      }
    },
    [addToast, allCombinedOpenTables, ensureRecreatedTablePersistedIfNeeded, favoriteTableIds, requireAuth],
  );

  const handleBlockPerson = useCallback(
    async (personId: string, personName: string): Promise<boolean> => {
      if (
        !requireAuth({
          actionLabel: 'block this neighbor',
          pendingAction: { type: 'block_person', personId, personName },
        })
      ) {
        return false;
      }
      try {
        setBlockedIds(await dataService.blockNeighbor(personId));
        addToast(`${personName} was blocked and hidden from your directory.`, 'info');
        return true;
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : 'Could not block neighbor.',
          'error',
        );
        return false;
      }
    },
    [addToast, requireAuth],
  );

  const handleUnblockPerson = useCallback(
    async (personId: string, personName: string): Promise<boolean> => {
      if (
        !requireAuth({
          actionLabel: 'unblock this neighbor',
          pendingAction: { type: 'unblock_person', personId, personName },
        })
      ) {
        return false;
      }
      try {
        setBlockedIds(await dataService.unblockNeighbor(personId));
        addToast(`${personName} was unblocked.`);
        return true;
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : 'Could not unblock neighbor.',
          'error',
        );
        return false;
      }
    },
    [addToast, requireAuth],
  );

  const handleReportPerson = useCallback(
    async (
      personId: string,
      personName: string,
      reason: string,
      note: string,
      alsoBlock: boolean,
    ): Promise<boolean> => {
      if (
        !requireAuth({
          actionLabel: 'submit a safety report',
          pendingAction: {
            type: 'report_person',
            personId,
            personName,
            reason,
            note,
            alsoBlock,
          },
        })
      ) {
        return false;
      }
      try {
        const result = await dataService.submitReport(
          {
            personId,
            personName,
            reason,
            note,
          },
          alsoBlock,
        );
        setReports(result.reports);
        setBlockedIds(result.blockedIds);
        addToast(
          alsoBlock
            ? `Report saved (${result.reports.length}) and ${personName} was blocked.`
            : `Thank you. Your report about ${personName} has been submitted.`,
          'info',
        );
        return true;
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : 'Could not submit safety report.',
          'error',
        );
        return false;
      }
    },
    [addToast, requireAuth],
  );

  const handleAddTable = useCallback(
    async (newTable: OpenTable): Promise<boolean> => {
      if (
        !requireAuth({
          actionLabel: 'publish an open table',
          requireVerified: true,
          pendingAction: { type: 'add_table', table: newTable },
        })
      ) {
        return false;
      }
      try {
        const updatedTables = await dataService.createOpenTable(newTable);
        const { ids } = await dataService.toggleJoinTable(newTable.id);
        setOpenTables(updatedTables);
        setJoinedTableIds(ids);
        addToast(`Published open table at ${newTable.placeName}.`);
        return true;
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : 'Could not publish open table.',
          'error',
        );
        return false;
      }
    },
    [addToast, requireAuth],
  );

  const handleUpdateOwnPost = useCallback(
    async (
      personId: string,
      updates: Partial<Neighbor>,
      customToast?: string,
    ): Promise<boolean> => {
      if (
        !requireAuth({
          actionLabel: 'update your neighbor card',
          pendingAction: { type: 'update_own_post', personId, updates },
        })
      ) {
        return false;
      }
      try {
        setNeighbors(await dataService.updateNeighbor(personId, updates));
        addToast(customToast || 'Saved changes to your neighbor card.');
        return true;
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : 'Could not update your neighbor card.',
          'error',
        );
        return false;
      }
    },
    [addToast, requireAuth],
  );

  const handleTogglePauseOwnPost = useCallback(
    async (person: Neighbor): Promise<boolean> => {
      const nextStatus = person.status === 'paused' ? 'active' : 'paused';
      return handleUpdateOwnPost(
        person.id,
        { status: nextStatus },
        nextStatus === 'paused'
          ? 'Your neighbor card is paused and hidden from the directory.'
          : 'Your neighbor card is live in the directory again.',
      );
    },
    [handleUpdateOwnPost],
  );

  const handleDeleteOwnPost = useCallback(
    async (personId: string): Promise<boolean> => {
      if (
        !requireAuth({
          actionLabel: 'remove your neighbor card',
          pendingAction: { type: 'delete_own_post', personId },
        })
      ) {
        return false;
      }
      try {
        setNeighbors(await dataService.deleteNeighbor(personId));
        setSentRequests(dataService.getSentRequests());
        setIncomingRequests(dataService.getIncomingRequests());
        addToast(
          'Your neighbor card was removed and open requests were politely closed.',
          'info',
        );
        return true;
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : 'Could not remove your neighbor card.',
          'error',
        );
        return false;
      }
    },
    [addToast, requireAuth],
  );

  const handleToggleSavePlace = useCallback(
    async (place: PlaceResult): Promise<boolean> => {
      if (
        !requireAuth({
          actionLabel: 'save this place',
          pendingAction: { type: 'toggle_save_place', place },
        })
      ) {
        return false;
      }
      try {
        const { places, saved } = await dataService.toggleSavePlace(place);
        setSavedPlaces(places);
        addToast(
          saved
            ? `Saved ${place.name} to My activity.`
            : `Removed ${place.name} from saved places.`,
          saved ? 'success' : 'info',
        );
        return true;
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : 'Could not update saved places.',
          'error',
        );
        return false;
      }
    },
    [addToast, requireAuth],
  );

  const handleReportPlace = useCallback(
    async (input: PlaceReportInput): Promise<boolean> => {
      if (
        !requireAuth({
          actionLabel: 'report an inaccurate map place',
          pendingAction: { type: 'report_place', report: input },
        })
      ) {
        return false;
      }
      try {
        await dataService.submitPlaceReport(input);
        addToast(t('places.reportSubmitted'), 'info');
        return true;
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : 'Could not submit place report.',
          'error',
        );
        return false;
      }
    },
    [addToast, requireAuth, t],
  );

  const handleRequireHostAuth = useCallback(
    (place: PlaceResult): boolean => {
      return requireAuth({
        actionLabel: 'host an open table at this place',
        requireVerified: true,
        pendingAction: { type: 'host_at_place', place },
      });
    },
    [requireAuth],
  );

  const handleHostAtPlaceFromElsewhere = useCallback(
    (place: PlaceResult) => {
      if (!handleRequireHostAuth(place)) return;
      setExternalHostPlace(place);
      navigate('/tables');
    },
    [handleRequireHostAuth, navigate],
  );

  const handleClearCart = useCallback(async () => {
    if (
      !requireAuth({
        actionLabel: 'clear your saved plans',
        pendingAction: { type: 'clear_cart' },
      })
    ) {
      return;
    }
    try {
      await Promise.all([
        ...favoritePersonIds.map((id) => dataService.toggleFavoritePerson(id)),
        ...favoriteTableIds.map((id) => dataService.toggleFavoriteTable(id)),
        ...joinedTableIds.map((id) => dataService.toggleJoinTable(id)),
        ...waitlistTableIds.map((id) => dataService.toggleWaitlistTable(id)),
        ...sentRequests
          .filter((r) => r.status === 'pending')
          .map((req) => dataService.cancelMeetupRequest(req.id)),
      ]);
      setFavoritePersonIds([]);
      setFavoriteTableIds([]);
      setJoinedTableIds([]);
      setWaitlistTableIds([]);
      setSentRequests(dataService.getSentRequests());
      addToast('Cleared all selections from your meetup bag.', 'info');
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : 'Could not clear all selections.',
        'error',
      );
    }
  }, [
    addToast,
    favoritePersonIds,
    favoriteTableIds,
    joinedTableIds,
    requireAuth,
    sentRequests,
    waitlistTableIds,
  ]);

  useEffect(() => {
    if (!session) return;
    if (
      location.pathname === '/login' ||
      location.pathname === '/signin' ||
      location.pathname === '/signup' ||
      location.pathname === '/forgot-password' ||
      location.pathname === '/reset-password' ||
      location.pathname === '/auth/callback'
    ) {
      return;
    }
    const stored = peekPendingAction();
    if (!stored) return;

    const needsVerified =
      stored.action.type === 'send_request' ||
      stored.action.type === 'add_neighbor' ||
      stored.action.type === 'add_table' ||
      stored.action.type === 'host_at_place' ||
      stored.action.type === 'respond_request';

    if (needsVerified && !isEmailVerified) {
      requireAuth({
        actionLabel: 'complete this action',
        requireVerified: true,
        pendingAction: stored.action,
      });
      return;
    }

    const action = consumePendingAction();
    if (!action) return;

    switch (action.type) {
      case 'send_request':
        void handleSendRequest(action.request);
        break;
      case 'toggle_join_table':
        void handleToggleJoinTable(action.tableId);
        break;
      case 'toggle_waitlist_table':
        void handleToggleWaitlistTable(action.tableId);
        break;
      case 'toggle_favorite_person':
        void handleToggleFavoritePerson(action.personId);
        break;
      case 'toggle_favorite_table':
        void handleToggleFavoriteTable(action.tableId);
        break;
      case 'toggle_save_place':
        void handleToggleSavePlace(action.place);
        break;
      case 'host_at_place':
        setExternalHostPlace(action.place);
        navigate('/tables');
        break;
      case 'report_place':
        void handleReportPlace(action.report);
        break;
      case 'add_neighbor':
        void handleAddNeighbor(action.neighbor);
        break;
      case 'add_table':
        void handleAddTable(action.table);
        break;
      case 'update_own_post':
        void handleUpdateOwnPost(action.personId, action.updates);
        break;
      case 'delete_own_post':
        void handleDeleteOwnPost(action.personId);
        break;
      case 'block_person':
        void handleBlockPerson(action.personId, action.personName);
        break;
      case 'unblock_person':
        void handleUnblockPerson(action.personId, action.personName);
        break;
      case 'report_person':
        void handleReportPerson(
          action.personId,
          action.personName,
          action.reason,
          action.note,
          action.alsoBlock,
        );
        break;
      case 'respond_request':
        void handleRespondRequest(action.requestId, action.decision);
        break;
      case 'cancel_request':
        void handleCancelRequest(action.requestId);
        break;
      case 'clear_cart':
        void handleClearCart();
        break;
    }
  }, [
    consumePendingAction,
    handleAddNeighbor,
    handleAddTable,
    handleBlockPerson,
    handleCancelRequest,
    handleClearCart,
    handleDeleteOwnPost,
    handleReportPerson,
    handleReportPlace,
    handleRespondRequest,
    handleSendRequest,
    handleToggleFavoritePerson,
    handleToggleFavoriteTable,
    handleToggleJoinTable,
    handleToggleSavePlace,
    handleToggleWaitlistTable,
    handleUnblockPerson,
    handleUpdateOwnPost,
    isEmailVerified,
    location.pathname,
    navigate,
    peekPendingAction,
    requireAuth,
    session,
  ]);

  const visibleNeighbors = useMemo(
    () =>
      neighbors.filter(
        (n) =>
          n.status === 'active' &&
          !blockedIds.includes(n.id) &&
          (!isPrivateHomeNeighbor(n) || n.isOwnPost),
      ),
    [blockedIds, neighbors],
  );
  const allTablesForDetail = useMemo(
    () =>
      allCombinedOpenTables
        .map((t) => withFreshTableStatus(t))
        .filter((t) => !isNonVenuePlaceholder(t.placeName)),
    [allCombinedOpenTables],
  );
  const visibleOpenTables = useMemo(
    () =>
      allTablesForDetail.filter(
        (t) =>
          t.status !== 'cancelled' &&
          t.status !== 'archived' &&
          !isTableEnded(t),
      ),
    [allTablesForDetail],
  );
  const selectedJoinedTables = visibleOpenTables.filter((table) =>
    joinedTableIds.includes(table.id),
  );
  const selectedWaitlistTables = visibleOpenTables.filter((table) =>
    waitlistTableIds.includes(table.id),
  );
  const selectedFavoriteTables = visibleOpenTables.filter((table) =>
    favoriteTableIds.includes(table.id),
  );
  const selectedFavoriteNeighbors = visibleNeighbors.filter((person) =>
    favoritePersonIds.includes(person.id),
  );
  const activeRequests = sentRequests.filter((req) => req.status !== 'cancelled');
  const incomingPendingCount = incomingRequests.filter((req) => req.status === 'pending').length;
  const cartCount =
    selectedJoinedTables.length +
    selectedWaitlistTables.length +
    selectedFavoriteTables.length +
    selectedFavoriteNeighbors.length +
    activeRequests.length;

  const isMobilePeopleScreen = location.pathname === '/browse';
  const isMobileMessagesScreen = location.pathname.startsWith('/me');
  const isMobileTablesScreen = location.pathname === '/tables';
  const isAdminRoute = location.pathname.startsWith('/admin');
  const ownProfilePath = useMemo(() => {
    const ownPost = neighbors.find((n) => n.isOwnPost);
    return ownPost ? `/people/${ownPost.id}` : '/post';
  }, [neighbors]);

  const retrySync = useCallback(() => {
    resetCircuitBreaker();
    setSyncIssue(false);
    setAdminCheckIssue(false);
    setRetryToken((v) => v + 1);
  }, []);

  const handleRefreshAll = useCallback(async () => {
    resetCircuitBreaker();
    setSyncIssue(false);
    setAdminCheckIssue(false);

    if (dataService.isBackendEnabled()) {
      setRetryToken((v) => v + 1);
    } else {
      setNeighbors(dataService.getNeighbors());
      setOpenTables(mergeTablesWithNearbyRecreated(dataService.getOpenTables(), readStoredRecreatedTables()));
      setJoinedTableIds(dataService.getJoinedTableIds());
      setWaitlistTableIds(dataService.getWaitlistTableIds());
      setSentRequests(dataService.getSentRequests());
      setIncomingRequests(dataService.getIncomingRequests());
      setFavoritePersonIds(dataService.getFavoritePersonIds());
      setFavoriteTableIds(dataService.getFavoriteTableIds());
      setSavedPlaces(dataService.getSavedPlaces());
      setBlockedIds(dataService.getBlockedNeighborIds());
      setReports(dataService.getReports());
    }

    emitMessagesUpdated();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(RETENTION_UPDATED_EVENT));
    }

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        await reg?.update();
      } catch {
        // Ignore service worker update errors offline or in restricted browsers.
      }
    }
  }, []);

  if (shouldShowMaintenanceScreen) {
    return <MaintenanceScreen />;
  }

  const needsMobileNavClearance =
    !isAdminRoute && !isMobilePeopleScreen && !isMobileMessagesScreen;

  return (
    <GoogleMapsBridge>
    <div
      className={`min-h-dvh flex flex-col bg-light-surface text-light-on-surface overflow-x-clip ${
        needsMobileNavClearance
          ? 'pb-[calc(4.125rem+max(0.75rem,env(safe-area-inset-bottom)))] md:pb-0'
          : ''
      }`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-4 focus:py-2.5 focus:rounded-md focus:bg-light-primary focus:text-light-on-primary focus:shadow-lg font-label text-label-lg"
      >
        {t('common.skipToContent')}
      </a>
      {!isAdminRoute && (
        <Header
          hideOnMobile={isMobilePeopleScreen || isMobileMessagesScreen || isMobileTablesScreen}
          isAdmin={effectiveIsAdmin}
          cartCount={cartCount}
          incomingPendingCount={incomingPendingCount}
          unreadMessagesCount={unreadMessagesCount}
          onOpenCart={() => {
            setIsSearchOpen(false);
            setHasOpenedCart(true);
            setIsCartOpen(true);
          }}
          onOpenSearch={() => {
            setIsCartOpen(false);
            setHasOpenedSearch(true);
            setIsSearchOpen(true);
          }}
          onNavigateHome={navigateHome}
          onNavigateBrowse={navigateBrowse}
          onNavigateActivityGuide={navigateActivityGuide}
          onNavigateFreeToday={navigateFreeToday}
          onNavigateOpenTables={navigateOpenTables}
          onNavigateTableDetail={navigateTableDetail}
          onNavigateCities={navigateCities}
          onNavigateCityDetail={navigateCityDetail}
          onNavigateMyDetails={navigateMyDetails}
          onNavigateActivity={navigateActivity}
          onClickPostYourDetails={handleClickPostYourDetails}
        />
      )}

      {(syncIssue || adminCheckIssue) && !syncLoading ? (
        <div
          role="status"
          aria-live="polite"
          className="mx-auto max-w-[1280px] w-full px-gutter-md md:px-page-margin pt-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-4 py-3">
            <p className="font-body text-body-md text-light-on-surface-variant">
              {adminCheckIssue
                ? "Couldn't verify admin access. Retry."
                : 'Having trouble loading data. Please retry.'}
            </p>
            <button
              type="button"
              onClick={retrySync}
              className="min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      ) : null}

      <Suspense
        fallback={
          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin py-10 flex items-center justify-center font-body text-body-md text-light-on-surface-variant"
          >
            Loading page...
          </main>
        }
      >
        <Routes>
        <Route
          path="/"
          element={
            <HomePage
              neighbors={visibleNeighbors}
              openTables={visibleOpenTables}
              userCoords={userCoords}
              geoStatus={geoStatus}
              joinedTableIds={joinedTableIds}
              waitlistTableIds={waitlistTableIds}
              favoriteTableIds={favoriteTableIds}
              syncIssue={syncIssue}
              syncLoading={syncLoading}
              onRetrySync={retrySync}
              onRequestLocation={() => requestLocation({ silent: false })}
              onNavigateBrowse={navigateBrowse}
              onNavigateOpenTables={navigateOpenTables}
              onNavigatePost={navigateMyDetails}
              onSelectNeighbor={handleSelectNeighbor}
              onToggleJoinTable={handleToggleJoinTable}
              onToggleWaitlistTable={handleToggleWaitlistTable}
              onToggleFavoriteTable={handleToggleFavoriteTable}
              onRegisterRecreatedTables={registerRecreatedTables}
            />
          }
        />
        <Route
          path="/browse"
          element={
            <ProtectedRoute>
              <BrowseMeetups
                neighbors={visibleNeighbors}
                openTables={visibleOpenTables}
                syncIssue={syncIssue}
                syncLoading={syncLoading}
                onRetrySync={retrySync}
                userCoords={userCoords}
                geoStatus={geoStatus}
                geoError={geoError}
                favoritePersonIds={favoritePersonIds}
                onToggleFavoritePerson={handleToggleFavoritePerson}
                onRequestLocation={requestLocation}
                onClearLocation={clearLocation}
                isPostModalOpen={isPostModalOpen}
                onOpenPostModal={() => setIsPostModalOpen(true)}
                onClosePostModal={() => setIsPostModalOpen(false)}
                onAddNeighbor={handleAddNeighbor}
                onSelectNeighbor={handleSelectNeighbor}
                onSendRequest={handleSendRequest}
                onNotify={addToast}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/people/:id"
          element={
            <ProtectedRoute>
              <PersonDetailRoute
                neighbors={neighbors}
                userCoords={userCoords}
                favoritePersonIds={favoritePersonIds}
                blockedIds={blockedIds}
                sentRequests={sentRequests}
                onToggleFavoritePerson={handleToggleFavoritePerson}
                onBlockPerson={handleBlockPerson}
                onUnblockPerson={handleUnblockPerson}
                onReportPerson={handleReportPerson}
                onTogglePauseOwnPost={handleTogglePauseOwnPost}
                onDeleteOwnPost={handleDeleteOwnPost}
                onBack={() => navigateBrowse('all')}
                onSendRequest={handleSendRequest}
                onNotify={addToast}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/neighbors/:id"
          element={
            <ProtectedRoute>
              <PersonDetailRoute
                neighbors={neighbors}
                userCoords={userCoords}
                favoritePersonIds={favoritePersonIds}
                blockedIds={blockedIds}
                sentRequests={sentRequests}
                onToggleFavoritePerson={handleToggleFavoritePerson}
                onBlockPerson={handleBlockPerson}
                onUnblockPerson={handleUnblockPerson}
                onReportPerson={handleReportPerson}
                onTogglePauseOwnPost={handleTogglePauseOwnPost}
                onDeleteOwnPost={handleDeleteOwnPost}
                onBack={() => navigateBrowse('all')}
                onSendRequest={handleSendRequest}
                onNotify={addToast}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/tables"
          element={
            <OpenTablesPage
              tables={visibleOpenTables}
              joinedTableIds={joinedTableIds}
              waitlistTableIds={waitlistTableIds}
              favoriteTableIds={favoriteTableIds}
              savedPlaces={savedPlaces}
              userCoords={userCoords}
              geoStatus={geoStatus}
              geoError={geoError}
              onRequestLocation={requestLocation}
              onClearLocation={clearLocation}
              externalHostPlace={externalHostPlace}
              onClearExternalHostPlace={() => setExternalHostPlace(null)}
              onToggleJoinTable={handleToggleJoinTable}
              onToggleWaitlistTable={handleToggleWaitlistTable}
              onToggleFavoriteTable={handleToggleFavoriteTable}
              onAddTable={handleAddTable}
              onRegisterRecreatedTables={registerRecreatedTables}
              onToggleSavePlace={handleToggleSavePlace}
              onReportPlace={handleReportPlace}
              onRequireHostAuth={handleRequireHostAuth}
              syncIssue={syncIssue}
              syncLoading={syncLoading}
              onRetrySync={retrySync}
            />
          }
        />
        <Route
          path="/tables/:id"
          element={
            <TableDetailPage
              tables={allTablesForDetail}
              joinedTableIds={joinedTableIds}
              waitlistTableIds={waitlistTableIds}
              favoriteTableIds={favoriteTableIds}
              neighbors={visibleNeighbors}
              userCoords={userCoords}
              geoStatus={geoStatus}
              onRequestLocation={requestLocation}
              onToggleJoinTable={handleToggleJoinTable}
              onToggleWaitlistTable={handleToggleWaitlistTable}
              onToggleFavoriteTable={handleToggleFavoriteTable}
              onNotify={addToast}
            />
          }
        />
        <Route
          path="/post"
          element={
            <ProtectedRoute>
              <PostDetailsRoute
                neighbors={neighbors}
                onBack={() => navigateBrowse('all')}
                onPublishNeighbor={handleAddNeighbor}
                onUpdateNeighbor={handleUpdateOwnPost}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/me"
          element={
            <ProtectedRoute>
              <MyActivityPage
                requests={sentRequests}
                incomingRequests={incomingRequests}
                tables={allCombinedOpenTables}
                joinedTableIds={joinedTableIds}
                neighbors={neighbors}
                favoritePersonIds={favoritePersonIds}
                favoriteTableIds={favoriteTableIds}
                blockedIds={blockedIds}
                savedPlaces={savedPlaces}
                onCancelRequest={handleCancelRequest}
                onRespondRequest={handleRespondRequest}
                onLeaveTable={handleToggleJoinTable}
                onTogglePauseOwnPost={handleTogglePauseOwnPost}
                onDeleteOwnPost={handleDeleteOwnPost}
                onToggleFavoritePerson={handleToggleFavoritePerson}
                onToggleFavoriteTable={handleToggleFavoriteTable}
                onToggleSavePlace={handleToggleSavePlace}
                onHostAtPlace={handleHostAtPlaceFromElsewhere}
                onNotify={addToast}
              />
            </ProtectedRoute>
          }
        />
        <Route path="/messages" element={<Navigate to="/me" replace />} />
        <Route
          path="/activities/:slug"
          element={
            <ActivityPage
              neighbors={visibleNeighbors}
              tables={visibleOpenTables}
              userCoords={userCoords}
              joinedTableIds={joinedTableIds}
              waitlistTableIds={waitlistTableIds}
              favoritePersonIds={favoritePersonIds}
              favoriteTableIds={favoriteTableIds}
              onSelectNeighbor={handleSelectNeighbor}
              onSendRequest={handleSendRequest}
              onToggleFavoritePerson={handleToggleFavoritePerson}
              onToggleJoinTable={handleToggleJoinTable}
              onToggleWaitlistTable={handleToggleWaitlistTable}
              onToggleFavoriteTable={handleToggleFavoriteTable}
            />
          }
        />
        <Route
          path="/free-today"
          element={
            <FreeTodayPage
              neighbors={visibleNeighbors}
              tables={visibleOpenTables}
              userCoords={userCoords}
              joinedTableIds={joinedTableIds}
              waitlistTableIds={waitlistTableIds}
              favoritePersonIds={favoritePersonIds}
              favoriteTableIds={favoriteTableIds}
              onSelectNeighbor={handleSelectNeighbor}
              onSendRequest={handleSendRequest}
              onToggleFavoritePerson={handleToggleFavoritePerson}
              onToggleJoinTable={handleToggleJoinTable}
              onToggleWaitlistTable={handleToggleWaitlistTable}
              onToggleFavoriteTable={handleToggleFavoriteTable}
            />
          }
        />
        <Route
          path="/cities"
          element={
            <CitiesPage
              neighbors={visibleNeighbors}
              tables={visibleOpenTables}
              savedPlaces={savedPlaces}
              onSelectNeighbor={handleSelectNeighbor}
              onNavigateBrowse={navigateBrowse}
              onNavigateOpenTables={navigateOpenTables}
              onNavigatePost={navigateMyDetails}
              onHostAtPlace={handleHostAtPlaceFromElsewhere}
              onToggleSavePlace={handleToggleSavePlace}
              onReportPlace={handleReportPlace}
            />
          }
        />
        <Route
          path="/cities/:slug"
          element={
            <CityDetailPage
              neighbors={visibleNeighbors}
              tables={visibleOpenTables}
              savedPlaces={savedPlaces}
              userCoords={userCoords}
              joinedTableIds={joinedTableIds}
              waitlistTableIds={waitlistTableIds}
              favoritePersonIds={favoritePersonIds}
              favoriteTableIds={favoriteTableIds}
              onSelectNeighbor={handleSelectNeighbor}
              onSendRequest={handleSendRequest}
              onToggleFavoritePerson={handleToggleFavoritePerson}
              onToggleJoinTable={handleToggleJoinTable}
              onToggleWaitlistTable={handleToggleWaitlistTable}
              onToggleFavoriteTable={handleToggleFavoriteTable}
              onHostAtPlace={handleHostAtPlaceFromElsewhere}
              onToggleSavePlace={handleToggleSavePlace}
              onReportPlace={handleReportPlace}
            />
          }
        />
        <Route
          path="/admin/*"
          element={
            <Suspense
              fallback={
                <main
                  id="main-content"
                  tabIndex={-1}
                  className="min-h-screen flex items-center justify-center p-6 font-body text-body-md text-light-on-surface-variant"
                >
                  Loading admin console...
                </main>
              }
            >
              <ErrorBoundary name="admin">
                <AdminRoutes onNotify={addToast} />
              </ErrorBoundary>
            </Suspense>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <SettingsPage onNotify={addToast} />
            </ProtectedRoute>
          }
        />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/safety" element={<SafetyPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/sitemap" element={<SitemapPage />} />
        {import.meta.env.DEV && <Route path="/setup" element={<DevSetupRequiredScreen />} />}
        <Route path="/login" element={<SignInPage onNotify={addToast} />} />
        <Route path="/signin" element={<SignInPage onNotify={addToast} />} />
        <Route path="/signup" element={<SignUpPage onNotify={addToast} />} />
        <Route path="/forgot-password" element={<SignInPage onNotify={addToast} />} />
        <Route path="/reset-password" element={<SignInPage onNotify={addToast} />} />
        <Route path="/auth/callback" element={<SignInPage onNotify={addToast} />} />
        <Route
          path="/invite/:code"
          element={<InvitePage tables={visibleOpenTables} onNotify={addToast} />}
        />
        <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>

      {!isAdminRoute && <Footer hideOnMobile={true} />}
    </div>

    <MobilePullToRefresh onRefresh={handleRefreshAll} disabled={isAdminRoute} />
    <CaptureProtection />
    <OfflineIndicator />
    <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    <ConsentBanner />
    <AuthGateModal />

    {!isAdminRoute && (
      <>
        {(isCartOpen || hasOpenedCart) && (
          <Suspense fallback={null}>
            <SelectionCartDrawer
              isOpen={isCartOpen}
              onClose={() => setIsCartOpen(false)}
              joinedTables={selectedJoinedTables}
              waitlistTables={selectedWaitlistTables}
              favoriteTables={selectedFavoriteTables}
              favoriteNeighbors={selectedFavoriteNeighbors}
              activeRequests={activeRequests}
              onOpenTable={navigateTableDetail}
              onOpenPerson={(personId) => navigate(`/people/${personId}`)}
              onRemoveFavoriteTable={handleToggleFavoriteTable}
              onRemoveFavoritePerson={handleToggleFavoritePerson}
              onLeaveJoinedTable={handleToggleJoinTable}
              onLeaveWaitlistTable={handleToggleWaitlistTable}
              onCancelRequest={handleCancelRequest}
              onClearAll={handleClearCart}
              onNavigateOpenTables={navigateOpenTables}
              onNavigateBrowse={() => navigateBrowse('all')}
              onNavigateActivity={navigateActivity}
            />
          </Suspense>
        )}

        {(isSearchOpen || hasOpenedSearch) && (
          <Suspense fallback={null}>
            <QuickSearchModal
              isOpen={isSearchOpen}
              onClose={() => setIsSearchOpen(false)}
              neighbors={visibleNeighbors}
              openTables={visibleOpenTables}
              savedPlaces={savedPlaces}
              onSelectNeighbor={(personId) => navigate(`/people/${personId}`)}
              onSelectTable={navigateTableDetail}
              onSelectCity={navigateCityDetail}
              onToggleSavePlace={handleToggleSavePlace}
              onHostAtPlace={handleHostAtPlaceFromElsewhere}
              onReportPlace={handleReportPlace}
              onBrowseTopic={(topic, q, freeToday) => {
                const params = new URLSearchParams();
                if (topic) params.set('topic', topic);
                if (q) params.set('q', q);
                if (freeToday) params.set('free', '1');
                const qs = params.toString();
                navigate(qs ? `/browse?${qs}` : '/browse');
              }}
            />
          </Suspense>
        )}

        <MobileBottomNav
          cartCount={cartCount}
          incomingPendingCount={incomingPendingCount}
          unreadMessagesCount={unreadMessagesCount}
          isAdmin={effectiveIsAdmin}
          profilePath={ownProfilePath}
          onOpenCart={() => {
            setIsSearchOpen(false);
            setHasOpenedCart(true);
            setIsCartOpen(true);
          }}
          onOpenSearch={() => {
            setIsCartOpen(false);
            setHasOpenedSearch(true);
            setIsSearchOpen(true);
          }}
          onPostDetails={handleClickPostYourDetails}
        />
      </>
    )}
    </GoogleMapsBridge>
  );
}
