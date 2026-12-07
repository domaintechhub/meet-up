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
  const [locale, setLocaleState] = useState<Locale>(() => dataService.getLocale());
  const [dataSaver, setDataSaverState] = useState<boolean>(() => dataService.getDataSaver());

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(dataService.saveLocale(next));
  }, []);

  const setDataSaver = useCallback((next: boolean) => {
    setDataSaverState(dataService.saveDataSaver(next));
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => dataService.saveLocale(prev === 'en' ? 'sw' : 'en'));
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
