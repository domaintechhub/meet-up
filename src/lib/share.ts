import { configuredSiteUrl } from './appMode';

export interface SharePayload {
  title: string;
  text: string;
  url: string;
}

export function buildAbsoluteShareUrl(pathOrUrl?: string): string {
  const base =
    configuredSiteUrl ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://thirdplacecoffee.online');

  if (!pathOrUrl) {
    if (typeof window !== 'undefined') {
      return configuredSiteUrl
        ? `${configuredSiteUrl}${window.location.pathname}${window.location.search}`
        : window.location.href;
    }
    return base;
  }

  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }
  const normalizedPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${base.replace(/\/+$/, '')}${normalizedPath}`;
}

export function buildWhatsAppShareUrl(payload: SharePayload): string {
  const resolvedUrl = buildAbsoluteShareUrl(payload.url);
  const message = `${payload.text}\n${resolvedUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to textarea fallback
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.className = 'fixed -left-[9999px] top-0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function canUseNativeShare(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}
