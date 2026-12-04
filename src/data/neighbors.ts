import { IMAGES } from '../assets/images';
import {
  computeStatusBadge,
  formatMemberSince,
  formatRelativeSlot,
  isSameLocalDay,
  relativeOffsetIso,
} from '../lib/dates';
import {
  computeNeighborDistanceKm,
  formatDistanceKm,
  getNeighborhoodCoords,
} from '../lib/geo';
import type {
  Coordinates,
  KenyanCity,
  LocalSpot,
  MeetupRequest,
  Neighbor,
  OpenTable,
  OpenTimeSlot,
  PlaceCategory,
} from '../types';

export type {
  Coordinates,
  KenyanCity,
  LocalSpot,
  MeetupRequest,
  Neighbor,
  OpenTable,
  OpenTimeSlot,
  PlaceCategory,
};

export const KENYA_NEIGHBORHOODS = [
  'Kilimani',
  'Westlands',
  'Karen',
  'Lavington',
  'Nyali, Mombasa',
  'Milimani, Kisumu',
];

function createSeedNeighbor(input: {
  id: string;
  name: string;
  avatarUrl: string;
  neighborhood: string;
  memberSinceIso: string;
  cardBio: string;
  fullBio: string;
  tags: string[];
  detailInterests: string[];
  topics: string[];
  defaultSpot: string;
  slots: Array<{ daysFromNow: number; hour: number; minute: number; duration: string }>;
  favoriteSpots: LocalSpot[];
  contactPhone: string;
}): Neighbor {
  const coords = getNeighborhoodCoords(input.neighborhood);
  const primarySlot = input.slots[0];
  const nextTimeIso = relativeOffsetIso(primarySlot.daysFromNow, primarySlot.hour, primarySlot.minute);
  const openTimes: OpenTimeSlot[] = input.slots.map((s) => {
    const iso = relativeOffsetIso(s.daysFromNow, s.hour, s.minute);
    return {
      iso,
      slot: formatRelativeSlot(iso),
      duration: s.duration,
    };
  });

  const km = computeNeighborDistanceKm(input.neighborhood, coords, null);

  return {
    id: input.id,
    name: input.name,
    avatarUrl: input.avatarUrl,
    neighborhood: input.neighborhood,
    coords,
    distanceLabel: `${input.neighborhood} · ${formatDistanceKm(km)}`,
    memberSinceIso: input.memberSinceIso,
    memberSince: `${input.neighborhood} · ${formatMemberSince(input.memberSinceIso)}`,
    statusLabel: computeStatusBadge(nextTimeIso),
    freeToday: isSameLocalDay(nextTimeIso),
    cardBio: input.cardBio,
    fullBio: input.fullBio,
    tags: input.tags,
    detailInterests: input.detailInterests,
    topics: input.topics,
    nextTimeIso,
    nextTime: formatRelativeSlot(nextTimeIso),
    defaultSpot: input.defaultSpot,
    openTimes,
    favoriteSpots: input.favoriteSpots,
    createdAtIso: input.memberSinceIso,
    status: 'active',
    isOwnPost: false,
    contactPhone: input.contactPhone,
  };
}

