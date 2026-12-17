import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowDown, ArrowRight, ArrowUpRight, ChevronDown, Mail, ShieldCheck } from 'lucide-react';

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

const POLICY_CARDS: PolicyCard[] = [
  {
    id: 'data-collected',
    index: '01',
    lineOne: 'Data',
    lineTwo: 'We Collect',
    surfaceHex: '#261814',
    stickyTopClass: 'md:top-[76px]',
    lead: 'Depending on the features you use, ThirdPlace Kenya processes six focused categories of neighborhood and meetup data.',
    topics: [
      {
        id: 'account-profile',
        label: 'Account + profile',
        summary:
          'Account + profile: email address, name, neighborhood/city, avatar image, profile/bio, membership date, and notification preferences.',
      },
      {
        id: 'connections-meetups',
        label: 'Connections + meetups',
        summary:
          'Connections + meetups: invites, requests, accepted/declined status, saved/favorite items, follows, blocked neighbors, RSVPs, waitlists, schedule + place for meetups, plus cancellation, follow-up, and reputation/review data.',
      },
      {
        id: 'contact-details',
        label: 'Contact details',
        summary:
          'Contact details: private contact fields are kept separate; contact details are shared only in relevant situations, such as when a meetup request is accepted, and are revocable where implemented. Contact details are not shown publicly.',
      },
      {
        id: 'messages-safety',
        label: 'Messages + safety',
        summary:
          'Messages + safety: messages in accepted connections, message flags, safety reports, block/report reasons, and admin-only audit + moderation records.',
      },
      {
        id: 'location-optional',
        label: 'Location (optional)',
        summary:
          'Location (optional): approximate/neighborhood location, city/area, and optional coordinates; browser geolocation runs only when you choose to use it.',
      },
      {
        id: 'technical-operational',
        label: 'Technical + operational',
        summary:
          'Technical + operational: security/authentication records, rate-limit records, logs, notification events, places cache + provider throttling, and error/monitoring data. No secrets are intentionally collected in this document.',
      },
    ],
    nextTargetId: 'why-process',
    nextLabel: 'Next: Why we process it',
  },
  {
    id: 'why-process',
    index: '02',
    lineOne: 'Why We',
    lineTwo: 'Process It',
    surfaceHex: '#39251F',
    stickyTopClass: 'md:top-[90px]',
    lead: 'We process information only to run the directory, deliver meetup coordination, protect community safety, and satisfy applicable law.',
    topics: [
      {
        id: 'directory-service',
        label: 'Directory + meetups',
        summary:
          'To run the directory + meetup service and verify accounts so neighbors can plan reliable public coffee or community meetups.',
      },
      {
        id: 'transactional-email',
        label: 'Transactional emails',
        summary:
          'Send transactional emails including verification, account recovery, meetup requests, notifications, and optional digest updates.',
      },
      {
        id: 'safety-moderation',
        label: 'Safety + abuse prevention',
        summary:
          'Moderate safety, prevent abuse + duplicate requests, and operate + secure the service across directory and meetup flows.',
      },
      {
        id: 'legal-notice',
        label: 'Legal & safety compliance',
        summary:
          'Comply with applicable legal and safety obligations while keeping data processing limited to running the neighborhood directory and meetups.',
      },
    ],
    nextTargetId: 'sharing',
    nextLabel: 'Next: Third-party sharing',
  },
  {
    id: 'sharing',
    index: '03',
    lineOne: 'Third-Party',
    lineTwo: 'Sharing',
    surfaceHex: '#4E342A',
    stickyTopClass: 'md:top-[104px]',
    lead: 'Public directory cards show only intended public fields, private contacts and messages stay restricted, and there is no sale of personal data.',
    topics: [
      {
        id: 'public-vs-private',
        label: 'Public vs. private fields',
        summary:
          'Public directory cards show only intended public fields. Private contacts + messages are restricted to accepted contexts where you choose to share.',
      },
      {
        id: 'service-providers',
        label: 'Core processors',
        summary:
          'Service providers such as Supabase (database + auth + realtime + edge functions), Vercel (hosting), Resend (email), Supabase + Edge Function providers, and map/place providers (e.g. OpenStreetMap/Nominatim, or Google/Mapbox if configured) process data as needed.',
      },
      {
        id: 'no-sale',
        label: 'No sale of personal data',
        summary:
          'No sale of personal data. We do not sell neighbor profiles, contact fields, location details, or conversation records to third parties.',
      },
      {
        id: 'international-transfers',
        label: 'International processing',
        summary:
          'Infrastructure, email, and mapping providers may process service data outside Kenya in line with their respective provider privacy terms.',
      },
    ],
    nextTargetId: 'retention-rights',
    nextLabel: 'Next: Retention + your rights',
  },
  {
    id: 'retention-rights',
    index: '04',
    lineOne: 'Retention &',
    lineTwo: 'Your Rights',
    surfaceHex: '#664333',
    stickyTopClass: 'md:top-[118px]',
    lead: 'We retain data only as long as needed for service, safety, and legal obligations, and verify identity before acting on rights requests.',
    topics: [
      {
        id: 'retention-workflows',
        label: 'Retention lifecycle',
        summary:
          'We keep data only as long as needed for service + safety + legal requirements; retention workflows remove expired items + old notifications where implemented.',
      },
      {
        id: 'kdpa-requests',
        label: 'KDPA rights requests',
        summary:
          'If KDPA applies to your information, contact us to request access, correction, deletion, restriction, objection, or withdrawal of consent where applicable.',
      },
      {
        id: 'self-service',
        label: 'In-app edits + verification',
        summary:
          'You can edit/delete some profile + connections + content in-app; contact us for assistance or a data-deletion request. Requests are verified before action.',
      },
      {
        id: 'no-fixed-promise',
        label: 'Scope notice',
        summary:
          'No specific statutory response period, exemptions, retention periods, or response time are promised.',
      },
    ],
    nextTargetId: 'cookies-storage',
    nextLabel: 'Next: Cookies + storage',
  },
  {
    id: 'cookies-storage',
    index: '05',
    lineOne: 'Cookies &',
    lineTwo: 'Storage',
    surfaceHex: '#81543C',
    stickyTopClass: 'md:top-[132px]',
    lead: 'Browser storage stays strictly functional for sessions, saved UI preferences, and pending connection invites.',
    topics: [
      {
        id: 'essential-storage',
        label: 'Essential storage',
        summary:
          'Essential session + preference + pending-invite storage keeps sign-in state, accessibility settings, and invite links working reliably.',
      },
      {
        id: 'no-ad-tracking',
        label: 'No advertising tracking',
        summary:
          'No advertising tracking is used across ThirdPlace Kenya pages or sessions.',
      },
      {
        id: 'monitoring-hygiene',
        label: 'Monitoring boundaries',
        summary:
          'Monitoring (if enabled) should not receive secrets, passwords, or private account credentials.',
      },
    ],
    nextTargetId: 'privacy-contact',
    nextLabel: 'Next: Privacy contact + request',
  },
];

