export interface AppModeEnv {
  PROD?: boolean;
  DEV?: boolean;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  VITE_ALLOW_DEMO_IN_PROD?: string;
  VITE_SITE_URL?: string;
}

export interface AppModeState {
  isProduction: boolean;
  isDev: boolean;
  isSupabaseConfigured: boolean;
  allowDemoInProd: boolean;
  isDemoMode: boolean;
  shouldShowMaintenanceScreen: boolean;
  missingEnvVars: string[];
  siteUrl: string;
}

export function isValidSupabaseConfig(url?: string, anonKey?: string): boolean {
  const trimmedUrl = (url ?? '').trim();
  const trimmedKey = (anonKey ?? '').trim();
  return (
    /^https?:\/\/.+/i.test(trimmedUrl) &&
    trimmedKey.length > 0 &&
    !trimmedKey.includes('your-supabase-')
  );
}

export function getMissingEnvVars(env: AppModeEnv): string[] {
  const missing: string[] = [];
  const url = (env.VITE_SUPABASE_URL ?? '').trim();
  const key = (env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  const siteUrl = (env.VITE_SITE_URL ?? '').trim();

  if (!/^https?:\/\/.+/i.test(url)) {
    missing.push('VITE_SUPABASE_URL');
  }
  if (!key || key.includes('your-supabase-')) {
    missing.push('VITE_SUPABASE_ANON_KEY');
  }
  if (!/^https?:\/\/.+/i.test(siteUrl)) {
    missing.push('VITE_SITE_URL');
  }
  return missing;
}

export function resolveAppMode(env: AppModeEnv): AppModeState {
  const isProduction = Boolean(env.PROD);
  const isDev = env.DEV !== undefined ? Boolean(env.DEV) : !isProduction;
  const isSupabaseConfigured = isValidSupabaseConfig(
    env.VITE_SUPABASE_URL,
    env.VITE_SUPABASE_ANON_KEY,
  );
  const allowDemoInProd = env.VITE_ALLOW_DEMO_IN_PROD === 'true';
  // Seeded local demo content is development-only. A production build can never
  // render sample people, places, or claims, even if a legacy flag is set.
  const isDemoMode = !isSupabaseConfigured && isDev;
  const shouldShowMaintenanceScreen = isProduction && !isSupabaseConfigured;

  return {
    isProduction,
    isDev,
    isSupabaseConfigured,
    allowDemoInProd,
    isDemoMode,
    shouldShowMaintenanceScreen,
    missingEnvVars: getMissingEnvVars(env),
    siteUrl: (env.VITE_SITE_URL ?? '').trim().replace(/\/+$/, ''),
  };
}

const currentMode = resolveAppMode(import.meta.env as AppModeEnv);

export const isProduction: boolean = currentMode.isProduction;
export const isDev: boolean = currentMode.isDev;
export const isDemoMode: boolean = currentMode.isDemoMode;
export const allowDemoInProd: boolean = currentMode.allowDemoInProd;
export const shouldShowMaintenanceScreen: boolean =
  currentMode.shouldShowMaintenanceScreen;
export const configuredSiteUrl: string = currentMode.siteUrl;

export function getRequiredSiteUrl(purpose = 'authentication'): string {
  const siteUrl = configuredSiteUrl.trim().replace(/\/+$/, '');
  if (siteUrl) return siteUrl;

  if (isProduction) {
    throw new Error(`VITE_SITE_URL is required in production for ${purpose}.`);
  }

  // Development-only convenience; production must never guess its public origin.
  return typeof window !== 'undefined' ? window.location.origin.replace(/\/+$/, '') : '';
}

export function logMissingEnvVarsInDev(): void {
  if (!import.meta.env.DEV) return;
  const missing = getMissingEnvVars(import.meta.env as AppModeEnv);
  if (missing.length > 0) {
    console.warn(
      `[ThirdPlace dev self-check] Missing or placeholder environment variable(s): ${missing.join(', ')}. Running with local browser demo data until Supabase variables are configured.`,
    );
  }
}

export function logProductionDemoModeWarning(): void {
  if (isProduction && allowDemoInProd) {
    console.warn(
      '[ThirdPlace] VITE_ALLOW_DEMO_IN_PROD=true is forbidden in production; seeded demo content cannot be enabled. Remove this flag.',
    );
  }
}
