export const THIRDPLACE_STORAGE_PREFIX = 'thirdplace_';

export const STORAGE_KEYS = {
  neighbors: 'thirdplace_neighbors_v1',
  openTables: 'thirdplace_open_tables_v1',
  deletedNeighborIds: 'thirdplace_deleted_neighbor_ids_v1',
  deletedTableIds: 'thirdplace_deleted_table_ids_v1',
  joinedTables: 'thirdplace_joined_tables_v1',
  waitlistTables: 'thirdplace_waitlist_tables_v1',
  sentRequests: 'thirdplace_sent_requests_v1',
  incomingRequests: 'thirdplace_incoming_requests_v1',
  favoritesPeople: 'thirdplace_fav_people_v1',
  favoritesTables: 'thirdplace_fav_tables_v1',
  blockedIds: 'thirdplace_blocked_ids_v1',
  reports: 'thirdplace_reports_v1',
  localRsvpMeta: 'thirdplace_local_rsvp_meta_v1',
  adminAuditLogs: 'thirdplace_admin_audit_v1',
  adminMedia: 'thirdplace_admin_media_v1',
  locale: 'thirdplace_locale_v1',
  dataSaver: 'thirdplace_data_saver_v1',
  savedPlaces: 'thirdplace_saved_places_v1',
  placeReports: 'thirdplace_place_reports_v1',
  placesPrivacyNoticeSeen: 'thirdplace_places_privacy_notice_v1',
  preferredArea: 'thirdplace_preferred_area_v1',
  pendingAction: 'thirdplace_pending_action_v1',
  followups: 'thirdplace_followups_v1',
  reviews: 'thirdplace_reviews_v1',
  messages: 'thirdplace_messages_v1',
  invites: 'thirdplace_invites_v1',
  notifications: 'thirdplace_notifications_v1',
  notificationPrefs: 'thirdplace_notification_prefs_v1',
  follows: 'thirdplace_follows_v1',
  recreatedTables: 'thirdplace_recreated_nearby_tables_v1',
  profileExtras: 'thirdplace_profile_extras_v1',
} as const;

export const STORAGE_KEY_PREFIXES = {
  postDraft: 'thirdplace_post_draft_v1:',
  quickPostDraft: 'thirdplace_quickpost_draft_v1:',
} as const;

const USER_SESSION_STORAGE_KEYS: ReadonlyArray<string> = [
  STORAGE_KEYS.neighbors,
  STORAGE_KEYS.openTables,
  STORAGE_KEYS.deletedNeighborIds,
  STORAGE_KEYS.deletedTableIds,
  STORAGE_KEYS.joinedTables,
  STORAGE_KEYS.waitlistTables,
  STORAGE_KEYS.sentRequests,
  STORAGE_KEYS.incomingRequests,
  STORAGE_KEYS.favoritesPeople,
  STORAGE_KEYS.favoritesTables,
  STORAGE_KEYS.blockedIds,
  STORAGE_KEYS.reports,
  STORAGE_KEYS.localRsvpMeta,
  STORAGE_KEYS.adminAuditLogs,
  STORAGE_KEYS.adminMedia,
  STORAGE_KEYS.savedPlaces,
  STORAGE_KEYS.placeReports,
  STORAGE_KEYS.pendingAction,
  STORAGE_KEYS.followups,
  STORAGE_KEYS.reviews,
  STORAGE_KEYS.messages,
  STORAGE_KEYS.invites,
  STORAGE_KEYS.notifications,
  STORAGE_KEYS.notificationPrefs,
  STORAGE_KEYS.follows,
  STORAGE_KEYS.profileExtras,
];

function removeMatchingPrefixKeys(storage: Storage | undefined, prefix: string): void {
  if (!storage) return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key && key.startsWith(prefix)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => storage.removeItem(key));
  } catch {
    // ignore storage errors in restricted environments
  }
}

export function clearAllThirdPlaceStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    Object.values(STORAGE_KEYS).forEach((key) => {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    });
    removeMatchingPrefixKeys(window.localStorage, THIRDPLACE_STORAGE_PREFIX);
    removeMatchingPrefixKeys(window.sessionStorage, THIRDPLACE_STORAGE_PREFIX);
  } catch {
    // ignore storage errors in restricted environments
  }
}

export function clearUserSessionStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    USER_SESSION_STORAGE_KEYS.forEach((key) => {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    });
    removeMatchingPrefixKeys(window.localStorage, STORAGE_KEY_PREFIXES.postDraft);
    removeMatchingPrefixKeys(window.localStorage, STORAGE_KEY_PREFIXES.quickPostDraft);
    removeMatchingPrefixKeys(window.sessionStorage, STORAGE_KEY_PREFIXES.postDraft);
    removeMatchingPrefixKeys(window.sessionStorage, STORAGE_KEY_PREFIXES.quickPostDraft);
  } catch {
    // ignore storage errors in restricted environments
  }
}
