import React, { createContext, useCallback, useContext, useState } from 'react';
import * as dataService from '../lib/dataService';
import { Locale, translate, TranslationKey } from '../lib/i18n';

interface AppPreferencesContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  dataSaver: boolean;
  setDataSaver: (next: boolean) => void;
  toggleDataSaver: () => void;
  resetPreferences: (persist?: boolean) => void;
}

const AppPreferencesContext = createContext<AppPreferencesContextValue | null>(null);

export const AppPreferencesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Kiswahili is not exposed until the full app, seeded content, metadata, and
  // policy copy are translated. Keep production English-only rather than
  // presenting a partial language switch. `translate('sw', ...)` remains tested
  // for future completion, but app preferences cannot select it.
  const [locale, setLocaleState] = useState<Locale>('en');
  const [dataSaver, setDataSaverState] = useState<boolean>(() => dataService.getDataSaver());

  const setLocale = useCallback((_next: Locale) => {
    setLocaleState(dataService.saveLocale('en'));
  }, []);

  const setDataSaver = useCallback((next: boolean) => {
    setDataSaverState(dataService.saveDataSaver(next));
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState(dataService.saveLocale('en'));
  }, []);

  const toggleDataSaver = useCallback(() => {
    setDataSaverState((prev) => dataService.saveDataSaver(!prev));
  }, []);

  const resetPreferences = useCallback((persist = true) => {
    const defaults = dataService.resetPreferences(persist);
    setLocaleState(defaults.locale);
    setDataSaverState(defaults.dataSaver);
  }, []);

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
