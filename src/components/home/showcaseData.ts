import { BookOpen, Coffee, Laptop, LayoutGrid, Puzzle, Trees } from 'lucide-react';
import { IMAGES } from '../../assets/images';

export const REVEAL_VIEWPORT = { once: true, amount: 0.12 } as const;
export const REVEAL_EASE = [0.22, 1, 0.36, 1] as const;

export const DECK_CARDS = [
  {
    id: 'deck-1',
    handle: '@wanjiku',
    title: 'Nyeri AA & Sketching',
    place: 'The Arbor, Kilimani',
    imageUrl: IMAGES.placeArborKilimani,
    neighborId: 'wanjiku-kamau',
    accent: 'bg-[#FDE8D7] text-[#231917]',
  },
  {
    id: 'deck-2',
    handle: '@otieno',
    title: 'Bao & Board Games',
    place: 'Artcaffe Westgate',
    imageUrl: IMAGES.kenyaBaoCoffeeTable,
    neighborId: 'otieno-ochieng',
    accent: 'bg-[#E5F2F0] text-[#004D49]',
  },
  {
    id: 'deck-3',
    handle: '@amina',
    title: 'Kahawa & Co-working',
    place: 'Cafesserie, Nyali',
    imageUrl: IMAGES.kenyaAcousticCowork,
    neighborId: 'amina-hassan',
    accent: 'bg-[#FADCD5] text-[#611201]',
  },
  {
    id: 'deck-4',
    handle: '@zawadi',
    title: 'Karura Waterfall Loop',
    place: 'Karura Gate A',
    imageUrl: IMAGES.kenyaKaruraWalk,
    neighborId: 'zawadi-mutua',
    accent: 'bg-[#F4E7DA] text-[#231917]',
  },
];

export const SPOTLIGHT_BANNERS = [
  {
    id: 'spot-arbor',
    kicker: 'This week in Kilimani',
    title: 'The Arbor Courtyard',
    handle: '@wanjiku',
    caption: 'Shaded garden tables, single-origin Nyeri pour-over, and weekend sketchbook tables.',
    imageUrl: IMAGES.kenyaChaiTable,
    actionLabel: 'Browse Kilimani',
    neighborhood: 'Kilimani',
  },
  {
    id: 'spot-karura',
    kicker: 'This week on Limuru Rd',
    title: 'Karura & The River Cafe',
    handle: '@zawadi',
    caption: 'Easy 5 km forest trail past the waterfall, followed by warm cardamom mandazi on the deck.',
    imageUrl: IMAGES.placeKaruraRiverCafe,
    actionLabel: 'Browse Lavington',
    neighborhood: 'Lavington',
  },
  {
    id: 'spot-oldtown',
    kicker: 'This week in Mombasa',
    title: 'Old Town & Jahazi House',
    handle: '@amina',
    caption: 'Breezy Swahili courtyard for spiced kahawa tungu and sunset walks toward Fort Jesus.',
    imageUrl: IMAGES.kenyaHeritageFort,
    actionLabel: 'Browse Nyali',
    neighborhood: 'Nyali, Mombasa',
  },
  {
    id: 'spot-dunga',
    kicker: 'This week in Kisumu',
    title: 'Dunga Hill Camp',
    handle: '@kiprop',
    caption: 'Lake Victoria golden-hour views, grassy picnic lawns, and Friday acoustic tables.',
    imageUrl: IMAGES.placeDungaKisumu,
    actionLabel: 'Browse Milimani',
    neighborhood: 'Milimani, Kisumu',
  },
];

export const FAN_CARDS = [
  {
    id: 'fan-1',
    title: 'Bookshops & Tea',
    subtitle: 'Karen',
    imageUrl: IMAGES.kenyaBookshopReading,
    bg: 'bg-[#9D3D26]',
  },
  {
    id: 'fan-2',
    title: 'Gorge Cycling',
    subtitle: 'Naivasha',
    imageUrl: IMAGES.kenyaHellsGateCycling,
    bg: 'bg-[#006763]',
  },
  {
    id: 'fan-3',
    title: 'Craft Markets',
    subtitle: 'Parklands',
    imageUrl: IMAGES.placeK1Courtyard,
    bg: 'bg-[#855144]',
  },
  {
    id: 'fan-4',
    title: 'Dhow Coast',
    subtitle: 'Diani',
    imageUrl: IMAGES.kenyaCoastDiani,
    bg: 'bg-[#2B3752]',
  },
  {
    id: 'fan-5',
    title: 'Tea Highlands',
    subtitle: 'Kericho',
    imageUrl: IMAGES.kenyaHighlandsTea,
    bg: 'bg-[#00827E]',
  },
];

