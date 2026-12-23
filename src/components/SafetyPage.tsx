import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, Mail, ShieldAlert } from 'lucide-react';
import { IMAGES } from '../assets/images';
import { usePreferences } from '../contexts/AppPreferencesContext';
import { aiIllustrationAlt } from '../lib/placeInfo';

interface SafetyBand {
  id: string;
  title: string;
  shortDesc: string;
  actionLabel: string;
  image: string;
  imageAlt: string;
  details: string[];
  routeTo?: string;
  routeLabel?: string;
}

interface SafetyStepCard {
  id: string;
  index: string;
  title: string;
  pillLabel: string;
  description: string;
  targetBandId: string;
  routeTo?: string;
}

const SAFETY_BANDS: SafetyBand[] = [
  {
    id: 'public-places',
    title: 'PUBLIC PLACES ONLY',
    shortDesc:
      'Choose well-lit public cafes, parks, and neighborhood courtyards. Never invite strangers home or meet in isolated areas.',
    actionLabel: 'View protocol',
    image: IMAGES.placeArborKilimani,
    imageAlt: aiIllustrationAlt('a sunlit cafe courtyard'),
    details: [
      'Meet in well-lit, busy public neighborhood venues such as cafes, bookshops, or open parks.',
      'Do not invite strangers to your home or visit private residences.',
      'Bring a friend along whenever you feel unsure about a first meetup.',
    ],
    routeTo: '/tables',
    routeLabel: 'Browse public tables',
  },
  {
    id: 'consent-boundaries',
    title: 'CONSENT & BOUNDARIES',
    shortDesc:
      'Confirm you are both comfortable before meeting. It is always okay to say no, change plans, cancel, revoke contact, or block.',
    actionLabel: 'View protocol',
    image: IMAGES.kenyaBaoCoffeeTable,
    imageAlt: aiIllustrationAlt('coffee and a bao board on a table'),
    details: [
      'Confirm mutual comfort with the venue, timing, and activity before heading out.',
      'Never pressure anyone for phone numbers, photos, social handles, or private details.',
      'Contact details are shared only for relevant accepted connections and can be revoked anytime.',
    ],
    routeTo: '/privacy',
    routeLabel: 'Read privacy rules',
  },
  {
    id: 'verify-comfort',
    title: 'NO ID OR OTP SHARING',
    shortDesc:
      'Verify comfort, not documents. Never share national ID numbers, passwords, OTP codes, payment details, or location secrets.',
    actionLabel: 'View protocol',
    image: IMAGES.kenyaAcousticCowork,
    imageAlt: aiIllustrationAlt('an open coworking table'),
    details: [
      'ThirdPlace Kenya neighbors never need your government ID, bank details, or M-Pesa PIN.',
      'Never share account passwords, one-time verification codes (OTPs), or API keys.',
      'Do not collect or redistribute contact details belonging to other community members.',
    ],
    routeTo: '/contact',
    routeLabel: 'Report suspicious requests',
  },
  {
    id: 'report-block',
    title: 'REPORT & BLOCK TOOLS',
    shortDesc:
      'Use in-app block and safety report controls for harassment, scams, fake profiles, contact harvesting, or unsafe conduct.',
    actionLabel: 'View protocol',
    image: IMAGES.kenyaKaruraWalk,
    imageAlt: aiIllustrationAlt('a tree-lined walking path'),
    details: [
      'In-app blocks and contact revokes restrict access immediately across implemented flows.',
      'Safety reports may be reviewed by moderators with append-only audit logs and restricted access.',
      'No retaliation is permitted against good-faith safety reports. Email thirdplacecoffeeke@gmail.com for help.',
    ],
    routeTo: '/contact',
    routeLabel: 'Contact moderation support',
  },
  {
    id: 'real-meetups',
    title: 'REAL MEETUPS & RESPECT',
    shortDesc:
      'Confirm the spot and hour beforehand, treat venue staff and neighbors respectfully, and trust your judgment to leave if unsafe.',
    actionLabel: 'View protocol',
    image: IMAGES.kenyaMuseumCourtyard,
    imageAlt: aiIllustrationAlt('an open-air courtyard'),
    details: [
      'Confirm place and time clearly, respect local venue rules, and welcome all guests without discrimination.',
      'Reviews and feedback must reflect real experiences; fake or retaliatory reports are prohibited.',
      'Trust your judgment: leave right away if you feel unsafe, and call local emergency services for imminent danger.',
    ],
    routeTo: '/browse',
    routeLabel: 'Browse neighbors',
  },
];

