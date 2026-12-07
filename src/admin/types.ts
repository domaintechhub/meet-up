import type {
  ContactMethodType,
  Coordinates,
  FamilyFriendlyStatus,
  KenyanCity,
  KidsAllowedStatus,
  LocalSpot,
  MeetupRequest,
  MeetupRequestStatus,
  Neighbor,
  NeighborStatus,
  OpenTable,
  OpenTableStatus,
  OpenTimeSlot,
  PlaceCategory,
  PriceTier,
  SafeEnvironmentStatus,
  SafetyReport,
  SafetyReportStatus,
} from '../types';

export type SortDirection = 'asc' | 'desc';

export interface AdminQueryParams {
  page: number;
  pageSize: number;
  search?: string;
  sortBy?: string;
  sortDir?: SortDirection;
  status?: string;
  location?: string;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
  extra?: string;
}

export interface PaginatedResult<T> {
  rows: T[];
  totalCount: number;
}

// ---------------------------------------------------------------------------
// Snake_case Database Row Types (matching supabase/schema.sql + admin.sql)
// ---------------------------------------------------------------------------

export interface DbNeighborRow {
  id: string;
  user_id: string;
  name: string;
  initials: string | null;
  avatar_url: string | null;
  neighborhood: string;
  coords: Coordinates | null;
  distance_label: string;
  member_since: string;
  member_since_iso: string;
  status: NeighborStatus;
  status_label: string;
  free_today: boolean;
  card_bio: string;
  full_bio: string;
  tags: string[] | null;
  detail_interests: string[] | null;
  topics: string[] | null;
  next_time: string;
  next_time_iso: string;
  default_spot: string;
  open_times: OpenTimeSlot[] | null;
  favorite_spots: LocalSpot[] | null;
  created_at: string;
  updated_at: string;
}