const REQUEST_OPTIONS = [
  { id: 'access', label: 'Access my data', subject: 'ThirdPlace Kenya Privacy Request: Data Access' },
  { id: 'deletion', label: 'Delete my account data', subject: 'ThirdPlace Kenya Privacy Request: Data Deletion' },
  { id: 'correction', label: 'Correct my profile info', subject: 'ThirdPlace Kenya Privacy Request: Data Correction' },
  { id: 'safety', label: 'Safety or privacy report', subject: 'ThirdPlace Kenya Privacy & Safety Inquiry' },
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
      {/* Top Floating Architectural Header Bar */}
      <div className="max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 md:pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="min-h-[40px] inline-flex items-center gap-2 font-mono text-mono-sm uppercase tracking-[0.08em] text-[#39251F]/80 hover:text-[#39251F] transition-colors"
          >
            <ShieldCheck className="w-4 h-4 text-[#777B55]" aria-hidden="true" />
            <span>Kenya Data Protection · Privacy Policy</span>
          </Link>

          <div className="relative flex items-center gap-2.5" ref={menuRef}>
            <button
              type="button"
              data-no-glass="true"
              onClick={() => jumpToSection('privacy-contact')}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#FAF7F2] border border-[#39251F]/20 text-[#39251F] hover:border-[#39251F]/45 transition-colors font-label text-label-sm uppercase tracking-[0.06em] whitespace-nowrap cursor-pointer shadow-xs"
            >
              <span>Data request</span>
              <span
                className="w-5 h-5 rounded-full bg-[#E9DDC9] inline-flex items-center justify-center text-[#39251F]"
                aria-hidden="true"
              >
                <Mail className="w-3 h-3" />
              </span>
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
                  <span>Privacy Contact</span>
                  <span className="font-mono text-[12px] text-[#E9DDC9]/75 tabular-nums">06</span>
                </button>
              </motion.nav>
            )}
          </div>
        </div>

        {/* Large Architectural Editorial Statement */}
        <header className="mt-10 md:mt-14 mb-10 md:mb-14 max-w-4xl">
          <h1
            className="font-title font-medium tracking-[-0.03em] text-[#39251F] text-balance"
            style={{ fontSize: 'clamp(1.85rem, 3.6vw, 3.15rem)', lineHeight: 1.1 }}
          >
            We process only what helps Kenyan neighbors connect safely, keeping private contacts hidden until you accept.
          </h1>
          <p className="mt-4 font-body text-body-md text-[#5A3E33] max-w-2xl leading-relaxed">
            Review how account details, optional location, meetup connections, third-party processors, retention controls, and browser storage work across ThirdPlace Kenya.
          </p>
        </header>
      </div>

      {/* Overlapping Stacked Progressive Espresso Policy Deck */}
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
                {/* Top Card Header: Two-Line Giant Two-Tone Typography */}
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

                {/* Bottom Card Zone: Hairline Rule + Interactive Unboxed Topic Tabs + Content */}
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

                  {/* Active Topic Spotlight + Compact Full Card Facts */}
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

      {/* Bottom Clean Architectural Contact & Data Request Card */}
      <section
        id="privacy-contact"
        aria-label="Privacy contact and requests"
        className="max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-16 md:pb-20 scroll-mt-24"
      >
        <div className="rounded-2xl md:rounded-[28px] bg-[#FAF7F2] border border-[#39251F]/15 p-6 sm:p-10 md:p-12 shadow-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 space-y-4">
              <p className="font-mono text-mono-sm uppercase tracking-[0.08em] text-[#5A3E33]">
                06 / Privacy Contact &amp; Legal Review
              </p>
              <h2
                className="font-title font-medium tracking-[-0.03em] text-[#39251F]"
                style={{ fontSize: 'clamp(1.75rem, 3vw, 2.5rem)', lineHeight: 1.1 }}
              >
                Privacy, data-deletion, and safety requests
              </h2>
              <p className="font-body text-body-md text-[#5A3E33] leading-relaxed">
                Contact{' '}
                <a
                  href="mailto:thirdplacecoffeeke@gmail.com"
                  className="text-[#39251F] font-semibold underline underline-offset-4 hover:text-[#81543C]"
                >
                  thirdplacecoffeeke@gmail.com
                </a>{' '}
                for privacy, data-deletion, or safety questions. All access, correction, and deletion requests are handled through this primary inbox.
              </p>
            </div>

            <div className="lg:col-span-6 rounded-2xl bg-[#E9DDC9]/45 border border-[#39251F]/12 p-5 sm:p-6 space-y-4">
              <p className="font-label text-label-md text-[#39251F]">
                Prepare a privacy request email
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
              ThirdPlace Kenya · Privacy &amp; Data Protection Disclosures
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
