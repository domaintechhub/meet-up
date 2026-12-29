export const ANALYTICS_CONSENT_KEY = 'thirdplace_analytics_consent_v1';
export const GTM_CONTAINER_ID = 'GTM-KFH77B5S';

export type AnalyticsConsentChoice = 'accepted' | 'rejected' | null;

export const CONSENT_CHANGED_EVENT = 'thirdplace:analytics-consent-changed';
export const OPEN_CONSENT_BANNER_EVENT = 'thirdplace:open-consent-banner';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function getAnalyticsConsent(): AnalyticsConsentChoice {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ANALYTICS_CONSENT_KEY);
    if (raw === 'accepted' || raw === 'rejected') return raw;
    return null;
  } catch {
    return null;
  }
}

function clearGoogleAnalyticsCookies(): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const host = window.location.hostname;
  const parts = host.split('.');
  const candidateDomains = ['', host, `.${host}`];
  if (parts.length >= 2) {
    const rootDomain = parts.slice(-2).join('.');
    candidateDomains.push(rootDomain, `.${rootDomain}`);
  }
  const cookieNames = document.cookie
    .split(';')
    .map((entry) => entry.trim().split('=')[0])
    .filter((name) => name === '_ga' || name === '_gid' || name.startsWith('_ga_'));

  for (const name of cookieNames) {
    for (const domain of candidateDomains) {
      const domainAttr = domain ? `; domain=${domain}` : '';
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domainAttr}`;
    }
  }
}

export function loadGtmIfConsented(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (getAnalyticsConsent() !== 'accepted') return false;
  if (document.querySelector(`script[data-tp-gtm="${GTM_CONTAINER_ID}"]`)) {
    return true;
  }
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  window.gtag('js', new Date());
  window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });

  const script = document.createElement('script');
  script.async = true;
  script.dataset.tpGtm = GTM_CONTAINER_ID;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_CONTAINER_ID}`;
  document.head.appendChild(script);
  return true;
}

export function setAnalyticsConsent(choice: 'accepted' | 'rejected'): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_KEY, choice);
  } catch {
    // ignore storage errors
  }

  if (choice === 'accepted') {
    loadGtmIfConsented();
  } else {
    clearGoogleAnalyticsCookies();
    const existing = document.querySelector(`script[data-tp-gtm="${GTM_CONTAINER_ID}"]`);
    if (existing) existing.remove();
  }

  window.dispatchEvent(new CustomEvent(CONSENT_CHANGED_EVENT, { detail: choice }));
}

export function openConsentBanner(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_CONSENT_BANNER_EVENT));
}

export type KeyEventName =
  | 'sign_up'
  | 'post_neighbor_card'
  | 'host_table'
  | 'join_table'
  | 'send_meetup_request'
  | 'generate_lead';

export const KEY_EVENTS: readonly KeyEventName[] = [
  'sign_up',
  'post_neighbor_card',
  'host_table',
  'join_table',
  'send_meetup_request',
  'generate_lead',
] as const;

export function trackKeyEvent(
  eventName: KeyEventName,
  params?: Record<string, string | number | boolean>,
): boolean {
  if (typeof window === 'undefined') return false;
  if (getAnalyticsConsent() !== 'accepted') return false;
  if (!loadGtmIfConsented()) return false;

  window.dataLayer = window.dataLayer || [];
  const payload: Record<string, string | number | boolean> = {
    event: eventName,
  };
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (
        typeof value === 'string' ||
        typeof value === 'number' ||
        typeof value === 'boolean'
      ) {
        payload[key] = value;
      }
    }
  }
  window.dataLayer.push(payload);
  return true;
}
