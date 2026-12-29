import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowDown, ArrowRight, ArrowUpRight, ChevronDown, Mail, ShieldCheck } from 'lucide-react';
import { openConsentBanner } from '../lib/analyticsConsent';

interface PolicyTopic {
  id: string;
  label: string;
  summary: string;
}

interface PolicyCard {
  id: string;
  index: string;
  lineOne: string;
  lineTwo: string;
  surfaceHex: string;
  stickyTopClass: string;
  lead: string;
  topics: PolicyTopic[];
  nextTargetId: string;
  nextLabel: string;
}

const EFFECTIVE_DATE = '22 December 2026';

const POLICY_CARDS: PolicyCard[] = [
  {
    id: 'controller-data',
    index: '01',
    lineOne: 'Who We Are',
    lineTwo: '& Data Collected',
    surfaceHex: '#261814',
    stickyTopClass: 'md:top-[76px]',
    lead: 'This Privacy Policy applies to ThirdPlace Kenya under the Data Protection Act, 2019 (KDPA) and the Data Protection (General) Regulations, 2021. ThirdPlace Kenya is for adults aged 18 and older.',
    topics: [
      {
        id: 'controller-identity',
        label: 'Data controller',
        summary:
          'Data controller: ThirdPlace Kenya, an independent community directory operating in Kenya. Privacy contact: thirdplacecoffeeke@gmail.com. We handle personal data in line with the Kenya Data Protection Act, 2019 (KDPA), and you can use this address for any data-protection question or request.',
      },
      {
        id: 'account-profile',
        label: 'Account & profile',
        summary:
          'Account & profile: email address, display name or nickname, neighborhood or city, optional profile photo, bio, interests, availability windows, membership date, and notification preferences.',
      },
      {
        id: 'connections-meetups',
        label: 'Connections & meetups',
        summary:
          'Connections & meetups: meetup requests, accepted/declined status, saved places and favorites, followed neighborhoods/hosts, blocked users, open-table RSVPs, waitlists, follow-ups, and reviews.',
      },
      {
        id: 'contact-messages-safety',
        label: 'Contacts, messages & safety',
        summary:
          'Private contact details (email or Kenyan mobile number) are stored separately and shared only when you accept a meetup request. Messages in accepted connections, safety reports, block reasons, and moderation audit records are kept strictly non-public.',
      },
      {
        id: 'location-technical',
        label: 'Location & technical data',
        summary:
          'Approximate neighborhood/city coordinates rounded to protect home privacy. Precise browser geolocation is requested ONLY when you click a "Near me" or "Find places near me" button, never automatically on page load. Security logs, authentication sessions, rate-limit counters, and error diagnostics are processed to keep the platform safe.',
      },
      {
        id: 'children-policy',
        label: 'Adults only (18+)',
        summary:
          'ThirdPlace Kenya is restricted to adults aged 18 years and over. We do not knowingly collect personal data from children under 18. If we learn that an account belongs to someone under 18, we suspend it and delete associated personal data promptly upon verification.',
      },
    ],
    nextTargetId: 'lawful-bases',
    nextLabel: 'Next: Lawful bases & email',
  },
  {
    id: 'lawful-bases',
    index: '02',
    lineOne: 'Lawful Bases',
    lineTwo: '& Email Consent',
    surfaceHex: '#39251F',
    stickyTopClass: 'md:top-[90px]',
    lead: 'Every processing activity relies on a specific lawful basis under Section 30 of the Kenya Data Protection Act, 2019.',
    topics: [
      {
        id: 'contract-necessity',
        label: 'Contract (s.30(1)(b))',
        summary:
          'Providing core account, directory, neighbor-card, meetup-request, RSVP, and messaging features you request relies on necessity for performing our service terms with you.',
      },
      {
        id: 'consent-basis',
        label: 'Consent (s.30(1)(a))',
        summary:
          'Optional analytics cookies (Google Tag Manager / Google Analytics 4), browser geolocation, optional profile photos, and non-essential digest or promotional emails rely strictly on your explicit opt-in consent. You may withdraw consent at any time without affecting prior lawful processing.',
      },
      {
        id: 'legitimate-interests',
        label: 'Legitimate interests (s.30(1)(b)(vii))',
        summary:
          'Fraud detection, rate limiting, preventing spam or fake/private-home listings, platform security, and defending legal claims rely on legitimate interests balanced against your rights and freedoms.',
      },
      {
        id: 'legal-obligation',
        label: 'Legal obligation (s.30(1)(b)(iii))',
        summary:
          'Handling safety reports, responding to valid Kenyan court orders or statutory notices, and fulfilling KDPA data-subject rights rely on compliance with applicable Kenyan law.',
      },
      {
        id: 'direct-marketing',
        label: 'Direct marketing (s.37)',
        summary:
          'Transactional emails (account verification, password reset, security alerts, and direct meetup request notices) are sent to operate your account. Optional email digests or updates require opt-in consent under Section 37 of the KDPA, and you can unsubscribe or adjust cadence anytime in Settings.',
      },
    ],
    nextTargetId: 'sharing-transfers',
    nextLabel: 'Next: Processors & transfers',
  },
  {
    id: 'sharing-transfers',
    index: '03',
    lineOne: 'Processors &',
    lineTwo: 'Transfers Abroad',
    surfaceHex: '#4E342A',
    stickyTopClass: 'md:top-[104px]',
    lead: 'We never sell personal data. Personal data is disclosed only to the named service providers below, including cross-border transfers governed by Part VI of the KDPA.',
    topics: [
      {
        id: 'core-infrastructure',
        label: 'Supabase, Vercel & Resend',
        summary:
          'Supabase Inc. (database, authentication, storage, realtime, and edge functions), Vercel Inc. (web hosting, edge routing, serverless contact endpoint), and Resend Inc. (transactional and opted-in digest email delivery) process account and service data under data-processing terms.',
      },
      {
        id: 'google-analytics',
        label: 'Google LLC (opt-in only)',
        summary:
          'Google Tag Manager (container GTM-KFH77B5S) and Google Analytics 4 (measurement ID G-MDJCEGSXER), operated by Google LLC, are blocked by default and load ONLY after you click "Accept analytics" on the consent banner. They measure aggregate page views, scroll activity, and anonymized key events (such as sign-ups, neighbor card posts, table joins, meetup requests, and contact form submissions) without sending names, emails, or message text.',
      },
      {
        id: 'maps-osm',
        label: 'OpenStreetMap & Nominatim',
        summary:
          'Map tiles and optional place lookups use OpenStreetMap Foundation / Nominatim and Overpass services. When you click to search places or view a map, your browser or server sends standard HTTP request data (IP address, user-agent) and the public area query you entered.',
      },
      {
        id: 'cross-border',
        label: 'Part VI cross-border transfers',
        summary:
          'Several processors above host data outside Kenya (primarily in the United States and European Union). Transfers rely on KDPA Part VI safeguards (including standard contractual clauses / data-processing addenda, TLS encryption in transit, encryption at rest, and access controls) and consent where applicable.',
      },
      {
        id: 'public-vs-private',
        label: 'Public vs. private fields',
        summary:
          'Public cards display only your name, optional photo, neighborhood, bio, interests, and availability. Your email address and phone number are never shown publicly. We do not sell, rent, or broker personal data.',
      },
    ],
    nextTargetId: 'retention-rights',
    nextLabel: 'Next: Retention & your rights',
  },
  {
    id: 'retention-rights',
    index: '04',
    lineOne: 'Retention &',
    lineTwo: 'KDPA Rights',
    surfaceHex: '#664333',
    stickyTopClass: 'md:top-[118px]',
    lead: 'We apply defined retention schedules and statutory response timeframes under the Kenya Data Protection Act, 2019 and General Regulations, 2021.',
    topics: [
      {
        id: 'retention-schedule',
        label: 'Retention schedule',
        summary:
          'Active account & profile records: kept until you delete your account. Ended open-table events: hidden from public listings immediately after ending and retained up to 90 days for activity history. Meetup messages & requests: retained while account is active and deleted within 30 days of account deletion. Safety reports & moderation audit logs: up to 24 months for safety and legal defense. Security & rate-limit logs: up to 90 days. Contact-form submissions: up to 12 months after resolution. Backups purge automatically within 35 days.',
      },
      {
        id: 'your-rights',
        label: 'Your rights',
        summary:
          'Under the KDPA you have the right to: (a) be informed of how your data is used, (b) access copies of your personal data, (c) correct inaccurate or incomplete data, (d) delete data where retention is no longer justified, (e) object to or restrict processing, (f) request data portability, and (g) withdraw consent at any time.',
      },
      {
        id: 'response-timelines',
        label: 'Response timeframes',
        summary:
          'We verify identity before fulfilling rights requests. We acknowledge requests within 7 calendar days; respond to correction, objection, or deletion requests within 14 calendar days (or 7 days where urgent safety applies); and provide copies/access exports within 21 calendar days, consistent with the Data Protection (General) Regulations, 2021.',
      },
      {
        id: 'self-service-export',
        label: 'Export & delete in-app',
        summary:
          'Signed-in members can download a JSON copy of local/account preferences and submit a deletion request directly from Settings (/settings), or email thirdplacecoffeeke@gmail.com to exercise any KDPA right free of charge.',
      },
      {
        id: 'odpc-complaints',
        label: 'ODPC complaint right',
        summary:
          'If you are dissatisfied with our response, you may lodge a complaint with the Office of the Data Protection Commissioner (ODPC): Britam Towers, 12th Floor, Hospital Road, Upperhill, Nairobi; P.O. Box 30920-00100, Nairobi; Tel: +254 20 780 1800; Online portal: https://cie.odpc.go.ke; Website: https://www.odpc.go.ke.',
      },
    ],
    nextTargetId: 'cookies-storage',
    nextLabel: 'Next: Cookies & browser storage',
  },
  {
    id: 'cookies-storage',
    index: '05',
    lineOne: 'Cookies &',
    lineTwo: 'Local Storage',
    surfaceHex: '#81543C',
    stickyTopClass: 'md:top-[132px]',
    lead: 'We separate strictly essential storage from optional analytics cookies. Non-essential cookies never load unless you opt in, and you can withdraw consent anytime via "Cookie settings" in the footer.',
    topics: [
      {
        id: 'analytics-cookies',
        label: 'Optional analytics cookies',
        summary:
          'Only set AFTER you click "Accept analytics": _ga (Google LLC, up to 2 years, distinguishes unique visitors), _ga_MDJCEGSXER (Google LLC, up to 2 years, persists GA4 session state). Declining or withdrawing removes _ga cookies and stops loading GTM.',
      },
      {
        id: 'essential-storage',
        label: 'Essential storage keys',
        summary:
          'Stored locally for core site operation and user choices: Supabase session token (sb-*-auth-token), thirdplace_analytics_consent_v1 (your consent choice), thirdplace_locale_v1, thirdplace_data_saver_v1, thirdplace_preferred_area_v1, thirdplace_places_privacy_notice_v1, thirdplace_pending_action_v1, thirdplace_post_draft_v1:*, thirdplace_quickpost_draft_v1:*.',
      },
      {
        id: 'feature-caches',
        label: 'Feature & offline caches',
        summary:
          'Used to keep saved items and offline views responsive: thirdplace_neighbors_v1, thirdplace_open_tables_v1, thirdplace_deleted_neighbor_ids_v1, thirdplace_deleted_table_ids_v1, thirdplace_joined_tables_v1, thirdplace_waitlist_tables_v1, thirdplace_sent_requests_v1, thirdplace_incoming_requests_v1, thirdplace_fav_people_v1, thirdplace_fav_tables_v1, thirdplace_blocked_ids_v1, thirdplace_reports_v1, thirdplace_local_rsvp_meta_v1, thirdplace_saved_places_v1, thirdplace_place_reports_v1, thirdplace_followups_v1, thirdplace_reviews_v1, thirdplace_messages_v1, thirdplace_invites_v1, thirdplace_notifications_v1, thirdplace_notification_prefs_v1, thirdplace_follows_v1, thirdplace_recreated_nearby_tables_v1, thirdplace_admin_audit_v1, and thirdplace_admin_media_v1.',
      },
      {
        id: 'manage-consent',
        label: 'Manage or clear storage',
        summary:
          'Use "Cookie settings" in the footer on any page to change or withdraw analytics consent at any time. Signing out clears user-session localStorage keys automatically, and you can clear all remaining site data in your browser settings.',
      },
    ],
    nextTargetId: 'privacy-contact',
    nextLabel: 'Next: Contact & inventory table',
  },
];

