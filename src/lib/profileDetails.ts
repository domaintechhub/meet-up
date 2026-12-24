import { STORAGE_KEYS } from './storageKeys';

export type ProfilePromptKey =
  | 'decade'
  | 'work'
  | 'dreamDestination'
  | 'pets'
  | 'school'
  | 'favSong'
  | 'funFact'
  | 'spendTooMuchTime'
  | 'uselessSkill'
  | 'obsessedWith'
  | 'languages'
  | 'biographyTitle'
  | 'whereILive';

export interface ProfilePromptDefinition {
  key: ProfilePromptKey;
  label: string;
  placeholder: string;
  helper: string;
  maxLength: number;
  kind?: 'text' | 'select-decade' | 'select-neighborhood';
}

export interface ProfileExtras {
  prompts: Partial<Record<ProfilePromptKey, string>>;
  showTravelStamps: boolean;
  travelStamps: [string, string];
  bioOverride?: string;
  interestsOverride?: string[];
  avatarDataUrl?: string;
}

export const PROFILE_PROMPT_DEFINITIONS: ProfilePromptDefinition[] = [
  {
    key: 'decade',
    label: 'Decade I was born',
    placeholder: 'e.g. 90s',
    helper: 'Share the decade you were born, or leave it blank.',
    maxLength: 24,
    kind: 'select-decade',
  },
  {
    key: 'work',
    label: 'My work',
    placeholder: 'e.g. Product designer, barista, teacher',
    helper: 'What keeps your weekdays busy?',
    maxLength: 80,
  },
  {
    key: 'dreamDestination',
    label: "Where I've always wanted to go",
    placeholder: 'e.g. Lamu Island, Kyoto, Zanzibar',
    helper: 'A place still high on your bucket list.',
    maxLength: 80,
  },
  {
    key: 'pets',
    label: 'Pets',
    placeholder: 'e.g. A ginger cat named Chai',
    helper: 'Tell neighbors about any furry friends.',
    maxLength: 80,
  },
  {
    key: 'school',
    label: 'Where I went to school',
    placeholder: 'e.g. University of Nairobi',
    helper: 'Share your school, campus, or training program.',
    maxLength: 80,
  },
  {
    key: 'favSong',
    label: 'My favourite song in secondary school',
    placeholder: 'e.g. Unbwogable, Sauti Sol – Lazizi',
    helper: 'A track that instantly takes you back.',
    maxLength: 100,
  },
  {
    key: 'funFact',
    label: 'My fun fact',
    placeholder: 'e.g. I once roasted my own coffee in Nyeri',
    helper: 'An easy conversation starter for your first coffee.',
    maxLength: 120,
  },
  {
    key: 'spendTooMuchTime',
    label: 'I spend too much time',
    placeholder: 'e.g. Trying every mandazi spot in town',
    helper: 'A harmless habit you happily own.',
    maxLength: 100,
  },
  {
    key: 'uselessSkill',
    label: 'My most useless skill',
    placeholder: 'e.g. Naming Nairobi matatu routes from memory',
    helper: 'Something oddly specific you are great at.',
    maxLength: 100,
  },
  {
    key: 'obsessedWith',
    label: "I'm obsessed with",
    placeholder: 'e.g. Pour-over coffee, weekend hikes, Bao',
    helper: 'What you could talk about for hours.',
    maxLength: 100,
  },
  {
    key: 'languages',
    label: 'Languages I speak',
    placeholder: 'e.g. English, Kiswahili, Kikuyu',
    helper: 'Helps neighbors know how to greet you.',
    maxLength: 100,
  },
  {
    key: 'biographyTitle',
    label: 'My biography title would be',
    placeholder: 'e.g. Slowly Brewing Better Mornings',
    helper: 'Sum yourself up like a book cover.',
    maxLength: 100,
  },
  {
    key: 'whereILive',
    label: 'Where I live',
    placeholder: 'Choose your neighborhood',
    helper: 'Only your approximate area is shown publicly.',
    maxLength: 80,
    kind: 'select-neighborhood',
  },
];

export const DECADE_OPTIONS = [
  '1940s',
  '1950s',
  '1960s',
  '1970s',
  '1980s',
  '1990s',
  '2000s',
];

export const STAMP_DESTINATION_OPTIONS = [
  'Diani Beach',
  'Karura Forest',
  'Lamu Old Town',
  'Lake Naivasha',
  'Nanyuki',
  'Kilimani',
  'Mombasa Old Town',
  'Maasai Mara',
  'Kisumu Lakeside',
  "Hell's Gate",
  'Watamu',
  'Nyeri Highlands',
];

const DEFAULT_EXTRAS: ProfileExtras = {
  prompts: {},
  showTravelStamps: true,
  travelStamps: ['', ''],
};

function readAllExtras(): Record<string, ProfileExtras> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.profileExtras);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, ProfileExtras>) : {};
  } catch {
    return {};
  }
}

export function loadProfileExtras(scopeId?: string | null): ProfileExtras {
  const key = (scopeId || 'local').trim() || 'local';
  const all = readAllExtras();
  const found = all[key];
  if (!found) {
    return {
      prompts: {},
      showTravelStamps: DEFAULT_EXTRAS.showTravelStamps,
      travelStamps: ['', ''],
    };
  }
  return {
    prompts: found.prompts && typeof found.prompts === 'object' ? { ...found.prompts } : {},
    showTravelStamps:
      typeof found.showTravelStamps === 'boolean' ? found.showTravelStamps : true,
    travelStamps: [
      typeof found.travelStamps?.[0] === 'string' ? found.travelStamps[0] : '',
      typeof found.travelStamps?.[1] === 'string' ? found.travelStamps[1] : '',
    ],
    bioOverride: typeof found.bioOverride === 'string' ? found.bioOverride : undefined,
    interestsOverride: Array.isArray(found.interestsOverride)
      ? found.interestsOverride.filter((item): item is string => typeof item === 'string')
      : undefined,
    avatarDataUrl: typeof found.avatarDataUrl === 'string' ? found.avatarDataUrl : undefined,
  };
}

export function saveProfileExtras(scopeId: string | null | undefined, extras: ProfileExtras): void {
  if (typeof window === 'undefined') return;
  const key = (scopeId || 'local').trim() || 'local';
  try {
    const all = readAllExtras();
    all[key] = extras;
    window.localStorage.setItem(STORAGE_KEYS.profileExtras, JSON.stringify(all));
  } catch {
    // ignore storage quota errors
  }
}
