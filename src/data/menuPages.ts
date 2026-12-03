import { IMAGES } from '../assets/images';
import { KenyanCity } from '../types';

export interface ActivityGuide {
  slug: string;
  topic: string;
  label: string;
  title: string;
  kicker: string;
  subtitle: string;
  description: string;
  imageUrl: string;
  typicalDuration: string;
  typicalBudget: string;
  bestHours: string;
  favoriteSpots: Array<{ name: string; area: string; note: string }>;
  etiquetteTips: string[];
  tableKeywords: string[];
}

export interface CityGuide {
  slug: string;
  city: KenyanCity;
  neighborhood: string;
  menuLabel: string;
  tagline: string;
  description: string;
  imageUrl: string;
  bestHours: string;
  gettingAround: string;
  vibeNotes: string[];
  signatureSpots: Array<{ name: string; kind: string; tableId?: string }>;
}

export const ACTIVITY_GUIDES: ActivityGuide[] = [
  {
    slug: 'coffee',
    topic: 'Coffee',
    label: 'Coffee & chai',
    title: 'Coffee & Chai Tables',
    kicker: 'Activity guide · Coffee & chai',
    subtitle: 'Nyeri AA pour-overs, cardamom masala chai, and relaxed garden tables.',
    description:
      'Meet a neighbor for 45 minutes over freshly roasted Kenyan beans or spiced dawa tea. No networking decks or awkward pitches — just unhurried conversation at bright courtyard cafes.',
    imageUrl: IMAGES.placeArborKilimani,
    typicalDuration: '45–60 min',
    typicalBudget: 'KES 350–650 (pay your own cup)',
    bestHours: '10:00 AM – 4:30 PM',
    favoriteSpots: [
      { name: 'The Arbor Courtyard', area: 'Kilimani, Nairobi', note: 'Sunny garden tables & Kenyan AA pour-over' },
      { name: 'Connect Coffee Roasters', area: 'Riverside, Nairobi', note: 'Quiet patio bar & single-origin flights' },
      { name: 'Jahazi Coffee House', area: 'Old Town, Mombasa', note: 'Spiced kahawa tungu & coastal halwa' },
      { name: 'Tin Roof Cafe', area: 'Karen, Nairobi', note: 'Shaded lawn & Nyeri peaberry espresso' },
    ],
    etiquetteTips: [
      'Pick a bright public courtyard table and confirm the exact cafe branch before leaving.',
      'Everyone orders and pays for their own cup at the counter.',
      'Feel free to keep first meetups to 45 minutes so both schedules stay light.',
    ],
    tableKeywords: ['coffee', 'chai', 'kahawa', 'cafes'],
  },
  {
    slug: 'walks',
    topic: 'Walks',
    label: 'Nature walks',
    title: 'Nature Walks & Forest Trails',
    kicker: 'Activity guide · Walks',
    subtitle: 'Morning loops under Karura trees, Nairobi Arboretum paths, and oceanfront strolls.',
    description:
      'Easy-paced walks where conversation flows naturally without sitting across a table. Most loops take 60 to 90 minutes and end near a spot for fresh mandazi or tea.',
    imageUrl: IMAGES.kenyaKaruraWalk,
    typicalDuration: '60–90 min',
    typicalBudget: 'KES 0–200 citizen gate entry',
    bestHours: '8:00 AM – 11:00 AM or 4:30 PM',
    favoriteSpots: [
      { name: 'Karura Forest Gate A', area: 'Limuru Rd, Nairobi', note: 'Marked red-earth waterfall & cave trails' },
      { name: 'Nairobi Arboretum', area: 'State House Rd, Nairobi', note: 'Shaded 30-hectare woodland loops' },
      { name: 'Nyali Beach Boardwalk', area: 'Nyali, Mombasa', note: 'Breezy golden-hour coastal footpath' },
      { name: 'Oloolua Nature Trail', area: 'Karen, Nairobi', note: 'Cool indigenous forest & bamboo grove' },
    ],
    etiquetteTips: [
      'Always meet right at the main manned park gate or trailhead cafe.',
      'Wear comfortable trainers and carry a bottle of water.',
      'Agree on the loop distance (3 km or 5 km) in your request note.',
    ],
    tableKeywords: ['walk', 'trail', 'karura', 'arboretum', 'parks'],
  },
  {
    slug: 'board-games',
    topic: 'Board games',
    label: 'Board games & Bao',
    title: 'Bao & Board Game Tables',
    kicker: 'Activity guide · Board games & Bao',
    subtitle: 'Carved wooden Bao boards, Catan, Scrabble, and casual chess across neighborhood patios.',
    description:
      'Zero small-talk pressure: pull up a chair around a wooden Bao board, Catan hex map, or chessboard. Hosts bring the boards and walk newcomers through the rules in five minutes.',
    imageUrl: IMAGES.kenyaBaoCoffeeTable,
    typicalDuration: '90–120 min',
    typicalBudget: 'Free table (order a drink or snack)',
    bestHours: '5:30 PM weekdays or Sat/Sun afternoons',
    favoriteSpots: [
      { name: 'Artcaffe Westgate', area: 'Westlands, Nairobi', note: 'Evening 4-seat Bao & Scrabble corner' },
      { name: 'K1 Klubhouse Courtyard', area: 'Parklands, Nairobi', note: 'Sunday flea market & long courtyard tables' },
      { name: 'Java House West End', area: 'Milimani, Kisumu', note: 'Patio chess & weekend strategy games' },
    ],
    etiquetteTips: [
      'Mention whether you already play or want a beginner-friendly table.',
      'Boards and pieces are brought by the host — just show up on time.',
      'Great format for small groups of 2 to 6 neighbors.',
    ],
    tableKeywords: ['bao', 'board', 'game', 'chess', 'markets'],
  },
  {
    slug: 'co-working',
    topic: 'Co-working',
    label: 'Co-working',
    title: 'Quiet Co-working & Kahawa',
    kicker: 'Activity guide · Co-working',
    subtitle: 'Focused two-hour laptop sessions followed by shared lunch, chai, or coastal coffee.',
    description:
      'Work alongside remote engineers, designers, writers, and students at quiet neighborhood cafes with dependable Wi-Fi and plug points — then close laptops for a real lunch chat.',
    imageUrl: IMAGES.neighborAmina,
    typicalDuration: '2 hrs focus + 30 min break',
    typicalBudget: 'Free seat (order coffee or lunch)',
    bestHours: '9:30 AM – 1:30 PM or 2:00 PM – 4:30 PM',
    favoriteSpots: [
      { name: 'Cafesserie City Mall', area: 'Nyali, Mombasa', note: 'Quiet indoor power outlets & iced hibiscus tea' },
      { name: 'Pallet Cafe', area: 'Lavington, Nairobi', note: 'Calm garden tables & fast Wi-Fi' },
      { name: 'Java House West End', area: 'Milimani, Kisumu', note: 'Bright morning patio tables' },
      { name: 'Rift Valley Roasters', area: 'Milimani, Nakuru', note: 'Sunny veranda for mid-morning focus' },
    ],
    etiquetteTips: [
      'Share your preferred rhythm (for example: two 50-minute focus sprints then tea).',
      'Bring earphones if you have a short call, and pick tables with easy power sockets.',
      'Keep group size to 2–4 so conversation after work stays personal.',
    ],
    tableKeywords: ['co-working', 'coworking', 'laptop', 'cafes'],
  },
];

