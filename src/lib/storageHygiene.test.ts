// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { resetAllDemoData } from './dataService';
import { setStoredPreferredArea } from './geo';
import { savePostDraft, saveQuickPostDraft } from './postDraft';
import { clearUserSessionStorage, STORAGE_KEYS, THIRDPLACE_STORAGE_PREFIX } from './storageKeys';

function listThirdPlaceKeys(storage: Storage): string[] {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key && key.startsWith(THIRDPLACE_STORAGE_PREFIX)) {
      keys.push(key);
    }
  }
  return keys;
}

describe('I8 storage hygiene & demo data reset', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('leaves zero thirdplace_* keys in localStorage and sessionStorage after resetAllDemoData()', () => {
    window.localStorage.setItem(STORAGE_KEYS.neighbors, JSON.stringify([{ id: 'p1' }]));
    window.localStorage.setItem(STORAGE_KEYS.joinedTables, JSON.stringify(['t1']));
    window.localStorage.setItem(STORAGE_KEYS.locale, JSON.stringify('sw'));
    window.localStorage.setItem(STORAGE_KEYS.dataSaver, JSON.stringify(true));
    window.localStorage.setItem('thirdplace_custom_legacy_key', '123');
    setStoredPreferredArea('Mombasa');

    savePostDraft('user-123', {
      name: 'Wanjiku',
      neighborhood: 'Kilimani',
      bio: 'Coffee and reading along Ngong Road.',
      selectedInterests: ['Coffee'],
      dayKey: 'today',
      timeSlot: '10:30',
      spot: 'Arbor',
      contact: 'wanjiku@example.com',
    });
    saveQuickPostDraft('user-123', {
      name: 'Wanjiku',
      neighborhood: 'Kilimani',
      bio: 'Quick coffee chat this afternoon.',
      topic: 'Coffee',
      dayKey: 'today',
      timeSlot: '15:00',
      contact: '0712345678',
    });
    window.sessionStorage.setItem(STORAGE_KEYS.pendingAction, JSON.stringify({ action: { type: 'clear_cart' } }));
    window.localStorage.setItem('unrelated_app_key', 'keep-me');

    expect(listThirdPlaceKeys(window.localStorage).length).toBeGreaterThan(0);
    expect(listThirdPlaceKeys(window.sessionStorage).length).toBe(1);

    resetAllDemoData();

    expect(listThirdPlaceKeys(window.localStorage)).toEqual([]);
    expect(listThirdPlaceKeys(window.sessionStorage)).toEqual([]);
    expect(window.localStorage.getItem('unrelated_app_key')).toBe('keep-me');
  });

  it('clears user-specific drafts, caches, and pending actions on sign-out while leaving non-sensitive locale', () => {
    window.localStorage.setItem(STORAGE_KEYS.locale, JSON.stringify('sw'));
    window.localStorage.setItem(STORAGE_KEYS.sentRequests, JSON.stringify([{ id: 'r1' }]));
    window.localStorage.setItem(STORAGE_KEYS.savedPlaces, JSON.stringify([{ id: 'sp1' }]));
    savePostDraft('user-abc', {
      name: 'Amina',
      neighborhood: 'Nyali, Mombasa',
      bio: 'Morning coffee by the coast.',
      selectedInterests: ['Coffee'],
      dayKey: 'today',
      timeSlot: '09:30',
      spot: 'Nyali',
      contact: 'amina@example.com',
    });
    window.sessionStorage.setItem(STORAGE_KEYS.pendingAction, '{"action":"test"}');

    clearUserSessionStorage();

    expect(window.localStorage.getItem(STORAGE_KEYS.sentRequests)).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEYS.savedPlaces)).toBeNull();
    expect(window.sessionStorage.getItem(STORAGE_KEYS.pendingAction)).toBeNull();
    expect(listThirdPlaceKeys(window.localStorage)).toEqual([STORAGE_KEYS.locale]);
  });
});
