export interface Coordinates {
  lat: number;
  lng: number;
}

export interface OpenTimeSlot {
  slot: string;
  iso?: string;
  duration: string;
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
  favoriteSpots: LocalSpot[];
  isOwnPost: boolean;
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

export type OpenTableStatus = 'open' | 'full' | 'cancelled';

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
  createdAtIso: string;
  status: OpenTableStatus;
  isOwnTable: boolean;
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

