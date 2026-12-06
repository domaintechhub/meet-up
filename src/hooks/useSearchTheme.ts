import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { TOPIC_OPTIONS } from '../components/browse/BrowseFilterBar';

export type TopicThemeId = 'all' | 'Coffee' | 'Walks' | 'Board games' | 'Co-working' | 'Books';

export interface TopicThemeTokens {
  id: TopicThemeId;
  label: string;
  accentColor: string;
  accentHoverColor: string;
  accentSoftBg: string;
  accentBorderColor: string;
  keywords: readonly string[];
}

export const TOPIC_THEME_MAP: Record<TopicThemeId, TopicThemeTokens> = {
  all: {
    id: 'all',
    label: 'All topics',
    accentColor: '#9D3D26',
    accentHoverColor: '#82311D',
    accentSoftBg: 'rgba(157, 61, 38, 0.16)',
    accentBorderColor: 'rgba(157, 61, 38, 0.45)',
    keywords: [],
  },
  Coffee: {
    id: 'Coffee',
    label: 'Coffee & chai',
    accentColor: '#6F3E1D',
    accentHoverColor: '#583015',
    accentSoftBg: 'rgba(111, 62, 29, 0.16)',
    accentBorderColor: 'rgba(111, 62, 29, 0.45)',
    keywords: ['coffee', 'chai', 'espresso', 'pour-over', 'kahawa', 'cafe'],
  },
  Walks: {
    id: 'Walks',
    label: 'Nature walks',
    accentColor: '#1F5C2C',
    accentHoverColor: '#174721',
    accentSoftBg: 'rgba(31, 92, 44, 0.16)',
    accentBorderColor: 'rgba(31, 92, 44, 0.45)',
    keywords: ['walk', 'walks', 'nature', 'trail', 'karura', 'arboretum', 'hike'],
  },
  'Board games': {
    id: 'Board games',
    label: 'Board games & Bao',
    accentColor: '#006763',
    accentHoverColor: '#004F4C',
    accentSoftBg: 'rgba(0, 103, 99, 0.16)',
    accentBorderColor: 'rgba(0, 103, 99, 0.45)',
    keywords: ['board', 'games', 'game', 'bao', 'chess', 'scrabble'],
  },
  'Co-working': {
    id: 'Co-working',
    label: 'Co-working',
    accentColor: '#3730A3',
    accentHoverColor: '#2E278A',
    accentSoftBg: 'rgba(55, 48, 163, 0.15)',
    accentBorderColor: 'rgba(55, 48, 163, 0.45)',
    keywords: ['co-working', 'coworking', 'co-work', 'cowork', 'laptop', 'remote'],
  },
  Books: {
    id: 'Books',
    label: 'Books & film',
    accentColor: '#6B3460',
    accentHoverColor: '#56284D',
    accentSoftBg: 'rgba(107, 52, 96, 0.16)',
    accentBorderColor: 'rgba(107, 52, 96, 0.45)',
    keywords: ['book', 'books', 'film', 'reading', 'library', 'poetry'],
  },
};

function resolveTopicFromQuery(query: string): TopicThemeId | null {
  const normalized = query.trim().toLowerCase();
  if (!normalized || normalized.length < 2) return null;

  for (const option of TOPIC_OPTIONS) {
    if (option.id === 'all') continue;
    const topicId = option.id as TopicThemeId;
    const theme = TOPIC_THEME_MAP[topicId];
    if (!theme) continue;

    const labelLower = option.label.toLowerCase();
    const labelWords = labelLower
      .split(/[\s&]+/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 3);

    if (
      normalized.includes(topicId.toLowerCase()) ||
      labelLower.includes(normalized) ||
      labelWords.some((word) => normalized.includes(word)) ||
      theme.keywords.some((kw) => normalized.includes(kw))
    ) {
      return topicId;
    }
  }

  return null;
}

export interface SearchThemeResult {
  accentColor: string;
  matchedTopic: TopicThemeId;
  prefersReducedMotion: boolean;
  themeStyle: CSSProperties;
}

export function useSearchTheme(query: string, selectedTopics: string[]): SearchThemeResult {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    setPrefersReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return useMemo(() => {
    const queryTopic = resolveTopicFromQuery(query);
    const activeChipTopic = [...selectedTopics]
      .reverse()
      .find((t): t is TopicThemeId => t in TOPIC_THEME_MAP && t !== 'all');

    const matchedTopic: TopicThemeId = queryTopic ?? activeChipTopic ?? 'all';
    const tokens = TOPIC_THEME_MAP[matchedTopic];

    const themeStyle = {
      '--color-accent': tokens.accentColor,
      '--color-accent-hover': tokens.accentHoverColor,
      '--color-accent-soft': tokens.accentSoftBg,
      '--color-accent-border': tokens.accentBorderColor,
      '--theme-transition-duration': prefersReducedMotion ? '0ms' : '250ms',
    } as CSSProperties;

    return {
      accentColor: tokens.accentColor,
      matchedTopic,
      prefersReducedMotion,
      themeStyle,
    };
  }, [query, selectedTopics, prefersReducedMotion]);
}
