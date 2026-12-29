// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ANALYTICS_CONSENT_KEY,
  GTM_CONTAINER_ID,
  KEY_EVENTS,
  trackKeyEvent,
} from './analyticsConsent';

describe('trackKeyEvent', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.dataLayer = undefined;
    window.gtag = undefined;
    document.querySelectorAll(`script[data-tp-gtm="${GTM_CONTAINER_ID}"]`).forEach((el) => el.remove());
  });

  afterEach(() => {
    window.localStorage.clear();
    window.dataLayer = undefined;
    window.gtag = undefined;
    document.querySelectorAll(`script[data-tp-gtm="${GTM_CONTAINER_ID}"]`).forEach((el) => el.remove());
  });

  it('does not track or load GTM when consent is unset', () => {
    expect(trackKeyEvent('sign_up', { method: 'email' })).toBe(false);
    expect(window.dataLayer).toBeUndefined();
    expect(document.querySelector(`script[data-tp-gtm="${GTM_CONTAINER_ID}"]`)).toBeNull();
  });

  it('does not track when consent is rejected', () => {
    window.localStorage.setItem(ANALYTICS_CONSENT_KEY, 'rejected');
    expect(trackKeyEvent('join_table', { category: 'Cafes & Chai' })).toBe(false);
    expect(window.dataLayer).toBeUndefined();
  });

  it('pushes key events with primitive params once consent is accepted', () => {
    window.localStorage.setItem(ANALYTICS_CONSENT_KEY, 'accepted');
    const tracked = trackKeyEvent('sign_up', { method: 'email', has_invite: true });
    expect(tracked).toBe(true);
    expect(window.dataLayer).toBeDefined();
    expect(window.dataLayer).toContainEqual({
      event: 'sign_up',
      method: 'email',
      has_invite: true,
    });
    expect(KEY_EVENTS).toEqual([
      'sign_up',
      'post_neighbor_card',
      'host_table',
      'join_table',
      'send_meetup_request',
      'generate_lead',
    ]);
  });
});
