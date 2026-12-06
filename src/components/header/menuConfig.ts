import { IMAGES } from '../../assets/images';

export type DropdownKey = 'people' | 'tables' | 'cities';

export interface MenuItemLink {
  id: string;
  label: string;
  previewTitle: string;
  previewMeta: string;
  imageUrl: string;
  action: () => void;
}

export interface DropdownConfig {
  columns: Array<{ heading?: string; items: MenuItemLink[] }>;
  ctaLabel: string;
  onCta: () => void;
}

export function getPanelWidth(key: DropdownKey): number {
  if (key === 'people') return 640;
  if (key === 'tables') return 480;
  return 460;
}

export function buildMenuConfig(handlers: {
  onNavigateBrowse: (neighborhood?: string, topic?: string, freeToday?: boolean) => void;
  onNavigateActivityGuide: (slug: string) => void;
  onNavigateFreeToday: () => void;
  onNavigateOpenTables: () => void;
  onNavigateTableDetail: (tableId: string) => void;
  onNavigateCities: () => void;
  onNavigateCityDetail: (slug: string) => void;
  onNavigateMyDetails: () => void;
}): Record<DropdownKey, DropdownConfig> {
  const {
    onNavigateBrowse,
    onNavigateActivityGuide,
    onNavigateFreeToday,
    onNavigateOpenTables,
    onNavigateTableDetail,
    onNavigateCities,
    onNavigateCityDetail,
    onNavigateMyDetails,
  } = handlers;

  return {
    people: {
      columns: [
        {
          heading: 'By activity',
          items: [
            {
              id: 'p-coffee',
              label: 'Coffee & chai',
              previewTitle: 'Nyeri AA & Sketching',
              previewMeta: 'Coffee & chai guide',
              imageUrl: IMAGES.kenyaChaiTable,
              action: () => onNavigateActivityGuide('coffee'),
            },
            {
              id: 'p-walks',
              label: 'Nature walks',
              previewTitle: 'Karura Waterfall Loop',
              previewMeta: 'Forest & trail guide',
              imageUrl: IMAGES.kenyaKaruraWalk,
              action: () => onNavigateActivityGuide('walks'),
            },
            {
              id: 'p-games',
              label: 'Board games & Bao',
              previewTitle: 'Bao & Board Games',
              previewMeta: 'Games table guide',
              imageUrl: IMAGES.kenyaBaoCoffeeTable,
              action: () => onNavigateActivityGuide('board-games'),
            },
            {
              id: 'p-cowork',
              label: 'Co-working',
              previewTitle: 'Kahawa & Co-working',
              previewMeta: 'Laptop & lunch guide',
              imageUrl: IMAGES.kenyaAcousticCowork,
              action: () => onNavigateActivityGuide('co-working'),
            },
            {
              id: 'p-books',
              label: 'Books & film',
              previewTitle: 'Bookshops & Silent Reading',
              previewMeta: 'Karen & Arboretum tables',
              imageUrl: IMAGES.kenyaBookshopReading,
              action: () => onNavigateBrowse('all', 'Books'),
            },
          ],
        },
        {
          heading: 'Directory',
          items: [
            {
              id: 'p-all',
              label: 'Browse all neighbors',
              previewTitle: 'Kenyan Neighbors Nearby',
              previewMeta: 'Nairobi, Mombasa & Kisumu',
              imageUrl: IMAGES.neighborKamau,
              action: () => onNavigateBrowse('all'),
            },
            {
              id: 'p-today',
              label: 'Free today',
              previewTitle: 'Meet Today in Person',
              previewMeta: 'Open afternoon slots',
              imageUrl: IMAGES.neighborZawadi,
              action: onNavigateFreeToday,
            },
            {
              id: 'p-post',
              label: 'Post your availability',
              previewTitle: 'Share Your Free Hours',
              previewMeta: 'Takes 60 seconds',
              imageUrl: IMAGES.neighborOtieno,
              action: onNavigateMyDetails,
            },
          ],
        },
      ],
      ctaLabel: 'Browse all people',
      onCta: () => onNavigateBrowse('all'),
    },
    tables: {
      columns: [
        {
          items: [
            {
              id: 't-arbor',
              label: 'The Arbor Courtyard',
              previewTitle: 'The Arbor Courtyard',
              previewMeta: 'Kilimani · Garden coffee',
              imageUrl: IMAGES.placeArborKilimani,
              action: () => onNavigateTableDetail('sketch-nyeri-coffee'),
            },
            {
              id: 't-karura',
              label: 'Karura River Cafe',
              previewTitle: 'Karura River Cafe',
              previewMeta: 'Limuru Rd · Trail & mandazi',
              imageUrl: IMAGES.placeKaruraRiverCafe,
              action: () => onNavigateTableDetail('karura-waterfall-walk'),
            },
            {
              id: 't-k1',
              label: 'K1 Klubhouse Courtyard',
              previewTitle: 'K1 Klubhouse Courtyard',
              previewMeta: 'Parklands · Sunday market',
              imageUrl: IMAGES.placeK1Courtyard,
              action: () => onNavigateTableDetail('k1-flea-bao'),
            },
            {
              id: 't-dunga',
              label: 'Dunga Hill Camp',
              previewTitle: 'Dunga Hill Camp',
              previewMeta: 'Kisumu · Lake sunset',
              imageUrl: IMAGES.placeDungaKisumu,
              action: () => onNavigateTableDetail('dunga-sunset-jam'),
            },
            {
              id: 't-oldtown',
              label: 'Old Town Mombasa',
              previewTitle: 'Old Town & Jahazi House',
              previewMeta: 'Mombasa · Spiced kahawa',
              imageUrl: IMAGES.placeOldtownMombasa,
              action: () => onNavigateTableDetail('oldtown-kahawa-walk'),
            },
          ],
        },
      ],
      ctaLabel: 'Explore all open tables',
      onCta: onNavigateOpenTables,
    },
    cities: {
      columns: [
        {
          items: [
            {
              id: 'c-kilimani',
              label: 'Nairobi · Kilimani',
              previewTitle: 'Kilimani',
              previewMeta: 'Garden cafes & sketchbooks',
              imageUrl: IMAGES.placeArborKilimani,
              action: () => onNavigateCityDetail('kilimani'),
            },
            {
              id: 'c-westlands',
              label: 'Nairobi · Westlands',
              previewTitle: 'Westlands',
              previewMeta: 'Bao nights & coffee tables',
              imageUrl: IMAGES.kenyaBaoCoffeeTable,
              action: () => onNavigateCityDetail('westlands'),
            },
            {
              id: 'c-lavington',
              label: 'Nairobi · Lavington',
              previewTitle: 'Lavington & Karura',
              previewMeta: 'Shaded forest walks',
              imageUrl: IMAGES.placeKaruraRiverCafe,
              action: () => onNavigateCityDetail('lavington'),
            },
            {
              id: 'c-karen',
              label: 'Nairobi · Karen',
              previewTitle: 'Karen',
              previewMeta: 'Bookshops & Arboretum',
              imageUrl: IMAGES.kenyaBookshopReading,
              action: () => onNavigateCityDetail('karen'),
            },
            {
              id: 'c-nyali',
              label: 'Mombasa · Nyali',
              previewTitle: 'Nyali & Old Town',
              previewMeta: 'Coastal kahawa & co-working',
              imageUrl: IMAGES.kenyaCoastDiani,
              action: () => onNavigateCityDetail('nyali'),
            },
            {
              id: 'c-kisumu',
              label: 'Kisumu · Milimani',
              previewTitle: 'Milimani & Dunga Hill',
              previewMeta: 'Lakeside walks & chess',
              imageUrl: IMAGES.placeDungaKisumu,
              action: () => onNavigateCityDetail('milimani'),
            },
          ],
        },
      ],
      ctaLabel: 'Explore all cities',
      onCta: onNavigateCities,
    },
  };
}