const SAFETY_PILLARS: SafetyStepCard[] = [
  {
    id: 'meet',
    index: '01',
    title: 'Meet',
    pillLabel: 'Public spots only',
    description:
      'Pick well-lit neighborhood cafes, parks, or bookshops during active hours. Bring a friend whenever you prefer.',
    targetBandId: 'public-places',
  },
  {
    id: 'confirm',
    index: '02',
    title: 'Confirm',
    pillLabel: 'No IDs or OTPs',
    description:
      'Verify comfort through public plans, not documents. Keep passwords, financial info, and OTP codes completely private.',
    targetBandId: 'verify-comfort',
  },
  {
    id: 'control',
    index: '03',
    title: 'Control',
    pillLabel: 'Consent & privacy',
    description:
      'Contact info unlocks only when you accept an invite. You can cancel plans, revoke access, or block anytime.',
    targetBandId: 'consent-boundaries',
  },
  {
    id: 'protect',
    index: '04',
    title: 'Protect',
    pillLabel: 'Report or get help',
    description:
      'Leave immediately if something feels off. Use in-app reporting or contact local emergency services for imminent danger.',
    targetBandId: 'report-block',
    routeTo: '/contact',
  },
];

const TOP_ANCHOR_LINKS = [
  { id: 'public-places', label: 'Public places' },
  { id: 'consent-boundaries', label: 'Consent' },
  { id: 'verify-comfort', label: 'Privacy checks' },
  { id: 'report-block', label: 'Report & block' },
] as const;

