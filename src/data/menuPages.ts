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
      'Meet a neighbor for 45 minutes over freshly roasted Kenyan beans or spiced dawa tea. No networking decks or awkward pitches, just unhurried conversation at bright courtyard cafes.',
    imageUrl: IMAGES.kenyaChaiTable,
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
      'Boards and pieces are brought by the host; just show up on time.',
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
      'Work alongside remote engineers, designers, writers, and students at quiet neighborhood cafes with dependable Wi-Fi and plug points, then close laptops for a real lunch chat.',
    imageUrl: IMAGES.kenyaAcousticCowork,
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
  {
    slug: 'books-film',
    topic: 'Books',
    label: 'Books & film',
    title: 'Books, Film & Reading Tables',
    kicker: 'Activity guide · Books & film',
    subtitle: 'Silent reading hours, local book swaps, documentary chats, and post-screening chai.',
    description:
      'Bring whatever book is in your bag for an hour of quiet reading followed by relaxed conversation, or meet fellow cinema lovers to unpack Kenyan indie films, classics, and festivals.',
    imageUrl: IMAGES.kenyaBookshopReading,
    typicalDuration: '60–90 min',
    typicalBudget: 'Free table (order tea or coffee)',
    bestHours: '11:00 AM – 4:00 PM or Sat/Sun afternoons',
    favoriteSpots: [
      { name: 'Bookstop Yaya Centre', area: 'Kilimani, Nairobi', note: 'Independent bookshop & nearby courtyard cafes' },
      { name: 'Nairobi National Museum Courtyard', area: 'Museum Hill, Nairobi', note: 'Calm lawns for reading & art-house chats' },
      { name: 'Prestige Plaza Courtyard', area: 'Ngong Rd, Nairobi', note: 'Easy pre- and post-screening coffee meetup' },
      { name: 'Alliance Française Garden', area: 'CBD, Nairobi', note: 'Film nights, cultural screenings & terrace tea' },
    ],
    etiquetteTips: [
      'Silent reading tables usually start with 45 minutes of quiet reading before optional chat.',
      'Bring a book you want to swap or just your current read — e-readers welcome too.',
      'For film meetups, confirm whether the chat is spoiler-free or post-screening.',
    ],
    tableKeywords: ['book', 'read', 'reading', 'library', 'film', 'cinema', 'museum'],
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
    imageUrl: IMAGES.kenyaBookshopReading,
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
    imageUrl: IMAGES.kenyaAcousticCowork,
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
      { name: 'Impala Sanctuary Gate', kind: 'Morning lakeside walk', tableId: 'kisumu-impala-sanctuary' },
    ],
  },
  {
    slug: 'nairobi-cbd',
    city: 'Nairobi',
    neighborhood: 'CBD & Museum Hill',
    menuLabel: 'Nairobi · CBD & Museum Hill',
    tagline: 'National museums, historic towers, city parks, and central markets',
    description:
      'Nairobi’s civic core links Museum Hill, City Square, and Nairobi City Park with easy matatu and SGR access. Ideal for heritage museum mornings, quiet reading at the central library, and afternoon walks past KICC.',
    imageUrl: IMAGES.kenyaMuseumCourtyard,
    bestHours: '9:30 AM – 4:30 PM',
    gettingAround: 'Walkable between Moi Avenue, Museum Hill, and Uhuru Park via Uhuru Highway and Kenyatta Ave.',
    vibeNotes: [
      'Natural history galleries, railway heritage, and rooftop city views',
      'Free public browsing at City Market and quiet study at Central Library',
      'Direct gateway to Nairobi National Park on Lang’ata and Magadi roads',
    ],
    signatureSpots: [
      { name: 'Nairobi National Museum', kind: 'Natural history & art', tableId: 'nairobi-national-museum' },
      { name: 'KICC / City Hall Nairobi', kind: 'Panoramic tower views', tableId: 'kicc-city-hall-nairobi' },
      { name: 'Nairobi Central Library', kind: 'Quiet reading space', tableId: 'nairobi-central-library' },
    ],
  },
  {
    slug: 'mombasa-old-town',
    city: 'Mombasa',
    neighborhood: 'Old Town & Mombasa Island',
    menuLabel: 'Mombasa · Old Town',
    tagline: 'Carved Swahili doors, Fort Jesus heritage, and spiced kahawa tungu',
    description:
      'Centuries of Indian Ocean maritime trade come alive along the narrow coral-stone alleys of Mombasa Island. Pair an afternoon walk past Fort Jesus and carved wooden balconies with fresh halwa and kahawa tungu.',
    imageUrl: IMAGES.kenyaHeritageFort,
    bestHours: '4:00 PM – 6:30 PM',
    gettingAround: 'Easy tuk-tuk or walking routes from Ndia Kuu Rd, Fort Jesus, and Likoni Ferry.',
    vibeNotes: [
      'UNESCO-listed 16th-century Fort Jesus overlooking the harbor',
      'Swahili House architecture and breezy waterfront seating',
      'Madaraka Express SGR and Moi International Airport connections',
    ],
    signatureSpots: [
      { name: 'Fort Jesus', kind: 'UNESCO 16th-century fort', tableId: 'fort-jesus' },
      { name: 'Jahazi Coffee House & Waterfront', kind: 'Spiced kahawa tungu', tableId: 'oldtown-kahawa-walk' },
      { name: 'Swahili House (Mombasa)', kind: 'Historic house museum', tableId: 'swahili-house-mombasa' },
    ],
  },
  {
    slug: 'nakuru',
    city: 'Nakuru',
    neighborhood: 'Nakuru & Milimani',
    menuLabel: 'Nakuru · Rift Valley',
    tagline: 'Flamingo soda lakes, Menengai Crater views, and highland coffee',
    description:
      'Set in the heart of the Great Rift Valley, Nakuru pairs sunlit Milimani verandas with quick access to Lake Nakuru National Park, Menengai Crater rim hikes, and geothermal lakes across the valley floor.',
    imageUrl: IMAGES.kenyaRiftFlamingos,
    bestHours: '8:00 AM – 11:30 AM & 4:00 PM – 6:00 PM',
    gettingAround: 'Centered around Milimani, Kenyatta Ave, and Menengai Crater Rd.',
    vibeNotes: [
      'Flamingo flocks and black-and-white rhino sanctuary at Lake Nakuru',
      'Free crater rim walks and panoramic Rift Valley vistas at Menengai',
      'Relaxed coffee roasteries ideal for remote work and trail planning',
    ],
    signatureSpots: [
      { name: 'Lake Nakuru National Park', kind: 'Flamingos & Baboon Hill', tableId: 'lake-nakuru-national-park' },
      { name: 'Menengai Crater Rim', kind: 'Free geothermal viewpoint', tableId: 'menengai-crater-rim' },
      { name: 'Rift Valley Roasters & Lookout', kind: 'Milimani pour-over', tableId: 'nakuru-menengai-coffee' },
    ],
  },
  {
    slug: 'eldoret',
    city: 'Eldoret',
    neighborhood: 'Eldoret & Elgon View',
    menuLabel: 'Eldoret · Uasin Gishu',
    tagline: 'Highland running trails, cypress forests, and cool morning tea',
    description:
      'Kenya’s highland athletics capital sits in Uasin Gishu, offering crisp morning air, Kaptagat forest trails, and easy weekend day trips toward Mount Elgon and Saiwa Swamp.',
    imageUrl: IMAGES.kenyaKaruraWalk,
    bestHours: '7:30 AM – 11:00 AM',
    gettingAround: 'Accessible via Eldoret–Kaptagat Rd, Elgon View, and Uganda Rd.',
    vibeNotes: [
      'Cool highland mornings popular with runners and walkers',
      'Shaded cypress gardens and Kenyan milky tea stops',
      'Gateway to western highlands, Kitale, and Mt Elgon',
    ],
    signatureSpots: [
      { name: 'Poa Place & Kaptagat Trail', kind: 'Highland forest walk & tea', tableId: 'eldoret-kaptagat-trail' },
      { name: 'Eldoret Town Walk', kind: 'Highland city stroll', tableId: 'eldoret-town' },
    ],
  },
  {
    slug: 'diani',
    city: 'Diani',
    neighborhood: 'Diani Beach',
    menuLabel: 'Kwale · Diani Beach',
    tagline: 'White coral sands, turquoise lagoons, dhows, and kitesurf winds',
    description:
      'Stretching along Kenya’s South Coast in Kwale County, Diani blends calm reef-sheltered swimming with kitesurfing, sunset dhow sails, and quick inland trips to Shimba Hills and Mwaluganje.',
    imageUrl: IMAGES.kenyaCoastDiani,
    bestHours: '7:00 AM – 10:30 AM & 4:00 PM – 6:30 PM',
    gettingAround: 'Tuk-tuks and matatus run continuously along Diani Beach Rd and from Ukunda Airstrip.',
    vibeNotes: [
      'Miles of free public white-sand shoreline from Silversands to Galu',
      'Steady Oct–Mar trade winds for kitesurfing and windsurfing',
      'Easy day trips to Wasini Island and Kisite-Mpunguti Marine Park',
    ],
    signatureSpots: [
      { name: 'Diani Beach', kind: 'White-sand shoreline & dhows', tableId: 'diani-beach' },
      { name: 'Silversands Beach', kind: 'Calm south coast swim', tableId: 'silversands-beach' },
    ],
  },
  {
    slug: 'lamu',
    city: 'Lamu',
    neighborhood: 'Lamu Old Town & Shela',
    menuLabel: 'Lamu · Old Town & Shela',
    tagline: 'UNESCO coral-stone alleys, donkey lanes, dhows, and calm sandbanks',
    description:
      'East Africa’s oldest living Swahili settlement has no private cars, only shaded coral-stone verandas, carved wooden doors, donkeys, and traditional wooden dhows gliding between Lamu Old Town, Shela, and Manda.',
    imageUrl: IMAGES.placeOldtownMombasa,
    bestHours: '8:30 AM – 11:00 AM & 4:30 PM – 6:30 PM',
    gettingAround: 'On foot, by donkey path between Lamu Town and Shela, or by dhow and water taxi from Manda airstrip.',
    vibeNotes: [
      'UNESCO World Heritage Swahili architecture and Lamu Museum',
      'Peaceful Shela Beach sandbanks and late-afternoon dhow sails',
      'Annual Lamu Cultural Festival celebrating poetry, dhows, and craft',
    ],
    signatureSpots: [
      { name: 'Lamu Old Town', kind: 'UNESCO Swahili settlement', tableId: 'lamu-old-town' },
      { name: 'Shela Beach', kind: 'Calm sandbanks & dhow cruises', tableId: 'shela-beach' },
      { name: 'Lamu Museum', kind: 'Swahili maritime heritage', tableId: 'lamu-museum' },
    ],
  },
  {
    slug: 'malindi',
    city: 'Malindi',
    neighborhood: 'Malindi & Gedi',
    menuLabel: 'Kilifi · Malindi',
    tagline: 'Marine park coral gardens, ancient Gedi ruins, and coastal breezes',
    description:
      'A historic north-coast resort town blending Italian-Kenyan cafe culture with pristine coral gardens at Malindi Marine National Park and the 10th-century Swahili stone ruins of Gedi.',
    imageUrl: IMAGES.kenyaHeritageFort,
    bestHours: '8:30 AM – 12:00 PM & 4:00 PM – 6:00 PM',
    gettingAround: 'Tuk-tuks connect Malindi town, Marine Park beaches, and the Mombasa–Malindi highway toward Gedi.',
    vibeNotes: [
      'Glass-bottom boat rides and snorkeling over coral gardens',
      'UNESCO Historic Town and Archaeological Site of Gedi nearby',
      'Seasonal whale shark sightings and Arabuko Sokoke forest trails',
    ],
    signatureSpots: [
      { name: 'Malindi Marine National Park', kind: 'Coral gardens & snorkeling', tableId: 'malindi-marine-national-park' },
      { name: 'Ruins of Gedi', kind: 'UNESCO Swahili ruins', tableId: 'ruins-of-gedi' },
      { name: 'Malindi Beach', kind: 'North coast shore', tableId: 'malindi-beach' },
    ],
  },
  {
    slug: 'watamu',
    city: 'Watamu',
    neighborhood: 'Watamu Marine Coast',
    menuLabel: 'Kilifi · Watamu',
    tagline: 'Sea turtle nesting bays, mangrove creeks, and coastal dry forest',
    description:
      'Set beside a protected marine park and Mida Creek mangroves, Watamu draws swimmers, paddleboarders, and birdwatchers to quiet coves and the rare coastal woodland of Arabuko Sokoke.',
    imageUrl: IMAGES.kenyaAcousticCowork,
    bestHours: '7:30 AM – 11:30 AM & 4:00 PM – 6:00 PM',
    gettingAround: 'Easy tuk-tuk and boda hops between Watamu village, Turtle Bay, Mida Creek, and Arabuko Sokoke.',
    vibeNotes: [
      'Protected marine reserve with sea turtles, dolphins, and coral reefs',
      'Flat-water and reef kitesurfing conditions from October to March',
      'Rare Sokoke scops owl and elephant-shrew habitats next door',
    ],
    signatureSpots: [
      { name: 'Watamu Marine National Park', kind: 'Turtle bays & coral reef', tableId: 'watamu-marine-national-park' },
      { name: 'Watamu Beach', kind: 'White sand & tide pools', tableId: 'watamu-beach' },
      { name: 'Arabuko Sokoke National Park', kind: 'Coastal forest birding', tableId: 'arabuko-sokoke-national-park' },
    ],
  },
  {
    slug: 'kilifi',
    city: 'Kilifi',
    neighborhood: 'Kilifi Creek & Kaya',
    menuLabel: 'Kilifi · Creek & Kaya',
    tagline: 'Breezy creek beaches, Mnarani ruins, and sacred Mijikenda forests',
    description:
      'Framed by a deep coastal creek between Mombasa and Malindi, Kilifi offers calm beaches, 14th-century Mnarani Swahili ruins, and access to sacred Mijikenda Kaya forests.',
    imageUrl: IMAGES.placeArboretumNairobi,
    bestHours: '9:00 AM – 12:00 PM & 4:30 PM – 6:30 PM',
    gettingAround: 'Located along the B8 coastal highway with tuk-tuks linking Bofa Beach, Kilifi Bridge, and Rabai.',
    vibeNotes: [
      'Quiet public beaches and sailing along Kilifi Creek',
      'Ancient coastal heritage at Mnarani Ruins and Rabai Museum',
      'UNESCO-recognized Mijikenda Kaya sacred forests (visit with permission)',
    ],
    signatureSpots: [
      { name: 'Kilifi Beach', kind: 'Creek & reef shore', tableId: 'kilifi-beach' },
      { name: 'Mnarani Ruins', kind: 'Swahili mosque & tombs', tableId: 'mnarani-ruins' },
      { name: 'Sacred Mijikenda Kaya Forests', kind: 'UNESCO sacred forests', tableId: 'sacred-mijikenda-kaya-forests' },
    ],
  },
  {
    slug: 'naivasha',
    city: 'Naivasha',
    neighborhood: 'Naivasha & Rift Lakes',
    menuLabel: 'Nakuru · Naivasha',
    tagline: 'Freshwater lake shores, Hell’s Gate gorges, and Mount Longonot hikes',
    description:
      'Just northwest of Nairobi down the Rift escarpment, Naivasha is a weekend favorite for lakeside birding, cycling past zebras in Hell’s Gate National Park, and climbing Mount Longonot’s crater rim.',
    imageUrl: IMAGES.kenyaHellsGateCycling,
    bestHours: '7:30 AM – 11:30 AM & 4:30 PM – 6:30 PM',
    gettingAround: 'Accessible via the Nairobi–Nakuru highway and Moi South Lake Rd around Lake Naivasha.',
    vibeNotes: [
      'Walking, cycling, and rock climbing inside geothermal Hell’s Gate',
      'Hippo-dotted freshwater shores at Lake Naivasha and Crater Lake',
      'Sunrise crater-rim loops up extinct Mount Longonot',
    ],
    signatureSpots: [
      { name: 'Hell’s Gate National Park', kind: 'Gorges, cycling & cliffs', tableId: 'hells-gate-national-park' },
      { name: 'Mount Longonot National Park', kind: 'Volcano crater hike', tableId: 'mount-longonot-national-park' },
      { name: 'Lake Naivasha', kind: 'Freshwater lake & birding', tableId: 'lake-naivasha' },
    ],
  },
  {
    slug: 'nanyuki',
    city: 'Nanyuki',
    neighborhood: 'Nanyuki & Laikipia',
    menuLabel: 'Laikipia · Nanyuki',
    tagline: 'Equator mornings, Mount Kenya north slopes, and wildlife conservancies',
    description:
      'Sitting right on the equator beneath Mount Kenya’s jagged peaks, Nanyuki is the springboard to Ngare Ndare Forest, Ol Pejeta Conservancy, and community-led wildlife landscapes across Laikipia.',
    imageUrl: IMAGES.kenyaElephantSanctuary,
    bestHours: '8:00 AM – 12:00 PM',
    gettingAround: 'Connected via the A2 Nyeri–Nanyuki highway and domestic flights to Nanyuki Airstrip.',
    vibeNotes: [
      'Clear morning views of Mount Kenya’s Nelion and Batian peaks',
      'Canopy walks and river pools in Ngare Ndare Forest',
      'World-renowned rhino and chimpanzee conservation at Ol Pejeta',
    ],
    signatureSpots: [
      { name: 'Ol Pejeta Conservancy', kind: 'Rhino & chimpanzee sanctuary', tableId: 'ol-pejeta-conservancy' },
      { name: 'Ngare Ndare Forest Reserve', kind: 'Riverine forest & hiking', tableId: 'ngare-ndare-forest-reserve' },
      { name: 'Mount Kenya National Park', kind: 'UNESCO alpine peaks', tableId: 'mount-kenya-national-park' },
    ],
  },
  {
    slug: 'nyeri',
    city: 'Nyeri',
    neighborhood: 'Nyeri & Mt Kenya Foothills',
    menuLabel: 'Central · Nyeri',
    tagline: 'Highland coffee estates, Aberdare mist forests, and waterfalls',
    description:
      'Nestled between Mount Kenya and the Aberdare Range, Nyeri is rich in Kenyan AA coffee estates, cool tea hills, historic Outspan roots, and misty mountain waterfalls.',
    imageUrl: IMAGES.kenyaChaiTable,
    bestHours: '8:30 AM – 3:30 PM',
    gettingAround: 'Reached via the A2 highway north from Nairobi through Karatina and Nyeri town.',
    vibeNotes: [
      'Cool central highlands climate with coffee and tea estate visits',
      'Gateway to Aberdare National Park, Kimathi Falls, and Gura Falls',
      'Close to Solio Rhino Sanctuary and historic Outspan landmarks',
    ],
    signatureSpots: [
      { name: 'Aberdare National Park', kind: 'Mist forest & waterfalls', tableId: 'aberdare-national-park' },
      { name: 'Outspan Hotel History', kind: 'Highland coffee & heritage', tableId: 'outspan-hotel-history' },
      { name: 'Solio Rhino Sanctuary', kind: 'White rhino conservation', tableId: 'solio-rhino-sanctuary' },
    ],
  },
  {
    slug: 'narok',
    city: 'Narok',
    neighborhood: 'Narok & Mara Gateway',
    menuLabel: 'Rift Valley · Narok',
    tagline: 'Gateway to the Maasai Mara plains and Maasai cultural heritage',
    description:
      'Narok is the bustling Rift Valley gateway town leading out to the Maasai Mara National Reserve, known for Maasai markets, warm nyama choma stops, and Great Migration departures.',
    imageUrl: IMAGES.kenyaMaasaiMaraPlains,
    bestHours: '8:00 AM – 4:00 PM',
    gettingAround: 'Located along the B3 highway west from Mai Mahiu toward Sekenani and Talek gates.',
    vibeNotes: [
      'Staging town for Maasai Mara safaris and Great Migration crossings',
      'Vibrant beadwork, shuka textiles, and roadside chai stops',
      'Cultural visits and Enkipaata celebrations across Mara communities',
    ],
    signatureSpots: [
      { name: 'Maasai Mara National Reserve', kind: 'Great Migration & Big Five', tableId: 'maasai-mara-national-reserve' },
      { name: 'Maasai Village (Maasai Mara)', kind: 'Traditional boma & crafts', tableId: 'maasai-village-mara' },
    ],
  },
  {
    slug: 'kericho',
    city: 'Kericho',
    neighborhood: 'Kericho Tea Highlands',
    menuLabel: 'Highlands · Kericho',
    tagline: 'Rolling emerald tea estates, misty mornings, and birding trails',
    description:
      'Famous across Kenya for its sweeping green tea plantations and fresh highland rains, Kericho offers peaceful estate walks, farm-fresh milky tea tastings, and forest birdwatching.',
    imageUrl: IMAGES.kenyaHighlandsTea,
    bestHours: '8:30 AM – 12:30 PM',
    gettingAround: 'Sits along the B1 Nakuru–Kisumu highway with easy local transport around tea estates.',
    vibeNotes: [
      'Endless manicured tea hills and cool afternoon breezes',
      'Tea farm tours showcasing Kenya’s world-famous black tea',
      'Relaxed small-town walks and highland hospitality',
    ],
    signatureSpots: [
      { name: 'Kericho Town & Tea Hills', kind: 'Tea-country stroll', tableId: 'kericho-town-tea' },
      { name: 'Kenyan Coffee & Tea Estate Tour', kind: 'Estate tasting & walk', tableId: 'tea-coffee-estate-tour' },
    ],
  },
  {
    slug: 'kakamega',
    city: 'Kakamega',
    neighborhood: 'Kakamega Rainforest',
    menuLabel: 'Western · Kakamega',
    tagline: 'Kenya’s last tropical rainforest, canopy walks, and the Crying Stone',
    description:
      'In western Kenya, Kakamega blends lush equatorial rainforest biodiversity (monkeys, butterflies, and rare birds) with vibrant Luhya cultural festivals and the towering Ilesi Crying Stone.',
    imageUrl: IMAGES.kenyaKaruraWalk,
    bestHours: '7:30 AM – 11:30 AM',
    gettingAround: 'Accessible via the A1 Kisumu–Kakamega road; boda-bodas reach Buyangu, Isecheno, and Ilesi.',
    vibeNotes: [
      'Guided dawn walks and canopy viewpoints in Kakamega Forest',
      'Free hillside hike to the sacred Crying Stone (Ivonji)',
      'Rich Luhya music, markets, and craft traditions',
    ],
    signatureSpots: [
      { name: 'Kakamega Forest National Reserve', kind: 'Tropical rainforest trails', tableId: 'kakamega-forest-national-reserve' },
      { name: 'Crying Stone (Ivonji)', kind: 'Sacred rock viewpoint', tableId: 'crying-stone-ivonji' },
    ],
  },
  {
    slug: 'kitale',
    city: 'Kitale',
    neighborhood: 'Kitale & Saiwa',
    menuLabel: 'Trans-Nzoia · Kitale',
    tagline: 'Boardwalk swamp trails, Mount Elgon caves, and bustling western markets',
    description:
      'Centered in fertile Trans-Nzoia between Cherangani Hills and Mount Elgon, Kitale is the base for walking the tree-house boardwalks of Saiwa Swamp and exploring Mount Elgon’s Kitum Cave.',
    imageUrl: IMAGES.kenyaSavannaWildlife,
    bestHours: '8:00 AM – 12:00 PM',
    gettingAround: 'Reached from Eldoret via the A1 highway, with local links to Saiwa Swamp and Endebess.',
    vibeNotes: [
      'Spot rare semi-aquatic sitatunga antelope at Saiwa Swamp NP',
      'Explore Mount Elgon’s ancient volcanic slopes and salt-lick caves',
      'Lively agricultural markets and quiet highland mornings',
    ],
    signatureSpots: [
      { name: 'Saiwa Swamp National Park', kind: 'Boardwalks & sitatunga', tableId: 'saiwa-swamp-national-park' },
      { name: 'Mount Elgon National Park', kind: 'Volcanic caves & waterfalls', tableId: 'mount-elgon-national-park' },
    ],
  },
  {
    slug: 'kisii',
    city: 'Kisii',
    neighborhood: 'Kisii Soapstone Hills',
    menuLabel: 'Nyanza · Kisii',
    tagline: 'Hand-carved Tabaka soapstone workshops and green highland markets',
    description:
      'Set among misty green hills in southwestern Kenya, Kisii is renowned for its cream and rose-tinted soapstone quarries and artisan carving workshops where visitors can watch sculptors at work.',
    imageUrl: IMAGES.placeK1Courtyard,
    bestHours: '9:30 AM – 4:00 PM',
    gettingAround: 'Connected via the B3 Narok–Kisii and A1 Kisumu–Kisii highways.',
    vibeNotes: [
      'Watch master artisans carve and polish local Kisii soapstone',
      'Fresh highland produce markets and matoke dishes',
      'Friendly craft collectives welcoming curious visitors',
    ],
    signatureSpots: [
      { name: 'Kisii Soapstone Carvings', kind: 'Artisan carving workshops', tableId: 'kisii-soapstone-carvings' },
      { name: 'Kisii Town & Craft Browse', kind: 'Market & stone studios', tableId: 'kisii-town-soapstone' },
    ],
  },
  {
    slug: 'homa-bay',
    city: 'Homa Bay',
    neighborhood: 'Homa Bay & Islands',
    menuLabel: 'Nyanza · Homa Bay',
    tagline: 'Lake Victoria ferries, ancient island rock art, and Ruma savanna',
    description:
      'Sitting on the southern Gulf of Lake Victoria, Homa Bay connects quiet lakeside life with ferries to Rusinga and Mfangano islands and safaris in Ruma National Park.',
    imageUrl: IMAGES.placeDungaKisumu,
    bestHours: '8:30 AM – 12:00 PM & 4:30 PM – 6:30 PM',
    gettingAround: 'Accessible by road from Kisumu or Kisii, with Mbita ferries to Rusinga and Mfangano.',
    vibeNotes: [
      'UNESCO-tentative geometric rock art on Mfangano and Rusinga islands',
      'Kenya’s only protected sanctuary for the rare roan antelope at Ruma NP',
      'Fresh tilapia dinners and golden Lake Victoria sunsets',
    ],
    signatureSpots: [
      { name: 'Ruma National Park', kind: 'Roan antelope & savanna', tableId: 'ruma-national-park' },
      { name: 'Mfangano Island', kind: 'Rock art & fishing village', tableId: 'mfangano-island' },
      { name: 'Rusinga Island', kind: 'Lake Victoria island heritage', tableId: 'rusinga-island' },
    ],
  },
  {
    slug: 'migori',
    city: 'Migori',
    neighborhood: 'Migori & Thimlich Ohinga',
    menuLabel: 'Nyanza · Migori',
    tagline: 'UNESCO 16th-century dry-stone enclosures and Lake Victoria shores',
    description:
      'In southwestern Kenya near the Lake Victoria basin, Migori is home to Thimlich Ohinga, Kenya’s largest and best-preserved dry-stone walled archaeological settlement.',
    imageUrl: IMAGES.kenyaMuseumCourtyard,
    bestHours: '9:00 AM – 4:00 PM',
    gettingAround: 'Located along the A1 Kisii–Isebania highway, with local roads westward to Thimlich Ohinga.',
    vibeNotes: [
      'Explore UNESCO-listed 16th-century dry-stone architecture without mortar',
      'Peaceful rural hills overlooking the Lake Victoria basin',
      'Rich Luo cultural history and regional craft stops',
    ],
    signatureSpots: [
      { name: 'Thimlich Ohinga', kind: 'UNESCO dry-stone heritage', tableId: 'thimlich-ohinga' },
    ],
  },
  {
    slug: 'machakos',
    city: 'Machakos',
    neighborhood: 'Machakos Hills',
    menuLabel: 'Eastern · Machakos',
    tagline: 'Scenic hill views, Ol Donyo Sabuk hikes, and easy Nairobi day trips',
    description:
      'Just southeast of Nairobi, Machakos is a lively historic hill town known for sweeping Mua and Iveti ridge vistas and nearby hikes up flat-topped Ol Donyo Sabuk.',
    imageUrl: IMAGES.kenyaHellsGateCycling,
    bestHours: '8:30 AM – 4:30 PM',
    gettingAround: 'Under 90 minutes from Nairobi via Mombasa Rd and the Machakos turnoff.',
    vibeNotes: [
      'Breezy hillside overlooks and easy weekend town walks',
      'Hiking and buffalo-watching on Ol Donyo Sabuk (Kilimambogo)',
      'Welcoming nyama choma and chai stops along town streets',
    ],
    signatureSpots: [
      { name: 'Ol Donyo Sabuk National Park', kind: 'Kopje & mountain hike', tableId: 'ol-donyo-sabuk-national-park' },
      { name: 'Machakos Town Walk', kind: 'Historic hill city views', tableId: 'machakos-town' },
    ],
  },
  {
    slug: 'lodwar',
    city: 'Lodwar',
    neighborhood: 'Lodwar & Lake Turkana',
    menuLabel: 'Turkana · Lodwar',
    tagline: 'Gateway to the Jade Sea, fossil beds, and volcanic lake islands',
    description:
      'The northern hub of Turkana County bridges desert landscapes with Lake Turkana, the world’s largest permanent desert lake, and the UNESCO World Heritage fossil and island parks of Sibiloi and Central Island.',
    imageUrl: IMAGES.kenyaRiftFlamingos,
    bestHours: '7:00 AM – 10:30 AM & 4:30 PM – 6:30 PM',
    gettingAround: 'Reached via domestic flights to Lodwar Airstrip or overland expeditions; verify local logistics.',
    vibeNotes: [
      'Gateway to UNESCO Lake Turkana National Parks and Koobi Fora fossils',
      'Clear desert night skies ideal for stargazing',
      'Unique Turkana basketry, jewelry, and lakeside heritage',
    ],
    signatureSpots: [
      { name: 'Sibiloi National Park', kind: 'Cradle of Mankind fossils', tableId: 'sibiloi-national-park' },
      { name: 'Central Island National Park', kind: 'Volcanic crater lakes', tableId: 'central-island-national-park' },
      { name: 'Lake Turkana National Parks', kind: 'UNESCO Jade Sea', tableId: 'lake-turkana-national-parks' },
    ],
  },
  {
    slug: 'meru',
    city: 'Meru',
    neighborhood: 'Meru & Imenti',
    menuLabel: 'Eastern · Meru',
    tagline: 'Highland coffee slopes, Imenti forest, and untamed Meru rivers',
    description:
      'On the fertile northeastern slopes of Mount Kenya, Meru pairs lush coffee and miraa farming hills with wild, river-crossed Meru National Park and adjacent Bisanadi Reserve.',
    imageUrl: IMAGES.kenyaElephantSanctuary,
    bestHours: '8:00 AM – 4:00 PM',
    gettingAround: 'Reached via the scenic Embu–Meru or Nanyuki–Meru highways.',
    vibeNotes: [
      'Home to Elsa the lioness heritage and uncrowded Big Five safaris',
      'Cool Imenti forest air and local Meru coffee tastings',
      'Clear dry-season trails along thirteen spring-fed rivers',
    ],
    signatureSpots: [
      { name: 'Meru National Park', kind: 'Rivers, waterfalls & Big Five', tableId: 'meru-national-park' },
      { name: 'Bisanadi National Reserve', kind: 'Semi-arid savanna', tableId: 'bisanadi-national-reserve' },
    ],
  },
  {
    slug: 'marsabit',
    city: 'Marsabit',
    neighborhood: 'Marsabit Crater & Oasis',
    menuLabel: 'Northern · Marsabit',
    tagline: 'Misty volcanic crater forest rising above northern deserts',
    description:
      'A surprising green mountain oasis in northern Kenya, Marsabit is famous for its forested volcanic craters, Lake Paradise, and rich Cushitic pastoralist culture.',
    imageUrl: IMAGES.kenyaHighlandsTea,
    bestHours: '7:30 AM – 11:30 AM',
    gettingAround: 'Connected via the A2 Isiolo–Moyale highway; verify local travel conditions before heading north.',
    vibeNotes: [
      'Misty forest hikes around Lake Paradise inside Marsabit NP',
      'Dramatic contrast between cool crater woodland and arid plains',
      'Distinctive northern Kenyan hospitality and camel-caravan heritage',
    ],
    signatureSpots: [
      { name: 'Marsabit National Park', kind: 'Crater forest & Lake Paradise', tableId: 'marsabit-national-park' },
    ],
  },
  {
    slug: 'isiolo',
    city: 'Isiolo',
    neighborhood: 'Isiolo & Northern Gateway',
    menuLabel: 'Northern · Isiolo',
    tagline: 'Crossroads to Samburu, Buffalo Springs, and Lewa conservancy',
    description:
      'Where central Kenya’s highlands meet the arid northern frontier, Isiolo is the main hub for reaching Lewa Wildlife Conservancy, Buffalo Springs, and Samburu National Reserve.',
    imageUrl: IMAGES.kenyaMaasaiMaraPlains,
    bestHours: '8:00 AM – 4:00 PM',
    gettingAround: 'Located at the end of the paved A2 highway north of Nanyuki with flights into Isiolo Airport.',
    vibeNotes: [
      'Direct access to Lewa’s pioneering rhino and Grevy’s zebra sanctuary',
      'Springboard for Samburu and Buffalo Springs northern safaris',
      'Warm northern crossroads town with lively markets',
    ],
    signatureSpots: [
      { name: 'Lewa Wildlife Conservancy', kind: 'Rhino & Grevy’s zebra', tableId: 'lewa-wildlife-conservancy' },
      { name: 'Buffalo Springs National Reserve', kind: 'Desert-edge springs', tableId: 'buffalo-springs-national-reserve' },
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
