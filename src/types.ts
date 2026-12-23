export interface Coordinates {
  lat: number;
  lng: number;
}

export type AvailabilityMode = 'slots' | 'flexible';
export type AvailabilityRecurrence = 'this_week' | 'weekly' | 'biweekly';
export type AvailabilityDayPart = 'exact' | 'morning' | 'afternoon' | 'evening';
export type AvailabilityDuration = '30 min' | '1 hr' | '2 hr';

export interface AvailabilitySlotItem {
  dayKey: string; // YYYY-MM-DD in local time
  dayPart: AvailabilityDayPart;
  timeSlot: string; // HH:mm 24-hour
  duration: AvailabilityDuration;
  iso: string;
}

export interface NeighborAvailability {
  mode: AvailabilityMode;
  recurrence: AvailabilityRecurrence;
  timezone: string; // e.g. 'Africa/Nairobi'
  slots: AvailabilitySlotItem[];
}

export interface OpenTimeSlot {
  slot: string;
  iso?: string;
  duration: string;
  dayPart?: AvailabilityDayPart;
  recurrence?: AvailabilityRecurrence;
}

export interface LocalSpot {
  name: string;
  address: string;
}

export type NeighborStatus = 'active' | 'paused';

export interface Neighbor {
  id: string;
  userId?: string;
  name: string;
  initials?: string;
  avatarUrl?: string;
  neighborhood: string;
  coords?: Coordinates;
  distanceLabel: string;
  memberSince: string;
  memberSinceIso: string;
  createdAtIso: string;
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
  availability?: NeighborAvailability;
  favoriteSpots: LocalSpot[];
  isOwnPost: boolean;
  isSample?: boolean;
  contactEmail?: string;
  contactPhone?: string;
}

export type PlaceCategory =
  | 'Cafes & Chai'
  | 'Parks & Trails'
  | 'Markets & Music'
  | 'Lakeside & Coast'
  | 'Culture & Heritage';

export type KenyanCity =
  | 'Nairobi'
  | 'Mombasa'
  | 'Kisumu'
  | 'Nakuru'
  | 'Eldoret'
  | 'Diani'
  | 'Kwale'
  | 'Kilifi'
  | 'Watamu'
  | 'Malindi'
  | 'Lamu'
  | 'Naivasha'
  | 'Narok'
  | 'Kajiado'
  | 'Nyeri'
  | 'Nanyuki'
  | 'Nyahururu'
  | 'Kericho'
  | 'Baringo'
  | 'Iten'
  | 'Samburu'
  | 'Machakos'
  | 'Kiambu'
  | 'Thika'
  | 'Kakamega'
  | 'Kitale'
  | 'Kisii'
  | 'Homa Bay'
  | 'Migori'
  | 'Siaya'
  | 'Bungoma'
  | 'Voi'
  | 'Meru'
  | 'Embu'
  | 'Isiolo'
  | 'Marsabit'
  | 'Lodwar'
  | 'Garissa'
  | 'Kitui'
  | 'Makueni'
  | 'Mandera'
  | 'Tana River'
  | 'Kenya';

export type OpenTableStatus = 'open' | 'full' | 'cancelled' | 'ended' | 'archived';

export type PriceTier = 'Cheap' | 'Common' | 'High-end';

export type ContactMethodType =
  | 'Website + Phone'
  | 'Email + Website + Phone'
  | 'In-person / Phone (WhatsApp common)'
  | 'In-person / no official contact; verify'
  | 'Unknown / verify';

export type KidsAllowedStatus =
  | 'Yes'
  | 'Yes, with supervision + safety rules'
  | 'Likely'
  | 'Likely, but unsupervised public; verify'
  | 'Verify';

export type FamilyFriendlyStatus =
  | 'Yes'
  | 'Yes (family); verify'
  | 'Likely'
  | 'Likely (with supervision)'
  | 'Limited'
  | 'Verify';

export type SafeEnvironmentStatus =
  | 'Yes (clear rules; verify)'
  | 'Yes (rules; verify)'
  | 'Verify; public space'
  | 'Likely'
  | 'Limited (informal; cash; verify)'
  | 'Verify';

export interface OpenTable {
  id: string;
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
  startsAt?: string;
  endsAt?: string;
  timezone?: string;
  goingCount: string;
  goingNum: number;
  capacity?: number;
  county?: string;
  venueSize?: 'small' | 'medium' | 'large';
  capacityRange?: string;
  entryFeeKes?: number;
  imageUrl?: string;
  description: string;
  whyVisit: string;
  highlights: string[];
  bestTime: string;
  entryInfo: string;
  hostName: string;
  createdAtIso: string;
  status: OpenTableStatus;
  isOwnTable: boolean;
  isSample?: boolean;
  priceTier?: PriceTier;
  contactMethod?: ContactMethodType;
  contactDetail?: string;
  contactVerifyNote?: string;
  kidsAllowed?: KidsAllowedStatus;
  familyFriendly?: FamilyFriendlyStatus;
  safeEnvironment?: SafeEnvironmentStatus;
  kidsVerifyNote?: string;
  placeSource?: 'osm' | 'google' | 'mapbox';
  placeSourceId?: string;
}