const STORAGE_INVENTORY: ReadonlyArray<{
  name: string;
  provider: string;
  purpose: string;
  category: string;
  duration: string;
}> = [
  {
    name: '_ga',
    provider: 'Google LLC (GA4)',
    purpose: 'Distinguishes unique visitors for aggregate usage metrics.',
    category: 'Analytics (opt-in only)',
    duration: 'Up to 2 years',
  },
  {
    name: '_ga_MDJCEGSXER',
    provider: 'Google LLC (GA4)',
    purpose: 'Maintains GA4 session state and page-view sequence.',
    category: 'Analytics (opt-in only)',
    duration: 'Up to 2 years',
  },
  {
    name: 'thirdplace_analytics_consent_v1',
    provider: 'ThirdPlace Kenya',
    purpose: 'Remembers whether you accepted or rejected optional analytics.',
    category: 'Essential',
    duration: 'Until cleared',
  },
  {
    name: 'sb-*-auth-token',
    provider: 'Supabase Auth',
    purpose: 'Keeps signed-in members authenticated securely across page loads.',
    category: 'Essential',
    duration: 'Session / until sign-out',
  },
  {
    name: 'thirdplace_locale_v1, thirdplace_data_saver_v1, thirdplace_preferred_area_v1',
    provider: 'ThirdPlace Kenya',
    purpose: 'Stores language, data-saver toggle, and selected area filter.',
    category: 'Functional',
    duration: 'Until cleared',
  },
  {
    name: 'thirdplace_post_draft_v1:*, thirdplace_quickpost_draft_v1:*',
    provider: 'ThirdPlace Kenya',
    purpose: 'Saves unfinished neighbor-card drafts locally until published or cleared.',
    category: 'Functional',
    duration: 'Until published or sign-out',
  },
  {
    name: 'thirdplace_neighbors_v1, thirdplace_open_tables_v1, thirdplace_recreated_nearby_tables_v1, thirdplace_*',
    provider: 'ThirdPlace Kenya',
    purpose: 'Caches directory cards, RSVPs, saved places, follows, messages, notifications, and moderation state.',
    category: 'Functional',
    duration: 'Cleared on sign-out or reset',
  },
];