export interface DbNeighborContactRow {
  neighbor_id: string;
  user_id: string;
  contact_email: string | null;
  contact_phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbOpenTableRow {
  id: string;
  user_id: string;
  title: string;
  place_name: string;
  city: string;
  area: string;
  address: string;
  coords: Coordinates | null;
  category: string;
  location_and_time: string;
  schedule: string;
  schedule_iso: string | null;
  going_count: string;
  going_num: number;
  capacity: number | null;
  entry_fee_kes: number | null;
  image_url: string | null;
  description: string;
  why_visit: string;
  highlights: string[] | null;
  best_time: string;
  entry_info: string;
  host_name: string;
  price_tier: string | null;
  contact_method: string | null;
  contact_detail: string | null;
  contact_verify_note: string | null;
  kids_allowed: string | null;
  family_friendly: string | null;
  safe_environment: string | null;
  kids_verify_note: string | null;
  status: OpenTableStatus;
  created_at: string;
  updated_at: string;
}

export type RsvpKind = 'joined' | 'waitlist';

export interface DbTableRsvpRow {
  id: string;
  user_id: string;
  table_id: string;
  kind: RsvpKind;
  created_at: string;
}

export interface DbMeetupRequestRow {
  id: string;
  user_id: string;
  recipient_user_id: string;
  person_id: string;
  person_name: string;
  person_avatar_url: string | null;
  neighborhood: string;
  spot: string;
  slot_label: string;
  slot_iso: string;
  note: string;
  status: MeetupRequestStatus;
  created_at: string;
  updated_at: string;
}

export type FavoriteTargetType = 'person' | 'table';

export interface DbFavoriteRow {
  id: string;
  user_id: string;
  target_type: FavoriteTargetType;
  target_id: string;
  created_at: string;
}

export interface DbBlockedNeighborRow {
  user_id: string;
  person_id: string;
  created_at: string;
}

export interface DbSafetyReportRow {
  id: string;
  user_id: string;
  person_id: string;
  person_name: string;
  reason: string;
  note: string;
  status: SafetyReportStatus;
  created_at: string;
  updated_at: string;
}

export interface DbAdminAuditLogRow {
  id: string;
  admin_id: string | null;
  action: string;
  table_name: string;
  row_id: string;
  details: Record<string, unknown> | null;
  created_at: string;
}

// ---------------------------------------------------------------------------
// CamelCase Admin Domain Models
// ---------------------------------------------------------------------------

export interface AdminNeighbor extends Neighbor {
  userId: string;
  updatedAtIso: string;
}

export interface AdminOpenTable extends OpenTable {
  userId: string;
  updatedAtIso: string;
}

export interface AdminTableRsvp {
  id: string;
  userId: string;
  tableId: string;
  kind: RsvpKind;
  createdAtIso: string;
}

export interface AdminMeetupRequest extends MeetupRequest {
  userId: string;
  updatedAtIso: string;
}

export interface AdminFavorite {
  id: string;
  userId: string;
  targetType: FavoriteTargetType;
  targetId: string;
  createdAtIso: string;
}

export interface AdminBlockedNeighbor {
  id: string; // composite `${userId}::${personId}` for DataTable keying
  userId: string;
  personId: string;
  createdAtIso: string;
}

export interface AdminSafetyReport extends SafetyReport {
  userId: string;
  updatedAtIso: string;
}

export interface AdminUserRecord {
  id: string;
  email: string;
  createdAtIso: string;
  lastSignInAtIso: string | null;
  bannedUntilIso: string | null;
  isAdmin: boolean;
}

export interface AdminDashboardStats {
  neighborsTotal: number;
  neighborsActive: number;
  neighborsPaused: number;
  neighborsFreeToday: number;
  openTablesTotal: number;
  openTablesOpen: number;
  openTablesFull: number;
  openTablesCancelled: number;
  meetupRequestsTotal: number;
  meetupRequestsPending: number;
  meetupRequestsAccepted: number;
  tableRsvpsTotal: number;
  rsvpsJoined: number;
  rsvpsWaitlist: number;
  favoritesTotal: number;
  favoritesPeople: number;
  favoritesTables: number;
  blockedNeighborsTotal: number;
  safetyReportsTotal: number;
  safetyReportsUnresolved: number;
  usersTotal: number;
  signupsThisWeek: number;
  estimatedSelectionFeesKes: number;
}

export interface AdminRetentionMetrics {
  d7EligibleUsers: number;
  d7ReturnedUsers: number;
  d7RetentionPct: number;
  d30EligibleUsers: number;
  d30ReturnedUsers: number;
  d30RetentionPct: number;
  waitlistTotalCount: number;
  waitlistPromotedCount: number;
  waitlistActiveHoldsCount: number;
  notificationsTotal: number;
  notificationsUnread: number;
  followsTotal: number;
  uniqueFollowers: number;
}

export interface AdminTopicCount {
  topic: string;
  label: string;
  count: number;
  color: string;
}

export interface AdminDistributionItem {
  label: string;
  count: number;
}

export interface AdminPopularTable {
  id: string;
  placeName: string;
  city: string;
  goingNum: number;
  rsvpCount: number;
  favoriteCount: number;
  entryFeeKes: number;
}

export interface AdminDashboardInsights {
  topicCounts: AdminTopicCount[];
  categoryCounts: AdminDistributionItem[];
  cityCounts: AdminDistributionItem[];
  activityLast30Days: AdminDailySignup[];
  popularTables: AdminPopularTable[];
}

export interface AdminDailySignup {
  signupDate: string;
  signupCount: number;
}

export interface AdminAuditLogEntry {
  id: string;
  adminId: string | null;
  action: string;
  tableName: string;
  rowId: string;
  details: Record<string, unknown>;
  createdAtIso: string;
}

export interface AdminMediaFile {
  id: string;
  name: string;
  path: string;
  folder: string;
  publicUrl: string;
  sizeBytes: number;
  mimeType: string;
  createdAtIso: string;
  updatedAtIso: string;
  isOrphaned: boolean;
  usedBy: string[];
}

export interface AdminActivityItem {
  id: string;
  kind: 'audit' | 'report' | 'request' | 'neighbor' | 'table' | 'rsvp' | 'favorite';
  title: string;
  subtitle: string;
  createdAtIso: string;
  href: string;
}

export type AdminNeighborFormInput = {
  id?: string;
  name: string;
  initials?: string;
  avatarUrl?: string;
  neighborhood: string;
  coords?: Coordinates;
  distanceLabel: string;
  status: NeighborStatus;
  statusLabel: string;
  freeToday: boolean;
  cardBio: string;
  fullBio: string;
  tags: string[];
  detailInterests: string[];
  topics: string[];
  nextTime: string;
  nextTimeIso: string;
  defaultSpot: string;
  openTimes: OpenTimeSlot[];
  favoriteSpots: LocalSpot[];
  contactEmail?: string;
  contactPhone?: string;
};

export type AdminOpenTableFormInput = {
  id?: string;
  title: string;
  placeName: string;
  city: KenyanCity;
  area: string;
  address: string;
  coords?: Coordinates;
  category: PlaceCategory;
  locationAndTime: string;
  schedule: string;
  scheduleIso?: string;
  goingCount: string;
  goingNum: number;
  capacity?: number;
  entryFeeKes?: number;
  imageUrl?: string;
  description: string;
  whyVisit: string;
  highlights: string[];
  bestTime: string;
  entryInfo: string;
  hostName: string;
  priceTier?: PriceTier;
  contactMethod?: ContactMethodType;
  contactDetail?: string;
  contactVerifyNote?: string;
  kidsAllowed?: KidsAllowedStatus;
  familyFriendly?: FamilyFriendlyStatus;
  safeEnvironment?: SafeEnvironmentStatus;
  kidsVerifyNote?: string;
  status: OpenTableStatus;
};

export type AdminMeetupRequestFormInput = {
  id?: string;
  recipientUserId?: string;
  personId: string;
  personName: string;
  personAvatarUrl?: string;
  neighborhood: string;
  spot: string;
  slotLabel: string;
  slotIso: string;
  note: string;
  status: MeetupRequestStatus;
};

export type AdminSafetyReportFormInput = {
  id?: string;
  personId: string;
  personName: string;
  reason: string;
  note: string;
  status: SafetyReportStatus;
};