export const SafetyPage: React.FC = () => {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const { dataSaver } = usePreferences();

  const [activeBandIdx, setActiveBandIdx] = useState<number>(0);
  const [expandedBandId, setExpandedBandId] = useState<string | null>(null);
  const [hoveredPillarId, setHoveredPillarId] = useState<string | null>(null);

  const stepBand = (delta: number) => {
    setActiveBandIdx((prev) => (prev + delta + SAFETY_BANDS.length) % SAFETY_BANDS.length);
  };

  const selectBand = (bandId: string, expand = true) => {
    const idx = SAFETY_BANDS.findIndex((b) => b.id === bandId);
    if (idx >= 0) {
      setActiveBandIdx(idx);
    }
    if (expand) {
      setExpandedBandId((prev) => (prev === bandId ? null : bandId));
    }
    const target = document.getElementById(`safety-band-${bandId}`);
    if (target) {
      target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'nearest' });
    }
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full bg-[#F2EAE1] text-[#39251F] focus:outline-none"
    >
      {/* Top Floating Pill Navigation Bar matching the editorial template */}
      <section className="max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 md:pt-8 pb-5">
        <div className="bg-[#FAF7F2]/95 rounded-full border border-[#39251F]/15 px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <Link
            to="/"
            className="min-h-[40px] inline-flex items-center gap-2 px-2 text-[#39251F] hover:text-[#773D45] transition-colors font-title text-title-sm font-semibold whitespace-nowrap shrink-0"
          >
            <ShieldAlert className="w-4 h-4 text-[#773D45]" aria-hidden="true" />
            <span>Community Safety</span>
          </Link>

          <nav
            aria-label="Safety sections"
            className="hidden lg:flex items-center gap-5"
          >
            {TOP_ANCHOR_LINKS.map((anchor) => {
              const isCurrent = SAFETY_BANDS[activeBandIdx]?.id === anchor.id;
              return (
                <button
                  key={anchor.id}
                  type="button"
                  data-no-glass="true"
                  onClick={() => selectBand(anchor.id, false)}
                  className={`min-h-[36px] text-label-md font-label transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isCurrent ? 'text-[#773D45]' : 'text-[#39251F]/80 hover:text-[#39251F]'
                  }`}
                >
                  {anchor.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/contact"
              className="min-h-[40px] inline-flex items-center justify-center px-4 sm:px-5 py-1.5 rounded-full bg-[#39251F] text-white hover:bg-[#4F352C] transition-colors font-label text-label-md whitespace-nowrap shrink-0"
            >
              Report issue
            </Link>
            <Link
              to="/tables"
              className="min-h-[40px] inline-flex items-center justify-center px-4 sm:px-5 py-1.5 rounded-full bg-[#773D45] text-white hover:bg-[#5E2E35] transition-colors font-label text-label-md whitespace-nowrap shrink-0"
            >
              Safe venues
            </Link>
          </div>
        </div>

        {/* Title & Directional Stepper Controls */}
        <div className="mt-7 md:mt-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-mono-sm text-[#5A3E33]">
              ThirdPlace Kenya · Safety Policy
            </p>
            <h1
              className="mt-1 font-title font-semibold tracking-[-0.03em] text-[#39251F] text-balance"
              style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)', lineHeight: 1.05 }}
            >
              Meet safely across Kenya
            </h1>
            <p className="mt-2 font-body text-body-sm text-[#5A3E33] max-w-xl">
              Background scenes are AI-generated illustrations, not photographs of specific venues.
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start md:self-auto">
            <button
              type="button"
              data-no-glass="true"
              aria-label="Previous safety rule"
              onClick={() => stepBand(-1)}
              className="w-11 h-11 rounded-full bg-[#E9DDC9] text-[#39251F] hover:bg-[#DCCCB3] transition-colors inline-flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-no-glass="true"
              aria-label="Next safety rule"
              onClick={() => stepBand(1)}
              className="w-11 h-11 rounded-full bg-[#773D45] text-white hover:bg-[#5E2E35] transition-colors inline-flex items-center justify-center cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Interactive Horizontal Stacked Photo-Reveal Bands */}
      <section aria-label="Safety guidelines" className="border-t border-[#39251F]/25">
        {SAFETY_BANDS.map((band, idx) => {
          const isActive = idx === activeBandIdx;
          const isExpanded = expandedBandId === band.id;

          return (
            <div
              key={band.id}
              id={`safety-band-${band.id}`}
              className="border-b border-[#39251F]/25"
            >
              <div
                onMouseEnter={() => setActiveBandIdx(idx)}
                className={`relative overflow-hidden transition-colors duration-200 ${
                  isActive ? 'bg-[#4E2329] text-white' : 'bg-[#F2EAE1] text-[#39251F]'
                }`}
              >
                {/* Revealed full-bleed velvet-scrimmed photography when active */}
                {isActive && !dataSaver && (
                  <img
                    src={band.image}
                    alt={band.imageAlt}
                    width={1440}
                    height={360}
                    loading="eager"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover opacity-45 pointer-events-none select-none transition-opacity duration-300 motion-reduce:transition-none"
                  />
                )}
                {isActive && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-r from-[#2D1418]/85 via-[#4E2329]/65 to-[#39251F]/80 pointer-events-none"
                  />
                )}

                <div className="relative z-10 max-w-[1280px] mx-auto px-4 md:px-page-margin py-6 md:py-8 grid grid-cols-1 lg:grid-cols-12 items-start lg:items-center gap-5">
                  <div className="lg:col-span-7">
                    <button
                      type="button"
                      data-no-glass="true"
                      aria-expanded={isExpanded}
                      onFocus={() => setActiveBandIdx(idx)}
                      onClick={() => selectBand(band.id, true)}
                      className="text-left w-full cursor-pointer focus:outline-none"
                    >
                      <h2
                        className={`font-title font-normal uppercase tracking-[-0.02em] transition-colors ${
                          isActive ? 'text-white' : 'text-[#39251F]'
                        }`}
                        style={{ fontSize: 'clamp(1.75rem, 3.8vw, 3.15rem)', lineHeight: 1.05 }}
                      >
                        {band.title}
                      </h2>
                    </button>
                  </div>

                  <div className="lg:col-span-5 flex flex-col items-start lg:items-end justify-between gap-4">
                    <p
                      className={`font-body text-body-md leading-snug max-w-md lg:text-left ${
                        isActive ? 'text-white/90' : 'text-[#5A3E33]'
                      }`}
                    >
                      {band.shortDesc}
                    </p>

                    <div className="flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        data-no-glass="true"
                        aria-expanded={isExpanded}
                        onClick={() => selectBand(band.id, true)}
                        className={`min-h-[40px] inline-flex items-center gap-2 font-title text-title-lg font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isActive
                            ? 'text-white hover:text-[#E9DDC9]'
                            : 'text-[#39251F] hover:text-[#773D45]'
                        }`}
                      >
                        <span>{isExpanded ? 'Hide protocol' : band.actionLabel}</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {isExpanded && (
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16 }}
                  className="bg-[#FAF7F2] border-t border-[#39251F]/15"
                >
                  <div className="max-w-[1280px] mx-auto px-4 md:px-page-margin py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className="lg:col-span-8">
                      <ul className="space-y-2.5 list-disc pl-5 font-body text-body-md text-[#39251F]">
                        {band.details.map((detail) => (
                          <li key={detail}>{detail}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="lg:col-span-4 flex flex-wrap lg:justify-end items-center gap-3">
                      {band.routeTo && band.routeLabel && (
                        <Link
                          to={band.routeTo}
                          className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#773D45] text-white hover:bg-[#5E2E35] transition-colors font-label text-label-md whitespace-nowrap"
                        >
                          <span>{band.routeLabel}</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </div>
          );
        })}
      </section>

      {/* Bottom 4-Column Numbered Editorial Strip with Burgundy Pill Morph Hover */}
      <section className="max-w-[1280px] mx-auto px-4 md:px-page-margin py-14 md:py-20">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 md:gap-10">
          {SAFETY_PILLARS.map((pillar) => {
            const isHovered = hoveredPillarId === pillar.id;

            return (
              <div
                key={pillar.id}
                onMouseEnter={() => setHoveredPillarId(pillar.id)}
                onMouseLeave={() => setHoveredPillarId(null)}
                className="flex flex-col gap-4"
              >
                <button
                  type="button"
                  data-no-glass="true"
                  onFocus={() => setHoveredPillarId(pillar.id)}
                  onBlur={() => setHoveredPillarId(null)}
                  onClick={() => {
                    if (pillar.routeTo) {
                      navigate(pillar.routeTo);
                    } else {
                      selectBand(pillar.targetBandId, true);
                    }
                  }}
                  aria-label={`${pillar.title} ${pillar.index}: ${pillar.pillLabel}`}
                  className="h-16 w-full text-left flex items-center cursor-pointer focus:outline-none"
                >
                  {isHovered ? (
                    <span className="w-full h-14 px-5 rounded-full bg-[#773D45] text-white inline-flex items-center justify-center font-label text-label-lg whitespace-nowrap transition-all duration-150">
                      {pillar.pillLabel}
                    </span>
                  ) : (
                    <span className="inline-flex items-start gap-1 text-[#39251F]">
                      <span
                        className="font-title font-normal tracking-[-0.03em]"
                        style={{ fontSize: 'clamp(2.25rem, 3.6vw, 3.25rem)', lineHeight: 1 }}
                      >
                        {pillar.title}
                      </span>
                      <sup className="font-mono text-[13px] font-medium text-[#773D45] mt-1 tabular-nums">
                        {pillar.index}
                      </sup>
                    </span>
                  )}
                </button>

                <p className="font-body text-body-sm text-[#5A3E33] leading-relaxed">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </div>

        {/* Essential Legal & Emergency Disclosures (No Guarantees Notice) */}
        <div className="mt-14 pt-8 border-t border-[#39251F]/20 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-3">
            <h2 className="font-title text-title-md text-[#39251F]">
              Emergency help &amp; policy disclosures
            </h2>
            <p className="font-body text-body-sm text-[#5A3E33] leading-relaxed">
              We try to reduce abuse but cannot verify every person or guarantee safety. For imminent danger in Kenya, call emergency services immediately on{' '}
              <strong className="text-[#39251F]">999</strong>,{' '}
              <strong className="text-[#39251F]">112</strong>, or{' '}
              <strong className="text-[#39251F]">911</strong>. Tell the dispatcher your exact location (venue name, street, and neighborhood), what is happening, and whether anyone is injured or in immediate danger.
            </p>
          </div>

          <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-3">
            <a
              href="mailto:thirdplacecoffeeke@gmail.com"
              className="min-h-[40px] inline-flex items-center gap-2 font-label text-label-md text-[#39251F] hover:text-[#773D45] underline underline-offset-4"
            >
              <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>thirdplacecoffeeke@gmail.com</span>
            </a>
            <div className="flex flex-wrap items-center gap-4 font-label text-label-md">
              <Link to="/terms" className="text-[#39251F] hover:text-[#773D45] underline">
                Terms
              </Link>
              <Link to="/privacy" className="text-[#39251F] hover:text-[#773D45] underline">
                Privacy
              </Link>
              <Link to="/about" className="text-[#39251F] hover:text-[#773D45] underline">
                About
              </Link>
              <Link to="/contact" className="text-[#39251F] hover:text-[#773D45] underline">
                Contact
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};