export const ACTIVITY_RHYTHMS = [
  {
    id: 'all',
    Icon: LayoutGrid,
    label: 'All activities',
    activeClass: 'bg-[#9D3D26] text-white border-[#9D3D26] shadow-sm',
    inactiveClass: 'bg-[#FDF2EF] text-[#83301C] border-[#E8C5BC] hover:bg-[#FAE4DE] hover:border-[#9D3D26]',
    iconPillClass: 'bg-[#FDF2EF] text-[#9D3D26] border border-[#E8C5BC]',
  },
  {
    id: 'Coffee',
    Icon: Coffee,
    label: 'Coffee & chai',
    activeClass: 'bg-[#6F3E1D] text-white border-[#6F3E1D] shadow-sm',
    inactiveClass: 'bg-[#F9EFE7] text-[#5C3114] border-[#DFC2AA] hover:bg-[#F3E2D3] hover:border-[#6F3E1D]',
    iconPillClass: 'bg-[#6F3E1D] text-white',
  },
  {
    id: 'Walks',
    Icon: Trees,
    label: 'Nature walks',
    activeClass: 'bg-[#1F5C2C] text-white border-[#1F5C2C] shadow-sm',
    inactiveClass: 'bg-[#EDF6EE] text-[#184B23] border-[#B4D6B9] hover:bg-[#DFF0E1] hover:border-[#1F5C2C]',
    iconPillClass: 'bg-[#1F5C2C] text-white',
  },
  {
    id: 'Board games',
    Icon: Puzzle,
    label: 'Board games',
    activeClass: 'bg-[#006763] text-white border-[#006763] shadow-sm',
    inactiveClass: 'bg-[#EAF6F5] text-[#00524F] border-[#A7D5D2] hover:bg-[#D9EFEF] hover:border-[#006763]',
    iconPillClass: 'bg-[#006763] text-white',
  },
  {
    id: 'Co-working',
    Icon: Laptop,
    label: 'Co-working',
    activeClass: 'bg-[#3730A3] text-white border-[#3730A3] shadow-sm',
    inactiveClass: 'bg-[#EFF0FE] text-[#312B8F] border-[#C4C6F3] hover:bg-[#E2E3FC] hover:border-[#3730A3]',
    iconPillClass: 'bg-[#3730A3] text-white',
  },
  {
    id: 'Books',
    Icon: BookOpen,
    label: 'Books & film',
    activeClass: 'bg-[#6B3460] text-white border-[#6B3460] shadow-sm',
    inactiveClass: 'bg-[#F8EEF6] text-[#58294E] border-[#DAB9D3] hover:bg-[#F1DFEE] hover:border-[#6B3460]',
    iconPillClass: 'bg-[#6B3460] text-white',
  },
];

export const NEIGHBORHOOD_EXPLORE = [
  {
    name: 'Kilimani',
    subtitle: 'Garden cafes & sketchbooks',
    imageUrl: IMAGES.placeArborKilimani,
  },
  {
    name: 'Westlands',
    subtitle: 'Board games & Bao nights',
    imageUrl: IMAGES.placeK1Courtyard,
  },
  {
    name: 'Lavington',
    subtitle: 'Karura forest trails & mandazi',
    imageUrl: IMAGES.placeKaruraRiverCafe,
  },
  {
    name: 'Nyali, Mombasa',
    subtitle: 'Kahawa tungu & coastal walks',
    imageUrl: IMAGES.kenyaCoastDiani,
  },
  {
    name: 'Milimani, Kisumu',
    subtitle: 'Lakeside chess & sunset jams',
    imageUrl: IMAGES.placeDungaKisumu,
  },
  {
    name: 'Karen',
    subtitle: 'Bookshops & Nyeri peaberry',
    imageUrl: IMAGES.kenyaBookshopReading,
  },
];

export const MEETUP_FORMATS = [
  {
    id: 'one-on-one',
    name: '1-on-1 Coffee',
    badge: '45 mins',
    tag: '',
    description: 'Suggest a time slot over Nyeri pour-over or spiced Kenyan chai at a public neighborhood cafe.',
    cta: 'Browse neighbors',
  },
  {
    id: 'open-table',
    name: 'Open Table',
    badge: '2 to 8 seats',
    tag: 'Popular',
    description: 'Pull up a chair at a scheduled group table for Bao, silent reading, or Sunday craft markets.',
    cta: 'Explore open tables',
  },
  {
    id: 'trail-walk',
    name: 'Forest Walk',
    badge: 'Weekend AM',
    tag: '',
    description: 'Join morning or golden-hour walking loops at Karura Forest, Nairobi Arboretum, or Dunga Beach.',
    cta: 'Find walking partners',
  },
];

export const BENTO_NOTES = [
  'Nyeri AA pour-over at The Arbor',
  'Wooden Bao board at Artcaffe Westgate',
  '5 km waterfall loop at Karura Gate A',
  'Spiced kahawa tungu in Mombasa Old Town',
];