export function getSeedNeighbors(): Neighbor[] {
  return [
    createSeedNeighbor({
      id: 'wanjiku-kamau',
      name: 'Wanjiku Kamau',
      avatarUrl: IMAGES.neighborWanjiku,
      neighborhood: 'Kilimani',
      memberSinceIso: '2025-10-12T09:00:00.000Z',
      cardBio:
        'Product illustrator looking for an AA pour-over or spiced Kenyan chai buddy at The Arbor or a relaxed walk at Nairobi Arboretum.',
      fullBio:
        'Product illustrator and sketchbook regular looking for an afternoon Kenyan AA pour-over buddy at The Arbor or a relaxed walk through Nairobi Arboretum. Happy to talk shop about independent publishing, ceramics, or the best mandazi spots around Kilimani.',
      tags: ['Kenyan coffee', 'Sketching', 'Nature walks'],
      detailInterests: ['Kenyan coffee & chai', 'Sketching', 'Nature walks', 'Ceramics', 'Indie print'],
      topics: ['Coffee', 'Walks'],
      defaultSpot: 'The Arbor Courtyard, Kilimani',
      contactPhone: '+254712345678',
      slots: [
        { daysFromNow: 0, hour: 15, minute: 30, duration: '45 min' },
        { daysFromNow: 1, hour: 10, minute: 0, duration: '45 min' },
        { daysFromNow: 3, hour: 11, minute: 0, duration: '1 hr' },
        { daysFromNow: 4, hour: 14, minute: 0, duration: 'Walk' },
      ],
      favoriteSpots: [
        { name: 'The Arbor Courtyard', address: '904 James Gichuru Rd • Garden tables' },
        { name: 'Nairobi Arboretum', address: 'State House Rd • Shaded loop trail' },
        { name: 'Connect Coffee Roasters', address: 'Riverside Drive • Patio bar' },
      ],
    }),
    createSeedNeighbor({
      id: 'otieno-ochieng',
      name: 'Otieno Ochieng',
      avatarUrl: IMAGES.neighborOtieno,
      neighborhood: 'Westlands',
      memberSinceIso: '2025-11-04T09:00:00.000Z',
      cardBio:
        'Hosting a relaxed 4-person board game and Bao table at Artcaffe Westgate. Bringing a wooden Bao board and Catan; beginners karibu.',
      fullBio:
        'Hosting a relaxed 4-person board game and Bao table at Artcaffe Westgate. Bringing a carved wooden Bao board, Scrabble, and Catan; beginners are always welcome. Up for chatting about Kenyan tech, Benga vinyl, or single-origin espresso.',
      tags: ['Board games & Bao', 'Kenyan coffee'],
      detailInterests: ['Board games & Bao', 'Kenyan coffee', 'Strategy games', 'Benga vinyl'],
      topics: ['Board games', 'Coffee'],
      defaultSpot: 'Artcaffe Westgate, Westlands',
      contactPhone: '+254722456789',
      slots: [
        { daysFromNow: 2, hour: 18, minute: 30, duration: '2 hrs' },
        { daysFromNow: 4, hour: 14, minute: 0, duration: '1.5 hrs' },
        { daysFromNow: 5, hour: 11, minute: 0, duration: 'Coffee' },
      ],
      favoriteSpots: [
        { name: 'Artcaffe Westgate', address: 'Mwanzi Rd • Window corner' },
        { name: 'K1 Klubhouse Courtyard', address: 'Ojijo Rd, Parklands • Outdoor deck' },
        { name: 'Spring Valley Coffee', address: 'Lower Kabete Rd • Terrace' },
      ],
    }),
    createSeedNeighbor({
      id: 'amina-hassan',
      name: 'Amina Hassan',
      avatarUrl: IMAGES.neighborAmina,
      neighborhood: 'Nyali, Mombasa',
      memberSinceIso: '2025-09-18T09:00:00.000Z',
      cardBio:
        'Remote software engineer looking for quiet co-working company over Swahili kahawa tungu or iced hibiscus tea, plus a coastal lunch chat.',
      fullBio:
        'Remote software engineer looking for quiet laptop co-working company for two hours over spiced kahawa tungu or iced hibiscus tea, followed by a quick biriani or Swahili coastal lunch chat.',
      tags: ['Co-working', 'Kahawa & dawa', 'Tech'],
      detailInterests: ['Co-working', 'Kahawa & dawa', 'Tech & startups', 'Swahili cuisine'],
      topics: ['Co-working', 'Coffee'],
      defaultSpot: 'Cafesserie City Mall, Nyali',
      contactPhone: '+254733567890',
      slots: [
        { daysFromNow: 0, hour: 13, minute: 0, duration: '2 hrs' },
        { daysFromNow: 1, hour: 9, minute: 30, duration: '2 hrs' },
        { daysFromNow: 3, hour: 12, minute: 30, duration: 'Lunch' },
      ],
      favoriteSpots: [
        { name: 'Cafesserie City Mall', address: 'Links Rd, Nyali • Quiet indoor corner' },
        { name: 'Nyali Beach Boardwalk', address: '1st Ave, Nyali • Sunset walk' },
        { name: 'Jahazi Coffee House', address: 'Old Town, Mombasa • Courtyard' },
      ],
    }),
    createSeedNeighbor({
      id: 'kamau-njoroge',
      name: 'Kamau Njoroge',
      avatarUrl: IMAGES.neighborKamau,
      neighborhood: 'Karen',
      memberSinceIso: '2025-08-22T09:00:00.000Z',
      cardBio:
        'Browsing local bookshops on Saturday morning, then grabbing a Nyeri peaberry espresso at Tin Roof Cafe. Always up to swap East African reads.',
      fullBio:
        'Browsing Kenyan literature at local bookshops on Saturday morning, then grabbing a Nyeri peaberry espresso at Tin Roof Cafe. Always happy to swap East African book recommendations or talk classic Kenyan cinema.',
      tags: ['Books & film', 'Kenyan coffee'],
      detailInterests: ['Books & film', 'East African fiction', 'Nyeri coffee', 'Garden cafes'],
      topics: ['Books', 'Coffee'],
      defaultSpot: 'Tin Roof Cafe, Karen',
      contactPhone: '+254720678901',
      slots: [
        { daysFromNow: 3, hour: 10, minute: 30, duration: '1 hr' },
        { daysFromNow: 4, hour: 10, minute: 0, duration: '1.5 hrs' },
        { daysFromNow: 6, hour: 17, minute: 30, duration: '45 min' },
      ],
      favoriteSpots: [
        { name: 'Tin Roof Cafe', address: 'Langata Rd, Karen • Shaded lawn' },
        { name: 'Karen Blixen Coffee Garden', address: 'Karen Rd • Acacia terrace' },
        { name: 'Oloolua Nature Trail', address: 'Karen • Morning forest loop' },
      ],
    }),
    createSeedNeighbor({
      id: 'zawadi-mutua',
      name: 'Zawadi Mutua',
      avatarUrl: IMAGES.neighborZawadi,
      neighborhood: 'Lavington',
      memberSinceIso: '2025-10-28T09:00:00.000Z',
      cardBio:
        'Karura Forest waterfall trails, 35mm film photography, and fresh cardamom mandazi stops. Looking for a late-afternoon walking partner.',
      fullBio:
        'Karura Forest waterfall walks, 35mm film photography, and neighborhood bakeries with warm cardamom mandazi. Looking for a late-afternoon walking partner around Karura Gate A or Sigiria trail.',
      tags: ['Nature walks', 'Film photo'],
      detailInterests: ['Nature walks', 'Film photo', 'Karura Forest', 'Chai & mandazi'],
      topics: ['Walks', 'Books'],
      defaultSpot: 'Karura Forest Gate A, Limuru Rd',
      contactPhone: '+254714789012',
      slots: [
        { daysFromNow: 0, hour: 16, minute: 45, duration: '1 hr' },
        { daysFromNow: 3, hour: 9, minute: 0, duration: 'Walk' },
        { daysFromNow: 4, hour: 15, minute: 0, duration: '1.5 hrs' },
      ],
      favoriteSpots: [
        { name: 'Karura Forest Gate A', address: 'Limuru Rd • Main trailhead' },
        { name: 'The River Cafe', address: 'Karura Forest • Forest deck' },
        { name: 'Pallet Cafe Lavington', address: 'James Gichuru Rd • Garden' },
      ],
    }),
    createSeedNeighbor({
      id: 'kiprop-tanui',
      name: 'Kiprop Tanui',
      avatarUrl: IMAGES.neighborKiprop,
      neighborhood: 'Milimani, Kisumu',
      memberSinceIso: '2025-11-15T09:00:00.000Z',
      cardBio:
        'Audio producer and runner around Lake Victoria. Keen to meet fellow creatives for Friday afternoon patio co-working, chess, or lakeside walks.',
      fullBio:
        'Audio producer and morning runner around Milimani. Keen to meet fellow creatives for Friday afternoon patio co-working, a game of chess or Bao, or a sunset breeze walk down at Dunga Hill.',
      tags: ['Co-working', 'Chess', 'Kenyan chai'],
      detailInterests: ['Co-working', 'Chess', 'Kenyan chai & mandazi', 'Music production'],
      topics: ['Co-working', 'Board games'],
      defaultSpot: 'Java House West End, Kisumu',
      contactPhone: '+254726890123',
      slots: [
        { daysFromNow: 2, hour: 14, minute: 0, duration: '2 hrs' },
        { daysFromNow: 3, hour: 16, minute: 30, duration: 'Chess' },
        { daysFromNow: 5, hour: 10, minute: 30, duration: '1.5 hrs' },
      ],
      favoriteSpots: [
        { name: 'Java House West End', address: 'Achieng Oneko Rd • Patio tables' },
        { name: 'Dunga Hill Camp', address: 'Dunga Beach Rd • Lakeside lawn' },
        { name: 'Impala Sanctuary Gate', address: 'Kisumu • Morning walk' },
      ],
    }),
  ];
}