export type MeetupRequestStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';

export interface MeetupRequest {
  id: string;
  senderUserId?: string;
  recipientUserId?: string;
  direction?: 'sent' | 'received';
  personId: string;
  personName: string;
  personAvatarUrl?: string;
  neighborhood: string;
  spot: string;
  slotLabel: string;
  slotIso: string;
  note: string;
  createdAtIso: string;
  status: MeetupRequestStatus;
}

export type SafetyReportStatus = 'submitted' | 'reviewed' | 'resolved';

export interface SafetyReport {
  id: string;
  personId: string;
  personName: string;
  reason: string;
  note: string;
  createdAtIso: string;
  status: SafetyReportStatus;
}

export interface SavedPlaceRecord {
  id: string;
  placeId: string;
  source: 'osm' | 'google' | 'mapbox';
  name: string;
  category: PlaceCategory;
  address: string;
  city: string;
  area: string;
  coords: Coordinates;
  website?: string;
  phone?: string;
  openingHours?: string;
  attribution: string;
  createdAtIso: string;
}

export interface MeetupFollowup {
  id: string;
  requestId: string;
  userId: string;
  neighborId?: string;
  tableId?: string;
  didMeet: boolean;
  feedback: string;
  createdAtIso: string;
  updatedAtIso?: string;
}

export interface MeetupReview {
  id: string;
  authorUserId: string;
  authorName?: string;
  requestId: string;
  targetType: 'neighbor' | 'table';
  targetId: string;
  rating: number;
  comment: string;
  isFlagged: boolean;
  isHidden: boolean;
  flagReason?: string;
  createdAtIso: string;
  updatedAtIso?: string;
}

export interface TrustSummary {
  metCount: number;
  reviewCount: number;
  avgRating: number | null;
}

export type ConversationStatus = 'open' | 'locked';

export interface ChatConversation {
  id: string;
  requestId: string;
  senderUserId: string;
  recipientUserId: string;
  personId: string;
  personName: string;
  spot: string;
  slotLabel: string;
  status: ConversationStatus;
  senderLastReadAtIso?: string | null;
  recipientLastReadAtIso?: string | null;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderUserId: string;
  senderName?: string;
  body: string;
  isFlagged?: boolean;
  flagReason?: string;
  createdAtIso: string;
}

export interface InviteCode {
  id: string;
  code: string;
  creatorUserId: string;
  creatorName: string;
  tableId?: string | null;
  tableTitle?: string | null;
  maxUses: number;
  usesCount: number;
  expiresAtIso?: string | null;
  createdAtIso: string;
  isValid?: boolean;
}

export interface InviteRedemption {
  id: string;
  inviteId: string;
  invitedUserId: string;
  redeemedAtIso: string;
}

export interface InviteRedeemResult {
  status: 'redeemed' | 'already_redeemed';
  inviteId: string;
  code: string;
  tableId?: string | null;
  creatorName: string;
}

export type NotificationKind =
  | 'waitlist_promoted'
  | 'waitlist_expired'
  | 'meetup_request'
  | 'meetup_accepted'
  | 'digest'
  | 'follow_activity'
  | 'system';

export interface AppNotification {
  id: string;
  userId: string;
  kind: NotificationKind;
  title: string;
  body: string;
  linkUrl?: string | null;
  metadata?: Record<string, unknown>;
  readAtIso?: string | null;
  createdAtIso: string;
}

export type DigestFrequency = 'weekly' | 'daily' | 'off';

export interface NotificationPreferences {
  userId?: string;
  inAppEnabled: boolean;
  emailEnabled: boolean;
  digestFrequency: DigestFrequency;
  quietHoursStart: number; // 0..23 Africa/Nairobi
  quietHoursEnd: number; // 0..23 Africa/Nairobi
  updatedAtIso?: string;
}

export type FollowTargetType = 'neighborhood' | 'host';

export interface UserFollow {
  id: string;
  followerUserId: string;
  targetType: FollowTargetType;
  targetValue: string;
  createdAtIso: string;
}

export interface WaitlistHold {
  tableId: string;
  promotedAtIso: string;
  holdExpiresAtIso: string;
}

