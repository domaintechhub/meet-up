import React, { createContext, useCallback, useContext } from 'react';
import { STORAGE_KEYS, useLocalStorage } from '../hooks/useLocalStorage';
import { Locale, translate, TranslationKey } from '../lib/i18n';

interface AppPreferencesContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  dataSaver: boolean;
  setDataSaver: (next: boolean) => void;
  toggleDataSaver: () => void;
  resetPreferences: () => void;
}

const AppPreferencesContext = createContext<AppPreferencesContextValue | null>(null);

export const AppPreferencesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocale] = useLocalStorage<Locale>(STORAGE_KEYS.locale, 'en');
  const [dataSaver, setDataSaver] = useLocalStorage<boolean>(STORAGE_KEYS.dataSaver, false);

  const toggleLocale = useCallback(() => {
    setLocale((prev) => (prev === 'en' ? 'sw' : 'en'));
  }, [setLocale]);

  const toggleDataSaver = useCallback(() => {
    setDataSaver((prev) => !prev);
  }, [setDataSaver]);

  const resetPreferences = useCallback(() => {
    setLocale('en');
    setDataSaver(false);
  }, [setLocale, setDataSaver]);

  return (
    <AppPreferencesContext.Provider
      value={{
        locale,
        setLocale,
        toggleLocale,
        dataSaver,
        setDataSaver,
        toggleDataSaver,
        resetPreferences,
      }}
    >
      {children}
    </AppPreferencesContext.Provider>
  );
};

export function usePreferences(): AppPreferencesContextValue {
  const ctx = useContext(AppPreferencesContext);
  if (!ctx) {
    return {
      locale: 'en',
      setLocale: () => {},
      toggleLocale: () => {},
      dataSaver: false,
      setDataSaver: () => {},
      toggleDataSaver: () => {},
      resetPreferences: () => {},
    };
  }
  return ctx;
}

export function useT() {
  const { locale } = usePreferences();
  return useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => translate(locale, key, vars),
    [locale],
  );
}