export const getInitialNeighbors = getSeedNeighbors;
export const SEED_NEIGHBORS: Neighbor[] = getSeedNeighbors();
export const INITIAL_NEIGHBORS: Neighbor[] = SEED_NEIGHBORS;

type SeedOpenTableInput = Omit<OpenTable, 'createdAtIso' | 'status' | 'isOwnTable'>;

function createSeedOpenTable(input: SeedOpenTableInput): OpenTable {
  const isFull = typeof input.capacity === 'number' && input.goingNum >= input.capacity;
  return {
    ...input,
    createdAtIso: '2025-11-01T09:00:00.000Z',
    status: isFull ? 'full' : 'open',
    isOwnTable: false,
  };
}

export const SEED_OPEN_TABLES: OpenTable[] = [
  createSeedOpenTable({
    id: 'sketch-nyeri-coffee',
    title: 'Sketch & Nyeri Pour-Over',
    placeName: 'The Arbor Courtyard',
    city: 'Nairobi',
    area: 'Kilimani',
    address: '904 James Gichuru Rd, Nairobi',
    coords: { lat: -1.2879, lng: 36.7745 },
    category: 'Cafes & Chai',
    locationAndTime: 'The Arbor Courtyard, Kilimani • Sun, 10:00 AM',
    schedule: 'Sun, 10:00 AM',
    scheduleIso: relativeOffsetIso(3, 10, 0),
    goingCount: '4 going',
    goingNum: 4,
    capacity: 8,
    entryFeeKes: 0,
    imageUrl: IMAGES.placeArborKilimani,
    description:
      'Bring a sketchbook or notebook for an hour of quiet drawing and casual conversation over single-origin Kenyan AA coffee.',
    whyVisit:
      'A lush, sun-dappled garden tucked away from busy roads with tall palms, bougainvillea, artisanal crafts, and great brunch tables for lingering with friends.',
    highlights: ['Garden courtyard', 'Kenyan AA pour-over', 'Artisan shop', 'Walk-in friendly'],
    bestTime: 'Late morning or golden hour',
    entryInfo: 'Free entry · Pay for what you order',
    hostName: 'Wanjiku Kamau',
  }),
  createSeedOpenTable({
    id: 'silent-reading-chai',
    title: 'Silent Reading & Masala Chai',
    placeName: 'Nairobi Arboretum',
    city: 'Nairobi',
    area: 'State House Rd',
    address: 'Arboretum Drive, off State House Rd, Nairobi',
    coords: { lat: -1.2756, lng: 36.8012 },
    category: 'Parks & Trails',
    locationAndTime: 'Nairobi Arboretum • Wed, 5:00 PM',
    schedule: 'Wed, 5:00 PM',
    scheduleIso: relativeOffsetIso(0, 17, 0),
    goingCount: '7 going',
    goingNum: 7,
    capacity: 12,
    entryFeeKes: 65,
    imageUrl: IMAGES.placeArboretumNairobi,
    description:
      'Bring whatever book you are currently reading, whether East African fiction or non-fiction. Forty minutes of quiet reading under the trees, followed by spiced chai.',
    whyVisit:
      'Over 30 hectares of shaded woodland right near the city center, with paved and dirt loops, picnic lawns, monkeys in the canopy, and peaceful space to breathe.',
    highlights: ['Shaded lawns', '300+ tree species', 'Picnic mats welcome', 'Birdwatching'],
    bestTime: 'Weekday late afternoon or Sunday',
    entryInfo: 'KES 65 citizen entry',
    hostName: 'Kamau Njoroge',
  }),
  createSeedOpenTable({
    id: 'karura-waterfall-walk',
    title: 'Morning Forest Trail & Mandazi',
    placeName: 'Karura Forest & The River Cafe',
    city: 'Nairobi',
    area: 'Limuru Rd',
    address: 'Karura Forest Gate A, Limuru Rd, Nairobi',
    coords: { lat: -1.2428, lng: 36.8248 },
    category: 'Parks & Trails',
    locationAndTime: 'Karura Forest Gate A • Sat, 8:30 AM',
    schedule: 'Sat, 8:30 AM',
    scheduleIso: relativeOffsetIso(2, 8, 30),
    goingCount: '6 going',
    goingNum: 6,
    capacity: 10,
    entryFeeKes: 100,
    imageUrl: IMAGES.placeKaruraRiverCafe,
    description:
      'An easy 5 km walk past the Karura waterfall and Mau Mau caves, finishing on the wooden deck at The River Cafe for hot chai and cardamom mandazi.',
    whyVisit:
      'Nairobi’s beloved urban forest sanctuary with shaded red-earth trails, bike rentals, waterfalls, and an elevated open-air cafe deck right inside the canopy.',
    highlights: ['Waterfall trail', 'Forest cafe deck', 'Bike rentals', 'Safe marked paths'],
    bestTime: 'Saturday or Sunday morning (8 AM to 11 AM)',
    entryInfo: 'KES 100 citizen park entry',
    hostName: 'Zawadi Mutua',
  }),
  createSeedOpenTable({
    id: 'k1-flea-bao',
    title: 'Sunday Craft Market & Bao Table',
    placeName: 'K1 Klubhouse Courtyard',
    city: 'Nairobi',
    area: 'Parklands',
    address: 'Ojijo Rd, Parklands, Nairobi',
    coords: { lat: -1.2643, lng: 36.8147 },
    category: 'Markets & Music',
    locationAndTime: 'K1 Courtyard, Parklands • Sun, 1:00 PM',
    schedule: 'Sun, 1:00 PM',
    scheduleIso: relativeOffsetIso(4, 13, 0),
    goingCount: '5 going',
    goingNum: 5,
    capacity: 8,
    entryFeeKes: 0,
    imageUrl: IMAGES.placeK1Courtyard,
    description:
      'Browse Kenyan woven baskets, vinyl records, and local crafts at the Sunday flea market, then pull up a stool for Bao, Scrabble, and grilled platters.',
    whyVisit:
      'One of Nairobi’s liveliest open-air weekend gathering spots with indie makers, live acoustic bands, good food, and long shared courtyard tables.',
    highlights: ['Sunday flea market', 'Live acoustic sets', 'Board games & Bao', 'Local food'],
    bestTime: 'Sunday afternoon (12 PM to 5 PM)',
    entryInfo: 'Free entry',
    hostName: 'Otieno Ochieng',
  }),
  createSeedOpenTable({
    id: 'oldtown-kahawa-walk',
    title: 'Kahawa Tungu & Old Town Walk',
    placeName: 'Jahazi Coffee House & Waterfront',
    city: 'Mombasa',
    area: 'Old Town',
    address: 'Ndia Kuu Rd, Old Town, Mombasa',
    coords: { lat: -4.0609, lng: 39.6788 },
    category: 'Lakeside & Coast',
    locationAndTime: 'Jahazi Coffee House, Old Town • Fri, 4:30 PM',
    schedule: 'Fri, 4:30 PM',
    scheduleIso: relativeOffsetIso(1, 16, 30),
    goingCount: '5 going',
    goingNum: 5,
    capacity: 6,
    entryFeeKes: 0,
    imageUrl: IMAGES.placeOldtownMombasa,
    description:
      'Meet in the breezy Swahili courtyard for freshly brewed spiced kahawa tungu and halwa, followed by an easy sunset walk past carved doors toward Fort Jesus.',
    whyVisit:
      'Rich coastal heritage, coral-stone architecture, warm Swahili hospitality, and ocean breeze views as the late-afternoon light hits Mombasa Old Town.',
    highlights: ['Spiced kahawa tungu', 'Carved Swahili doors', 'Oceanfront breeze', 'Heritage walk'],
    bestTime: 'Late afternoon before sunset',
    entryInfo: 'Free courtyard entry',
    hostName: 'Amina Hassan',
  }),
  createSeedOpenTable({
    id: 'dunga-sunset-jam',
    title: 'Lakeside Sunset & Acoustic Jam',
    placeName: 'Dunga Hill Camp',
    city: 'Kisumu',
    area: 'Dunga Beach',
    address: 'Dunga Beach Rd, Lake Victoria, Kisumu',
    coords: { lat: -0.1419, lng: 34.7371 },
    category: 'Lakeside & Coast',
    locationAndTime: 'Dunga Hill Camp, Kisumu • Sat, 5:00 PM',
    schedule: 'Sat, 5:00 PM',
    scheduleIso: relativeOffsetIso(2, 17, 0),
    goingCount: '8 going',
    goingNum: 8,
    capacity: 8,
    entryFeeKes: 0,
    imageUrl: IMAGES.placeDungaKisumu,
    description:
      'Watch fishing boats glide across Lake Victoria from the grassy lawn, share fresh grilled tilapia or Kenyan tea, and enjoy relaxed weekend acoustic music.',
    whyVisit:
      'The best golden-hour viewpoint on Lake Victoria in Kisumu, with wide green lawns, wooden picnic benches, cool lake breeze, and a friendly crowd.',
    highlights: ['Lake Victoria sunset', 'Grassy picnic lawn', 'Fresh grilled fish', 'Chill live music'],
    bestTime: 'Golden hour (4:30 PM to 7:00 PM)',
    entryInfo: 'Free entry · Casual dining',
    hostName: 'Kiprop Tanui',
  }),
  createSeedOpenTable({
    id: 'nakuru-menengai-coffee',
    title: 'Morning Pour-Over & Crater View',
    placeName: 'Rift Valley Roasters & Lookout',
    city: 'Nakuru',
    area: 'Milimani, Nakuru',
    address: 'Menengai Crater Rd, Milimani, Nakuru',
    coords: { lat: -0.2784, lng: 36.0712 },
    category: 'Cafes & Chai',
    locationAndTime: 'Rift Valley Roasters, Nakuru • Tomorrow, 10:30 AM',
    schedule: 'Tomorrow, 10:30 AM',
    scheduleIso: relativeOffsetIso(1, 10, 30),
    goingCount: '3 going',
    goingNum: 3,
    capacity: 8,
    entryFeeKes: 0,
    imageUrl: IMAGES.placeArborKilimani,
    description:
      'Casual mid-morning coffee table for remote workers, students, and creatives in Nakuru looking to swap notes or plan weekend hikes up Menengai.',
    whyVisit:
      'Sunny veranda overlooking mature jacaranda trees in Milimani with freshly roasted Kenyan highland beans and homemade samosas.',
    highlights: ['Rift Valley coffee', 'Sunny veranda', 'Weekend hike planning', 'Walk-in friendly'],
    bestTime: 'Mid-morning (9:30 AM to 12:30 PM)',
    entryInfo: 'Free entry · Pay for what you order',
    hostName: 'Wanjiku Kamau',
  }),
  createSeedOpenTable({
    id: 'eldoret-kaptagat-trail',
    title: 'Saturday Forest Walk & Tea',
    placeName: 'Poa Place & Kaptagat Trail',
    city: 'Eldoret',
    area: 'Elgon View, Eldoret',
    address: 'Eldoret–Kaptagat Rd, Elgon View, Eldoret',
    coords: { lat: 0.5067, lng: 35.2836 },
    category: 'Parks & Trails',
    locationAndTime: 'Poa Place Gardens, Eldoret • Sat, 8:30 AM',
    schedule: 'Sat, 8:30 AM',
    scheduleIso: relativeOffsetIso(3, 8, 30),
    goingCount: '5 going',
    goingNum: 5,
    capacity: 10,
    entryFeeKes: 200,
    imageUrl: IMAGES.placeKaruraRiverCafe,
    description:
      'An easy morning walk beneath cool highland cypress trees followed by milky Kenyan tea and mandazi in the garden.',
    whyVisit:
      'Crisp Uasin Gishu morning air, quiet shaded garden paths, and welcoming local runners and creatives meeting off-the-clock.',
    highlights: ['Highland pine breeze', 'Morning walk', 'Kenyan milky tea', 'Beginner pace'],
    bestTime: 'Saturday morning (8:00 AM to 11:00 AM)',
    entryInfo: 'KES 200 garden entry',
    hostName: 'Kiprop Tanui',
  }),
];

export const OPEN_TABLES: OpenTable[] = SEED_OPEN_TABLES;
