export interface OpenTimeSlot {
  slot: string;
  duration: string;
}

export interface LocalSpot {
  name: string;
  address: string;
}

export interface Neighbor {
  id: string;
  name: string;
  initials?: string;
  avatarUrl?: string;
  neighborhood: string;
  distanceLabel: string;
  memberSince: string;
  statusLabel: string;
  freeToday: boolean;
  cardBio: string;
  fullBio: string;
  tags: string[];
  detailInterests: string[];
  topics: string[];
  nextTime: string;
  defaultSpot: string;
  openTimes: OpenTimeSlot[];
  favoriteSpots: LocalSpot[];
}

export type PlaceCategory = 'Cafes & Chai' | 'Parks & Trails' | 'Markets & Music' | 'Lakeside & Coast';

export interface OpenTable {
  id: string;
  title: string;
  placeName: string;
  city: 'Nairobi' | 'Mombasa' | 'Kisumu';
  area: string;
  address: string;
  category: PlaceCategory;
  locationAndTime: string;
  schedule: string;
  goingCount: string;
  goingNum: number;
  imageUrl?: string;
  description: string;
  whyVisit: string;
  highlights: string[];
  bestTime: string;
  entryInfo: string;
  hostName: string;
}

export const KENYA_NEIGHBORHOODS = [
  'Kilimani',
  'Westlands',
  'Karen',
  'Lavington',
  'Nyali, Mombasa',
  'Milimani, Kisumu',
];