const REQUEST_OPTIONS = [
  { id: 'access', label: 'Access / export my data', subject: 'ThirdPlace Kenya KDPA Request: Data Access' },
  { id: 'deletion', label: 'Delete my account data', subject: 'ThirdPlace Kenya KDPA Request: Data Deletion' },
  { id: 'correction', label: 'Correct my profile info', subject: 'ThirdPlace Kenya KDPA Request: Data Correction' },
  { id: 'object', label: 'Object / withdraw consent', subject: 'ThirdPlace Kenya KDPA Request: Objection or Consent Withdrawal' },
] as const;

export const PrivacyPage: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedTopics, setSelectedTopics] = useState<Record<string, string>>(() =>
    Object.fromEntries(POLICY_CARDS.map((card) => [card.id, card.topics[0].id])),
  );
  const [selectedRequestId, setSelectedRequestId] = useState<string>(REQUEST_OPTIONS[0].id);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const jumpToSection = (targetId: string) => {
    setMenuOpen(false);
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  };

  const activeRequest =
    REQUEST_OPTIONS.find((item) => item.id === selectedRequestId) ?? REQUEST_OPTIONS[0];
  const mailtoHref = `mailto:thirdplacecoffeeke@gmail.com?subject=${encodeURIComponent(
    activeRequest.subject,
  )}`;

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full bg-[#F4ECE0] text-[#39251F] focus:outline-none"
    >
      <div className="max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 md:pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="min-h-[40px] inline-flex items-center gap-2 font-mono text-mono-sm uppercase tracking-[0.08em] text-[#39251F]/80 hover:text-[#39251F] transition-colors"
          >
            <ShieldCheck className="w-4 h-4 text-[#777B55]" aria-hidden="true" />
            <span>Kenya Data Protection Act, 2019 · Privacy Policy</span>
          </Link>

          <div className="relative flex items-center gap-2.5" ref={menuRef}>
            <button
              type="button"
              data-no-glass="true"
              onClick={() => openConsentBanner()}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#FAF7F2] border border-[#39251F]/20 text-[#39251F] hover:border-[#39251F]/45 transition-colors font-label text-label-sm whitespace-nowrap cursor-pointer shadow-xs"
            >
              <span>Cookie settings</span>
            </button>

            <button
              type="button"
              data-no-glass="true"
              aria-expanded={menuOpen}
              aria-controls="privacy-sections-menu"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#39251F] text-white hover:bg-[#4E342A] transition-colors font-label text-label-sm uppercase tracking-[0.06em] whitespace-nowrap cursor-pointer"
            >
              <span>Sections</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                  menuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {menuOpen && (
              <motion.nav
                id="privacy-sections-menu"
                aria-label="Privacy policy sections"
                initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.14 }}
                className="absolute right-0 top-12 z-40 w-64 rounded-2xl bg-[#39251F] text-white border border-white/15 shadow-2xl p-2"
              >
                {POLICY_CARDS.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    data-no-glass="true"
                    onClick={() => jumpToSection(card.id)}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl text-left flex items-center justify-between gap-2 text-white/90 hover:bg-white/10 hover:text-white transition-colors font-body text-body-sm cursor-pointer"
                  >
                    <span>
                      {card.lineOne} {card.lineTwo}
                    </span>
                    <span className="font-mono text-[12px] text-[#E9DDC9]/75 tabular-nums">
                      {card.index}
                    </span>
                  </button>
                ))}
                <div className="my-1 border-t border-white/15" />
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={() => jumpToSection('privacy-contact')}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl text-left flex items-center justify-between gap-2 text-white/90 hover:bg-white/10 hover:text-white transition-colors font-body text-body-sm cursor-pointer"
                >
                  <span>Cookie Table &amp; Contact</span>
                  <span className="font-mono text-[12px] text-[#E9DDC9]/75 tabular-nums">06</span>
                </button>
              </motion.nav>
            )}
          </div>
        </div>

        <header className="mt-10 md:mt-14 mb-10 md:mb-14 max-w-4xl">
          <h1
            className="font-title font-medium tracking-[-0.03em] text-[#39251F] text-balance"
            style={{ fontSize: 'clamp(1.85rem, 3.6vw, 3.15rem)', lineHeight: 1.1 }}
          >
            How ThirdPlace Kenya collects, protects, and deletes your personal data.
          </h1>
          <p className="mt-4 font-body text-body-md text-[#5A3E33] max-w-2xl leading-relaxed">
            Effective date: <strong>{EFFECTIVE_DATE}</strong> · Last updated:{' '}
            <strong>{EFFECTIVE_DATE}</strong>. If we make material changes to this policy, we will
            update the date above and notify registered users by email or an in-app banner at least
            14 days before the changes take effect.
          </p>
          <p className="mt-3 font-body text-body-sm text-[#5A3E33]">
            For privacy questions or data-protection requests, email{' '}
            <a
              href="mailto:thirdplacecoffeeke@gmail.com"
              className="font-semibold text-[#39251F] underline underline-offset-4 hover:text-[#81543C]"
            >
              thirdplacecoffeeke@gmail.com
            </a>
            .
          </p>
        </header>
      </div>

      <section
        aria-label="Privacy policy chapters"
        className="max-w-[1280px] mx-auto px-4 md:px-page-margin pb-10 md:pb-16"
      >
        <div className="space-y-6 md:space-y-12">
          {POLICY_CARDS.map((card, cardIdx) => {
            const activeTopicId = selectedTopics[card.id] ?? card.topics[0].id;
            const activeTopic =
              card.topics.find((t) => t.id === activeTopicId) ?? card.topics[0];

            return (
              <article
                key={card.id}
                id={card.id}
                style={{
                  backgroundColor: card.surfaceHex,
                  zIndex: cardIdx + 1,
                }}
                className={`md:sticky ${card.stickyTopClass} rounded-2xl md:rounded-[28px] text-white border border-[#E9DDC9]/15 shadow-[0_-12px_36px_rgba(57,37,31,0.22)] px-6 py-8 sm:px-10 sm:py-11 md:px-12 md:py-12 min-h-[380px] md:min-h-[430px] flex flex-col justify-between scroll-mt-24`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <h2
                    className="font-title tracking-[-0.03em] leading-[1.03]"
                    style={{ fontSize: 'clamp(2.1rem, 4.4vw, 3.55rem)' }}
                  >
                    <span className="block font-medium text-white">{card.lineOne}</span>
                    <span className="block font-normal text-[#E9DDC9]/80">{card.lineTwo}</span>
                  </h2>

                  <div className="flex items-center gap-3 self-start">
                    <span className="font-mono text-mono-sm text-[#E9DDC9]/80 tabular-nums">
                      {card.index} / 05
                    </span>
                    <button
                      type="button"
                      data-no-glass="true"
                      onClick={() => jumpToSection(card.nextTargetId)}
                      aria-label={card.nextLabel}
                      className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E9DDC9]/30 text-white/95 hover:bg-white/10 hover:text-white transition-colors font-label text-label-sm cursor-pointer"
                    >
                      <span>{card.nextLabel}</span>
                      <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="mt-10 md:mt-14 pt-5 border-t border-[#E9DDC9]/20">
                  <div
                    role="tablist"
                    aria-label={`${card.lineOne} ${card.lineTwo} topics`}
                    className="flex flex-wrap items-center gap-x-6 gap-y-2 mb-5"
                  >
                    {card.topics.map((topic) => {
                      const isSelected = topic.id === activeTopic.id;
                      return (
                        <button
                          key={topic.id}
                          type="button"
                          role="tab"
                          aria-selected={isSelected}
                          data-no-glass="true"
                          onClick={() =>
                            setSelectedTopics((prev) => ({
                              ...prev,
                              [card.id]: topic.id,
                            }))
                          }
                          className={`min-h-[36px] py-1 text-left font-label text-label-md transition-colors cursor-pointer border-b-2 ${
                            isSelected
                              ? 'text-white border-[#E9DDC9]'
                              : 'text-[#E9DDC9]/80 border-transparent hover:text-white hover:border-[#E9DDC9]/45'
                          }`}
                        >
                          {topic.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <motion.div
                      key={activeTopic.id}
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.16 }}
                      className="lg:col-span-6"
                    >
                      <p className="font-body text-body-lg text-white leading-relaxed">
                        {activeTopic.summary}
                      </p>
                      <p className="mt-3 font-body text-body-sm text-[#E9DDC9]/85 leading-relaxed">
                        {card.lead}
                      </p>
                    </motion.div>

                    <ul className="lg:col-span-6 space-y-2 border-t lg:border-t-0 lg:border-l border-[#E9DDC9]/20 pt-4 lg:pt-0 lg:pl-6 font-body text-body-sm text-white/90 leading-relaxed">
                      {card.topics.map((topic) => (
                        <li
                          key={topic.id}
                          className={topic.id === activeTopic.id ? 'text-white font-medium' : 'text-[#E9DDC9]/85'}
                        >
                          {topic.summary}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section
        id="privacy-contact"
        aria-label="Cookie inventory, ODPC complaints, and data requests"
        className="max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-16 md:pb-20 scroll-mt-24 space-y-8"
      >
        <div className="rounded-2xl md:rounded-[28px] bg-[#FAF7F2] border border-[#39251F]/15 p-6 sm:p-10 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-title text-headline-sm text-[#39251F]">
              Cookies &amp; browser storage inventory
            </h2>
            <button
              type="button"
              onClick={() => openConsentBanner()}
              className="min-h-[40px] px-4 py-2 rounded-full bg-[#39251F] text-white hover:bg-[#4E342A] font-label text-label-sm cursor-pointer"
            >
              Manage cookie consent
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse font-body text-body-sm">
              <thead>
                <tr className="border-b border-[#39251F]/20 text-[#39251F]">
                  <th className="py-2.5 pr-4 font-semibold">Cookie / Key</th>
                  <th className="py-2.5 pr-4 font-semibold">Provider</th>
                  <th className="py-2.5 pr-4 font-semibold">Purpose</th>
                  <th className="py-2.5 pr-4 font-semibold">Category</th>
                  <th className="py-2.5 font-semibold">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#39251F]/10 text-[#5A3E33]">
                {STORAGE_INVENTORY.map((row) => (
                  <tr key={row.name}>
                    <td className="py-2.5 pr-4 font-mono text-[12px] text-[#39251F] break-all">
                      {row.name}
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap">{row.provider}</td>
                    <td className="py-2.5 pr-4">{row.purpose}</td>
                    <td className="py-2.5 pr-4 whitespace-nowrap">{row.category}</td>
                    <td className="py-2.5 whitespace-nowrap">{row.duration}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl md:rounded-[28px] bg-[#FAF7F2] border border-[#39251F]/15 p-6 sm:p-10 md:p-12 shadow-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 space-y-4">
              <p className="font-mono text-mono-sm uppercase tracking-[0.08em] text-[#5A3E33]">
                06 / Data Protection Contact &amp; ODPC
              </p>
              <h2
                className="font-title font-medium tracking-[-0.03em] text-[#39251F]"
                style={{ fontSize: 'clamp(1.75rem, 3vw, 2.5rem)', lineHeight: 1.1 }}
              >
                Exercise your KDPA rights
              </h2>
              <p className="font-body text-body-md text-[#5A3E33] leading-relaxed">
                Email{' '}
                <a
                  href="mailto:thirdplacecoffeeke@gmail.com"
                  className="text-[#39251F] font-semibold underline underline-offset-4 hover:text-[#81543C]"
                >
                  thirdplacecoffeeke@gmail.com
                </a>{' '}
                to request access, correction, deletion, restriction, portability, or consent
                withdrawal. You can also export your data or submit a deletion request from{' '}
                <Link to="/settings" className="font-semibold underline underline-offset-4 text-[#39251F]">
                  Settings
                </Link>
                .
              </p>
              <p className="font-body text-body-sm text-[#5A3E33] leading-relaxed">
                <strong>Supervisory authority (Kenya):</strong> Office of the Data Protection
                Commissioner (ODPC), Britam Towers, 12th Floor, Hospital Road, Upperhill, Nairobi ·
                P.O. Box 30920-00100 · Tel: +254 20 780 1800 ·{' '}
                <a
                  href="https://cie.odpc.go.ke"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4 text-[#39251F]"
                >
                  cie.odpc.go.ke
                </a>{' '}
                ·{' '}
                <a
                  href="https://www.odpc.go.ke"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4 text-[#39251F]"
                >
                  odpc.go.ke
                </a>
                .
              </p>
            </div>

            <div className="lg:col-span-6 rounded-2xl bg-[#E9DDC9]/45 border border-[#39251F]/12 p-5 sm:p-6 space-y-4">
              <p className="font-label text-label-md text-[#39251F]">
                Prepare a KDPA request email
              </p>

              <div className="flex flex-wrap gap-2">
                {REQUEST_OPTIONS.map((opt) => {
                  const isActive = opt.id === selectedRequestId;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-no-glass="true"
                      onClick={() => setSelectedRequestId(opt.id)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-full font-label text-label-sm transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#39251F] text-white'
                          : 'bg-[#FAF7F2] border border-[#39251F]/20 text-[#39251F] hover:border-[#39251F]/45'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <a
                  href={mailtoHref}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#39251F] text-white hover:bg-[#4E342A] transition-colors font-label text-label-md"
                >
                  <Mail className="w-4 h-4" aria-hidden="true" />
                  <span>Email {activeRequest.label}</span>
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </a>

                <Link
                  to="/contact"
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FAF7F2] border border-[#39251F]/20 text-[#39251F] hover:border-[#39251F]/45 transition-colors font-label text-label-md"
                >
                  <span>Open Contact page</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-[#39251F]/12 flex flex-wrap items-center justify-between gap-4">
            <p className="font-body text-body-sm text-[#5A3E33]">
              ThirdPlace Kenya · Effective &amp; last updated {EFFECTIVE_DATE}
            </p>
            <div className="flex flex-wrap items-center gap-5 font-label text-label-md">
              <Link to="/terms" className="text-[#39251F] hover:text-[#81543C] underline underline-offset-4">
                Terms
              </Link>
              <Link to="/safety" className="text-[#39251F] hover:text-[#81543C] underline underline-offset-4">
                Safety
              </Link>
              <Link to="/about" className="text-[#39251F] hover:text-[#81543C] underline underline-offset-4">
                About
              </Link>
              <Link to="/contact" className="text-[#39251F] hover:text-[#81543C] underline underline-offset-4">
                Contact
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};
