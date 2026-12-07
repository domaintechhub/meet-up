import { useCallback, useEffect, useState } from 'react';
import { clearPlacesMemoryCache } from '../lib/placesSearch/cache';
import { clearAllThirdPlaceStorage, STORAGE_KEYS } from '../lib/storageKeys';

export { STORAGE_KEYS };

export function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function clearAllDemoStorage(): void {
  clearAllThirdPlaceStorage();
  clearPlacesMemoryCache();
}

export function useLocalStorage<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(() => readStorage<T>(key, initialValue));

  useEffect(() => {
    writeStorage(key, value);
  }, [key, value]);

  const setStoredValue = useCallback((updater: T | ((prev: T) => T)) => {
    setValue((prev) => {
      const next = typeof updater === 'function' ? (updater as (p: T) => T)(prev) : updater;
      writeStorage(key, next);
      return next;
    });
  }, [key]);

  return [value, setStoredValue] as const;
}