export const INITIAL_NEIGHBORS: Neighbor[] = [
  {
    id: 'wanjiku-kamau',
    name: 'Wanjiku Kamau',
    avatarUrl: '/src/assets/images/kenya_neighbor_wanjiku_1796143020971.jpg',
    neighborhood: 'Kilimani',
    distanceLabel: 'Kilimani • 0.5 km away',
    memberSince: 'Kilimani, Nairobi • 0.5 km away • Member since Oct 2025',
    statusLabel: 'Free today',
    freeToday: true,
    cardBio:
      'Product illustrator looking for an AA pour-over or spiced Kenyan chai buddy at The Arbor or a relaxed walk at Nairobi Arboretum.',
    fullBio:
      'Product illustrator and sketchbook regular looking for an afternoon Kenyan AA pour-over buddy at The Arbor or a relaxed walk through Nairobi Arboretum. Happy to talk shop about independent publishing, ceramics, or the best mandazi spots around Kilimani.',
    tags: ['Kenyan coffee', 'Sketching', 'Nature walks'],
    detailInterests: ['Kenyan coffee & chai', 'Sketching', 'Nature walks', 'Ceramics', 'Indie print'],
    topics: ['Coffee', 'Walks'],
    nextTime: 'Today, 3:30 PM',
    defaultSpot: 'The Arbor Cafe, Kilimani',
    openTimes: [
      { slot: 'Today, 3:30 PM', duration: 'Selected' },
      { slot: 'Tomorrow, 10:00 AM', duration: '45 min' },
      { slot: 'Sat, 11:00 AM', duration: '1 hr' },
      { slot: 'Sun, 2:00 PM', duration: 'Walk' },
    ],
    favoriteSpots: [
      { name: 'The Arbor Courtyard', address: '904 James Gichuru Rd • Garden tables' },
      { name: 'Nairobi Arboretum', address: 'State House Rd • Shaded loop trail' },
      { name: 'Connect Coffee Roasters', address: 'Riverside Drive • Patio bar' },
    ],
  },
  {
    id: 'otieno-ochieng',
    name: 'Otieno Ochieng',
    avatarUrl: '/src/assets/images/kenya_neighbor_otieno_1796143020967.jpg',
    neighborhood: 'Westlands',
    distanceLabel: 'Westlands • 1.2 km away',
    memberSince: 'Westlands, Nairobi • 1.2 km away • Member since Nov 2025',
    statusLabel: 'Thu evening',
    freeToday: false,
    cardBio:
      'Hosting a relaxed 4-person board game and Bao table at Artcaffe Westgate. Bringing a wooden Bao board and Catan; beginners karibu.',
    fullBio:
      'Hosting a relaxed 4-person board game and Bao table at Artcaffe Westgate. Bringing a carved wooden Bao board, Scrabble, and Catan; beginners are always welcome. Up for chatting about Kenyan tech, Benga vinyl, or single-origin espresso.',
    tags: ['Board games & Bao', 'Kenyan coffee'],
    detailInterests: ['Board games & Bao', 'Kenyan coffee', 'Strategy games', 'Benga vinyl'],
    topics: ['Board games', 'Coffee'],
    nextTime: 'Thu, 6:30 PM',
    defaultSpot: 'Artcaffe Westgate, Westlands',
    openTimes: [
      { slot: 'Thu, 6:30 PM', duration: '2 hrs' },
      { slot: 'Sat, 2:00 PM', duration: '1.5 hrs' },
      { slot: 'Sun, 11:00 AM', duration: 'Coffee' },
    ],
    favoriteSpots: [
      { name: 'Artcaffe Westgate', address: 'Mwanzi Rd • Window corner' },
      { name: 'K1 Klubhouse Courtyard', address: 'Ojijo Rd, Parklands • Outdoor deck' },
      { name: 'Spring Valley Coffee', address: 'Lower Kabete Rd • Terrace' },
    ],
  },
  {
    id: 'amina-hassan',
    name: 'Amina Hassan',
    avatarUrl: '/src/assets/images/kenya_neighbor_amina_1796143021986.jpg',
    neighborhood: 'Nyali, Mombasa',
    distanceLabel: 'Nyali, Mombasa • 0.8 km away',
    memberSince: 'Nyali, Mombasa • 0.8 km away • Member since Sep 2025',
    statusLabel: 'Free today',
    freeToday: true,
    cardBio:
      'Remote software engineer looking for quiet co-working company over Swahili kahawa tungu or iced hibiscus tea, plus a coastal lunch chat.',
    fullBio:
      'Remote software engineer looking for quiet laptop co-working company for two hours over spiced kahawa tungu or iced hibiscus tea, followed by a quick biriani or Swahili coastal lunch chat.',
    tags: ['Co-working', 'Kahawa & dawa', 'Tech'],
    detailInterests: ['Co-working', 'Kahawa & dawa', 'Tech & startups', 'Swahili cuisine'],
    topics: ['Co-working', 'Coffee'],
    nextTime: 'Today, 1:00 PM',
    defaultSpot: 'Cafesserie City Mall, Nyali',
    openTimes: [
      { slot: 'Today, 1:00 PM', duration: '2 hrs' },
      { slot: 'Tomorrow, 9:30 AM', duration: '2 hrs' },
      { slot: 'Fri, 12:30 PM', duration: 'Lunch' },
    ],
    favoriteSpots: [
      { name: 'Cafesserie City Mall', address: 'Links Rd, Nyali • Quiet indoor corner' },
      { name: 'Nyali Beach Boardwalk', address: '1st Ave, Nyali • Sunset walk' },
      { name: 'Jahazi Coffee House', address: 'Old Town, Mombasa • Courtyard' },
    ],
  },
  {
    id: 'kamau-njoroge',
    name: 'Kamau Njoroge',
    avatarUrl: '/src/assets/images/kenya_neighbor_kamau_1796143022057.jpg',
    neighborhood: 'Karen',
    distanceLabel: 'Karen • 2.1 km away',
    memberSince: 'Karen, Nairobi • 2.1 km away • Member since Aug 2025',
    statusLabel: 'Sat morning',
    freeToday: false,
    cardBio:
      'Browsing local bookshops on Saturday morning, then grabbing a Nyeri peaberry espresso at Tin Roof Cafe. Always up to swap East African reads.',
    fullBio:
      'Browsing Kenyan literature at local bookshops on Saturday morning, then grabbing a Nyeri peaberry espresso at Tin Roof Cafe. Always happy to swap East African book recommendations or talk classic Kenyan cinema.',
    tags: ['Books & film', 'Kenyan coffee'],
    detailInterests: ['Books & film', 'East African fiction', 'Nyeri coffee', 'Garden cafes'],
    topics: ['Books', 'Coffee'],
    nextTime: 'Sat, 10:30 AM',
    defaultSpot: 'Tin Roof Cafe, Karen',
    openTimes: [
      { slot: 'Sat, 10:30 AM', duration: '1 hr' },
      { slot: 'Sun, 10:00 AM', duration: '1.5 hrs' },
      { slot: 'Wed, 5:30 PM', duration: '45 min' },
    ],
    favoriteSpots: [
      { name: 'Tin Roof Cafe', address: 'Langata Rd, Karen • Shaded lawn' },
      { name: 'Karen Blixen Coffee Garden', address: 'Karen Rd • Acacia terrace' },
      { name: 'Oloolua Nature Trail', address: 'Karen • Morning forest loop' },
    ],
  },
  {
    id: 'zawadi-mutua',
    name: 'Zawadi Mutua',
    avatarUrl: '/src/assets/images/kenya_neighbor_zawadi_1796143023350.jpg',
    neighborhood: 'Lavington',
    distanceLabel: 'Lavington • 1.6 km away',
    memberSince: 'Lavington, Nairobi • 1.6 km away • Member since Oct 2025',
    statusLabel: 'Free today',
    freeToday: true,
    cardBio:
      'Karura Forest waterfall trails, 35mm film photography, and fresh cardamom mandazi stops. Looking for a late-afternoon walking partner.',
    fullBio:
      'Karura Forest waterfall walks, 35mm film photography, and neighborhood bakeries with warm cardamom mandazi. Looking for a late-afternoon walking partner around Karura Gate A or Sigiria trail.',
    tags: ['Nature walks', 'Film photo'],
    detailInterests: ['Nature walks', 'Film photo', 'Karura Forest', 'Chai & mandazi'],
    topics: ['Walks', 'Books'],
    nextTime: 'Today, 4:45 PM',
    defaultSpot: 'Karura Forest Gate A, Limuru Rd',
    openTimes: [
      { slot: 'Today, 4:45 PM', duration: '1 hr' },
      { slot: 'Sat, 9:00 AM', duration: 'Walk' },
      { slot: 'Sun, 3:00 PM', duration: '1.5 hrs' },
    ],
    favoriteSpots: [
      { name: 'Karura Forest Gate A', address: 'Limuru Rd • Main trailhead' },
      { name: 'The River Cafe', address: 'Karura Forest • Forest deck' },
      { name: 'Pallet Cafe Lavington', address: 'James Gichuru Rd • Garden' },
    ],
  },
  {
    id: 'kiprop-tanui',
    name: 'Kiprop Tanui',
    avatarUrl: '/src/assets/images/kenya_neighbor_kiprop_1796143022125.jpg',
    neighborhood: 'Milimani, Kisumu',
    distanceLabel: 'Milimani, Kisumu • 0.6 km away',
    memberSince: 'Milimani, Kisumu • 0.6 km away • Member since Nov 2025',
    statusLabel: 'Fri afternoon',
    freeToday: false,
    cardBio:
      'Audio producer and runner around Lake Victoria. Keen to meet fellow creatives for Friday afternoon patio co-working, chess, or lakeside walks.',
    fullBio:
      'Audio producer and morning runner around Milimani. Keen to meet fellow creatives for Friday afternoon patio co-working, a game of chess or Bao, or a sunset breeze walk down at Dunga Hill.',
    tags: ['Co-working', 'Chess', 'Kenyan chai'],
    detailInterests: ['Co-working', 'Chess', 'Kenyan chai & mandazi', 'Music production'],
    topics: ['Co-working', 'Board games'],
    nextTime: 'Fri, 2:00 PM',
    defaultSpot: 'Java House West End, Kisumu',
    openTimes: [
      { slot: 'Fri, 2:00 PM', duration: '2 hrs' },
      { slot: 'Sat, 4:30 PM', duration: 'Chess' },
      { slot: 'Mon, 10:30 AM', duration: '1.5 hrs' },
    ],
    favoriteSpots: [
      { name: 'Java House West End', address: 'Achieng Oneko Rd • Patio tables' },
      { name: 'Dunga Hill Camp', address: 'Dunga Beach Rd • Lakeside lawn' },
      { name: 'Impala Sanctuary Gate', address: 'Kisumu • Morning walk' },
    ],
  },
];