export const CITY_GUIDES: CityGuide[] = [
  {
    slug: 'kilimani',
    city: 'Nairobi',
    neighborhood: 'Kilimani',
    menuLabel: 'Nairobi · Kilimani',
    tagline: 'Garden cafes, sketchbooks, and leafy afternoon walks',
    description:
      'Kilimani is packed with quiet garden courtyards tucked just off Ngong Road and James Gichuru. Neighbors here gather for Nyeri AA pour-overs, sketching sessions, and easy walks over to the Arboretum.',
    imageUrl: IMAGES.placeArborKilimani,
    bestHours: '10:00 AM – 5:00 PM',
    gettingAround: 'Accessible via Ngong Rd, Argwings Kodhek Rd, and James Gichuru Rd.',
    vibeNotes: [
      'Shaded garden tables with plenty of outdoor seating',
      'Walkable links toward State House Rd and Arboretum',
      'Welcoming mix of illustrators, product builders, and readers',
    ],
    signatureSpots: [
      { name: 'The Arbor Courtyard', kind: 'Garden coffee & crafts', tableId: 'sketch-nyeri-coffee' },
      { name: 'Nairobi Arboretum', kind: 'Shaded walking trails', tableId: 'silent-reading-chai' },
      { name: 'Connect Coffee Roasters', kind: 'Patio pour-over bar' },
    ],
  },
  {
    slug: 'westlands',
    city: 'Nairobi',
    neighborhood: 'Westlands',
    menuLabel: 'Nairobi · Westlands',
    tagline: 'Bao nights, Sunday craft markets, and espresso corners',
    description:
      'From late-afternoon Bao tables at Westgate to Sunday market stalls and live acoustic sets down in Parklands, Westlands makes it effortless to drop in after work or on the weekend.',
    imageUrl: IMAGES.kenyaBaoCoffeeTable,
    bestHours: '5:00 PM – 8:00 PM weekdays · Sun afternoons',
    gettingAround: 'Centered around Mwanzi Rd, Westgate, and Ojijo Rd near Expressway exits.',
    vibeNotes: [
      'Lively board game and Bao tables after 5 PM',
      'Sunday open-air craft market and acoustic music at K1',
      'Well-lit cafes easy to reach by matatu or cab',
    ],
    signatureSpots: [
      { name: 'K1 Klubhouse Courtyard', kind: 'Sunday market & Bao', tableId: 'k1-flea-bao' },
      { name: 'Artcaffe Westgate', kind: 'Window corner board games' },
      { name: 'Spring Valley Coffee', kind: 'Terrace espresso' },
    ],
  },
  {
    slug: 'lavington',
    city: 'Nairobi',
    neighborhood: 'Lavington',
    menuLabel: 'Nairobi · Lavington',
    tagline: 'Shaded Karura forest loops, bakeries, and calm garden corners',
    description:
      'Quiet tree-lined streets connecting easily to Karura Forest Gate A and Sigiria trails. Expect early morning trail walks, 35mm film strolls, and warm cardamom mandazi stops afterwards.',
    imageUrl: IMAGES.placeKaruraRiverCafe,
    bestHours: '8:00 AM – 11:30 AM & 4:00 PM – 6:00 PM',
    gettingAround: 'Easy access along James Gichuru Rd, Convent Dr, and Limuru Rd to Karura Gate A.',
    vibeNotes: [
      'Morning forest walks with safe marked loops',
      'Calm garden cafes ideal for quiet laptop co-working',
      'Relaxed weekend pace for walkers and photographers',
    ],
    signatureSpots: [
      { name: 'Karura Forest & The River Cafe', kind: 'Waterfall trail & deck', tableId: 'karura-waterfall-walk' },
      { name: 'Pallet Cafe Lavington', kind: 'Garden co-working' },
      { name: 'Sigiria Forest Gate', kind: 'Shaded morning trail' },
    ],
  },
  {
    slug: 'karen',
    city: 'Nairobi',
    neighborhood: 'Karen',
    menuLabel: 'Nairobi · Karen',
    tagline: 'Independent bookshops, acacia lawns, and Oloolua mornings',
    description:
      'Unhurried weekend mornings among tall acacia trees, local bookshops, and open-air lawns. Ideal for slow East African fiction swaps, garden espresso, and peaceful forest trails.',
    imageUrl: IMAGES.placeArboretumNairobi,
    bestHours: '9:30 AM – 1:00 PM',
    gettingAround: 'Along Langata Rd, Karen Rd, and Ngong–Karen link roads.',
    vibeNotes: [
      'Unhurried bookshop browsing and reading circles',
      'Wide open garden tables with morning sunshine',
      'Access to Oloolua Nature Trail & Giraffe Centre loops',
    ],
    signatureSpots: [
      { name: 'Tin Roof Cafe', kind: 'Shaded lawn & Nyeri espresso' },
      { name: 'Karen Blixen Coffee Garden', kind: 'Acacia terrace' },
      { name: 'Oloolua Nature Trail', kind: 'Morning forest loop' },
    ],
  },
  {
    slug: 'nyali',
    city: 'Mombasa',
    neighborhood: 'Nyali, Mombasa',
    menuLabel: 'Mombasa · Nyali',
    tagline: 'Coastal kahawa tungu, quiet laptop mornings, and ocean-breeze walks',
    description:
      'Blend productive morning co-working near Links Road with golden-hour walks along Nyali Beach Boardwalk or hop across Nyali Bridge into Mombasa Old Town for spiced kahawa tungu.',
    imageUrl: IMAGES.placeOldtownMombasa,
    bestHours: '9:30 AM – 12:30 PM & 4:30 PM – 6:30 PM',
    gettingAround: 'Connected via Links Rd, 1st Ave Nyali, and Nyali Bridge toward Old Town.',
    vibeNotes: [
      'Airy co-working cafes with reliable power and Wi-Fi',
      'Late-afternoon Swahili courtyard kahawa & heritage walks',
      'Friendly community of coastal creatives and remote builders',
    ],
    signatureSpots: [
      { name: 'Jahazi Coffee House & Waterfront', kind: 'Old Town spiced kahawa', tableId: 'oldtown-kahawa-walk' },
      { name: 'Cafesserie City Mall', kind: 'Quiet co-working corner' },
      { name: 'Nyali Beach Boardwalk', kind: 'Sunset ocean walk' },
    ],
  },
  {
    slug: 'milimani',
    city: 'Kisumu',
    neighborhood: 'Milimani, Kisumu',
    menuLabel: 'Kisumu · Milimani',
    tagline: 'Lake Victoria golden hours, patio chess, and acoustic sundowners',
    description:
      'Tree-shaded Milimani avenues meet the breezy shores of Lake Victoria. Neighbors meet for afternoon patio co-working and chess around West End before heading down to Dunga Hill for sunset.',
    imageUrl: IMAGES.placeDungaKisumu,
    bestHours: '2:00 PM – 6:30 PM',
    gettingAround: 'Easy tuk-tuk or boda rides between Achieng Oneko Rd, Milimani, and Dunga Beach Rd.',
    vibeNotes: [
      'Sunset lakeside lawns overlooking fishing boats',
      'Relaxed chess, Bao, and creative audio/music hangouts',
      'Warm hospitality and breezy afternoon patios',
    ],
    signatureSpots: [
      { name: 'Dunga Hill Camp', kind: 'Lakeside sunset & acoustic jam', tableId: 'dunga-sunset-jam' },
      { name: 'Java House West End', kind: 'Patio co-working & chess' },
      { name: 'Impala Sanctuary Gate', kind: 'Morning lakeside walk' },
    ],
  },
];

export function getActivityBySlug(slug: string | undefined): ActivityGuide | undefined {
  if (!slug) return undefined;
  return ACTIVITY_GUIDES.find((a) => a.slug === slug);
}

export function getCityGuideBySlug(slug: string | undefined): CityGuide | undefined {
  if (!slug) return undefined;
  return CITY_GUIDES.find((c) => c.slug === slug);
}

export function getCitySlugByNeighborhood(neighborhood: string): string | undefined {
  const lower = neighborhood.toLowerCase();
  const match = CITY_GUIDES.find(
    (c) =>
      c.neighborhood.toLowerCase() === lower ||
      c.slug === lower ||
      lower.includes(c.slug),
  );
  return match?.slug;
}
