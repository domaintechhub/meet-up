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
  const { onNavigateBrowse, onNavigateActivityGuide, onNavigateOpenTables, onNavigateCities } =
    handlers;

  const link = (id: string, label: string, previewMeta: string, action: () => void): MenuItemLink => ({
    id,
    label,
    previewTitle: label,
    previewMeta,
    imageUrl: '',
    action,
  });

  return {
    people: {
      columns: [
        {
          heading: 'By activity',
          items: [
            link('p-coffee', 'Coffee & chai', 'Real meetups + open tables', () =>
              onNavigateActivityGuide('coffee'),
            ),
            link('p-walks', 'Nature walks', 'Real places shared by members', () =>
              onNavigateActivityGuide('walks'),
            ),
            link('p-games', 'Board games & Bao', 'Real games + open tables', () =>
              onNavigateActivityGuide('board-games'),
            ),
            link('p-cowork', 'Co-working', 'Real shared availability', () =>
              onNavigateActivityGuide('co-working'),
            ),
            link('p-books', 'Books & film', 'Real neighbor + meetup matches', () =>
              onNavigateActivityGuide('books-film'),
            ),
          ],
        },
        {
          heading: 'Directory',
          items: [
            link('p-all', 'Browse all neighbors', 'Only real member cards', () => onNavigateBrowse('all')),
            link('p-post', 'Post your availability', 'Share real details', handlers.onNavigateMyDetails),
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
            link('t-open', 'Open tables', 'Real meetups + schedules', onNavigateOpenTables),
            link('t-neighbors', 'Find a spot', 'Browse real meetups', () => onNavigateBrowse()),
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
            link('c-cities', 'Browse cities', 'Find Kenyan local areas', onNavigateCities),
            link('c-neighborhoods', 'Browse neighborhoods', 'Find a local area', () => onNavigateBrowse()),
          ],
        },
      ],
      ctaLabel: 'Explore all cities',
      onCta: onNavigateCities,
    },
  };
}