export const OPEN_TABLES: OpenTable[] = [
  {
    id: 'sketch-nyeri-coffee',
    title: 'Sketch & Nyeri Pour-Over',
    placeName: 'The Arbor Courtyard',
    city: 'Nairobi',
    area: 'Kilimani',
    address: '904 James Gichuru Rd, Nairobi',
    category: 'Cafes & Chai',
    locationAndTime: 'The Arbor Courtyard, Kilimani • Sun, 10:00 AM',
    schedule: 'Sun, 10:00 AM',
    goingCount: '4 going',
    goingNum: 4,
    imageUrl: '/src/assets/images/place_arbor_kilimani_1796146368388.jpg',
    description:
      'Bring a sketchbook or notebook for an hour of quiet drawing and casual conversation over single-origin Kenyan AA coffee.',
    whyVisit:
      'A lush, sun-dappled garden tucked away from busy roads with tall palms, bougainvillea, artisanal crafts, and great brunch tables for lingering with friends.',
    highlights: ['Garden courtyard', 'Kenyan AA pour-over', 'Artisan shop', 'Walk-in friendly'],
    bestTime: 'Late morning or golden hour',
    entryInfo: 'Free entry · Pay for what you order',
    hostName: 'Wanjiku Kamau',
  },
  {
    id: 'silent-reading-chai',
    title: 'Silent Reading & Masala Chai',
    placeName: 'Nairobi Arboretum',
    city: 'Nairobi',
    area: 'State House Rd',
    address: 'Arboretum Drive, off State House Rd, Nairobi',
    category: 'Parks & Trails',
    locationAndTime: 'Nairobi Arboretum • Wed, 5:00 PM',
    schedule: 'Wed, 5:00 PM',
    goingCount: '7 going',
    goingNum: 7,
    imageUrl: '/src/assets/images/place_arboretum_nairobi_1796146368022.jpg',
    description:
      'Bring whatever book you are currently reading, whether East African fiction or non-fiction. Forty minutes of quiet reading under the trees, followed by spiced chai.',
    whyVisit:
      'Over 30 hectares of shaded woodland right near the city center, with paved and dirt loops, picnic lawns, monkeys in the canopy, and peaceful space to breathe.',
    highlights: ['Shaded lawns', '300+ tree species', 'Picnic mats welcome', 'Birdwatching'],
    bestTime: 'Weekday late afternoon or Sunday',
    entryInfo: 'KES 65 citizen entry',
    hostName: 'Kamau Njoroge',
  },
  {
    id: 'karura-waterfall-walk',
    title: 'Morning Forest Trail & Mandazi',
    placeName: 'Karura Forest & The River Cafe',
    city: 'Nairobi',
    area: 'Limuru Rd',
    address: 'Karura Forest Gate A, Limuru Rd, Nairobi',
    category: 'Parks & Trails',
    locationAndTime: 'Karura Forest Gate A • Sat, 8:30 AM',
    schedule: 'Sat, 8:30 AM',
    goingCount: '6 going',
    goingNum: 6,
    imageUrl: '/src/assets/images/place_karura_river_cafe_1796146368601.jpg',
    description:
      'An easy 5 km walk past the Karura waterfall and Mau Mau caves, finishing on the wooden deck at The River Cafe for hot chai and cardamom mandazi.',
    whyVisit:
      'Nairobi’s beloved urban forest sanctuary with shaded red-earth trails, bike rentals, waterfalls, and an elevated open-air cafe deck right inside the canopy.',
    highlights: ['Waterfall trail', 'Forest cafe deck', 'Bike rentals', 'Safe marked paths'],
    bestTime: 'Saturday or Sunday morning (8 AM to 11 AM)',
    entryInfo: 'KES 100 citizen park entry',
    hostName: 'Zawadi Mutua',
  },
  {
    id: 'k1-flea-bao',
    title: 'Sunday Craft Market & Bao Table',
    placeName: 'K1 Klubhouse Courtyard',
    city: 'Nairobi',
    area: 'Parklands',
    address: 'Ojijo Rd, Parklands, Nairobi',
    category: 'Markets & Music',
    locationAndTime: 'K1 Courtyard, Parklands • Sun, 1:00 PM',
    schedule: 'Sun, 1:00 PM',
    goingCount: '5 going',
    goingNum: 5,
    imageUrl: '/src/assets/images/place_k1_courtyard_1796146369470.jpg',
    description:
      'Browse Kenyan woven baskets, vinyl records, and local crafts at the Sunday flea market, then pull up a stool for Bao, Scrabble, and grilled platters.',
    whyVisit:
      'One of Nairobi’s liveliest open-air weekend gathering spots with indie makers, live acoustic bands, good food, and long shared courtyard tables.',
    highlights: ['Sunday flea market', 'Live acoustic sets', 'Board games & Bao', 'Local food'],
    bestTime: 'Sunday afternoon (12 PM to 5 PM)',
    entryInfo: 'Free entry',
    hostName: 'Otieno Ochieng',
  },
  {
    id: 'oldtown-kahawa-walk',
    title: 'Kahawa Tungu & Old Town Walk',
    placeName: 'Jahazi Coffee House & Waterfront',
    city: 'Mombasa',
    area: 'Old Town',
    address: 'Ndia Kuu Rd, Old Town, Mombasa',
    category: 'Lakeside & Coast',
    locationAndTime: 'Jahazi Coffee House, Old Town • Fri, 4:30 PM',
    schedule: 'Fri, 4:30 PM',
    goingCount: '5 going',
    goingNum: 5,
    imageUrl: '/src/assets/images/place_oldtown_mombasa_1796146370686.jpg',
    description:
      'Meet in the breezy Swahili courtyard for freshly brewed spiced kahawa tungu and halwa, followed by an easy sunset walk past carved doors toward Fort Jesus.',
    whyVisit:
      'Rich coastal heritage, coral-stone architecture, warm Swahili hospitality, and ocean breeze views as the late-afternoon light hits Mombasa Old Town.',
    highlights: ['Spiced kahawa tungu', 'Carved Swahili doors', 'Oceanfront breeze', 'Heritage walk'],
    bestTime: 'Late afternoon before sunset',
    entryInfo: 'Free courtyard entry',
    hostName: 'Amina Hassan',
  },
  {
    id: 'dunga-sunset-jam',
    title: 'Lakeside Sunset & Acoustic Jam',
    placeName: 'Dunga Hill Camp',
    city: 'Kisumu',
    area: 'Dunga Beach',
    address: 'Dunga Beach Rd, Lake Victoria, Kisumu',
    category: 'Lakeside & Coast',
    locationAndTime: 'Dunga Hill Camp, Kisumu • Sat, 5:00 PM',
    schedule: 'Sat, 5:00 PM',
    goingCount: '8 going',
    goingNum: 8,
    imageUrl: '/src/assets/images/place_dunga_kisumu_1796146369962.jpg',
    description:
      'Watch fishing boats glide across Lake Victoria from the grassy lawn, share fresh grilled tilapia or Kenyan tea, and enjoy relaxed weekend acoustic music.',
    whyVisit:
      'The best golden-hour viewpoint on Lake Victoria in Kisumu, with wide green lawns, wooden picnic benches, cool lake breeze, and a friendly crowd.',
    highlights: ['Lake Victoria sunset', 'Grassy picnic lawn', 'Fresh grilled fish', 'Chill live music'],
    bestTime: 'Golden hour (4:30 PM to 7:00 PM)',
    entryInfo: 'Free entry · Casual dining',
    hostName: 'Kiprop Tanui',
  },
];
