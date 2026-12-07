import type {
  AvailabilityDayPart,
  AvailabilityDuration,
  AvailabilityMode,
  AvailabilityRecurrence,
} from '../types';
import { STORAGE_KEY_PREFIXES } from './storageKeys';

export interface PostFormDraftSlot {
  dayKey: string;
  dayPart: AvailabilityDayPart;
  timeSlot: string;
  duration: AvailabilityDuration;
}

export interface PostFormDraft {
  name: string;
  neighborhood: string;
  bio: string;
  selectedInterests: string[];
  dayKey: string;
  timeSlot: string;
  availabilityMode?: AvailabilityMode;
  recurrence?: AvailabilityRecurrence;
  timezone?: string;
  slots?: PostFormDraftSlot[];
  spot: string;
  contact: string;
  savedAtIso: string;
}

export const POST_DRAFT_PREFIX = STORAGE_KEY_PREFIXES.postDraft;

export function getPostDraftStorageKey(userId?: string | null): string {
  return `${POST_DRAFT_PREFIX}${userId ? userId : 'anon'}`;
}

function readDraftKey(key: string): PostFormDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PostFormDraft>;
    if (!parsed || typeof parsed !== 'object') return null;
    const hasContent = Boolean(
      parsed.name?.trim() ||
        parsed.neighborhood ||
        parsed.bio?.trim() ||
        (Array.isArray(parsed.selectedInterests) && parsed.selectedInterests.length > 0) ||
        parsed.dayKey ||
        parsed.timeSlot ||
        (Array.isArray(parsed.slots) && parsed.slots.some((s) => s?.dayKey || s?.timeSlot)) ||
        parsed.availabilityMode === 'flexible' ||
        parsed.spot?.trim() ||
        parsed.contact?.trim(),
    );
    if (!hasContent) return null;
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      neighborhood: typeof parsed.neighborhood === 'string' ? parsed.neighborhood : '',
      bio: typeof parsed.bio === 'string' ? parsed.bio : '',
      selectedInterests: Array.isArray(parsed.selectedInterests)
        ? parsed.selectedInterests.filter((item): item is string => typeof item === 'string')
        : [],
      dayKey: typeof parsed.dayKey === 'string' ? parsed.dayKey : '',
      timeSlot: typeof parsed.timeSlot === 'string' ? parsed.timeSlot : '',
      availabilityMode: parsed.availabilityMode === 'flexible' ? 'flexible' : 'slots',
      recurrence:
        parsed.recurrence === 'weekly' || parsed.recurrence === 'biweekly'
          ? parsed.recurrence
          : 'this_week',
      timezone: typeof parsed.timezone === 'string' ? parsed.timezone : undefined,
      slots: Array.isArray(parsed.slots) ? parsed.slots.slice(0, 7) : undefined,
      spot: typeof parsed.spot === 'string' ? parsed.spot : '',
      contact: typeof parsed.contact === 'string' ? parsed.contact : '',
      savedAtIso: typeof parsed.savedAtIso === 'string' ? parsed.savedAtIso : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function loadPostDraft(userId?: string | null): PostFormDraft | null {
  if (typeof window === 'undefined') return null;
  const userDraft = readDraftKey(getPostDraftStorageKey(userId));
  if (userDraft) return userDraft;
  if (userId) {
    return readDraftKey(getPostDraftStorageKey(null));
  }
  return null;
}

export function savePostDraft(
  userId: string | null | undefined,
  draft: Omit<PostFormDraft, 'savedAtIso'>,
): void {
  if (typeof window === 'undefined') return;
  const hasSlotContent = Boolean(
    draft.slots?.some((s) => s.dayKey || s.timeSlot || s.dayPart !== 'exact'),
  );
  const hasContent = Boolean(
    draft.name.trim() ||
      draft.neighborhood ||
      draft.bio.trim() ||
      draft.selectedInterests.length > 0 ||
      draft.dayKey ||
      draft.timeSlot ||
      hasSlotContent ||
      draft.availabilityMode === 'flexible' ||
      draft.spot.trim() ||
      draft.contact.trim(),
  );
  const key = getPostDraftStorageKey(userId);
  try {
    if (!hasContent) {
      window.localStorage.removeItem(key);
      return;
    }
    const payload: PostFormDraft = {
      ...draft,
      savedAtIso: new Date().toISOString(),
    };
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore storage quota failures
  }
}

export function clearPostDraft(userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(getPostDraftStorageKey(userId));
    window.localStorage.removeItem(getPostDraftStorageKey(null));
  } catch {
    // Ignore storage errors
  }
}

export interface QuickPostDraft {
  name: string;
  neighborhood: string;
  bio: string;
  topic: string;
  dayKey: string;
  timeSlot: string;
  contact: string;
  savedAtIso: string;
}

export const QUICK_POST_DRAFT_PREFIX = STORAGE_KEY_PREFIXES.quickPostDraft;

export function getQuickPostDraftStorageKey(userId?: string | null): string {
  return `${QUICK_POST_DRAFT_PREFIX}${userId ? userId : 'anon'}`;
}

function readQuickDraftKey(key: string): QuickPostDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<QuickPostDraft>;
    if (!parsed || typeof parsed !== 'object') return null;
    const hasContent = Boolean(
      parsed.name?.trim() ||
        parsed.neighborhood ||
        parsed.bio?.trim() ||
        parsed.dayKey ||
        parsed.timeSlot ||
        parsed.contact?.trim(),
    );
    if (!hasContent) return null;
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      neighborhood: typeof parsed.neighborhood === 'string' ? parsed.neighborhood : '',
      bio: typeof parsed.bio === 'string' ? parsed.bio : '',
      topic: typeof parsed.topic === 'string' && parsed.topic ? parsed.topic : 'Coffee',
      dayKey: typeof parsed.dayKey === 'string' ? parsed.dayKey : '',
      timeSlot: typeof parsed.timeSlot === 'string' ? parsed.timeSlot : '',
      contact: typeof parsed.contact === 'string' ? parsed.contact : '',
      savedAtIso: typeof parsed.savedAtIso === 'string' ? parsed.savedAtIso : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function loadQuickPostDraft(userId?: string | null): QuickPostDraft | null {
  if (typeof window === 'undefined') return null;
  const userDraft = readQuickDraftKey(getQuickPostDraftStorageKey(userId));
  if (userDraft) return userDraft;
  if (userId) {
    return readQuickDraftKey(getQuickPostDraftStorageKey(null));
  }
  return null;
}

export function saveQuickPostDraft(
  userId: string | null | undefined,
  draft: Omit<QuickPostDraft, 'savedAtIso'>,
): void {
  if (typeof window === 'undefined') return;
  const hasContent = Boolean(
    draft.name.trim() ||
      draft.neighborhood ||
      draft.bio.trim() ||
      draft.dayKey ||
      draft.timeSlot ||
      draft.contact.trim(),
  );
  const key = getQuickPostDraftStorageKey(userId);
  try {
    if (!hasContent) {
      window.localStorage.removeItem(key);
      return;
    }
    window.localStorage.setItem(
      key,
      JSON.stringify({ ...draft, savedAtIso: new Date().toISOString() }),
    );
  } catch {
    // Ignore storage quota failures
  }
}

export function clearQuickPostDraft(userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(getQuickPostDraftStorageKey(userId));
    window.localStorage.removeItem(getQuickPostDraftStorageKey(null));
  } catch {
    // Ignore storage errors
  }
}

