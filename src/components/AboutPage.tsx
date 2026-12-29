import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowDown, ArrowLeft, ArrowRight, Check, Copy, Mail, RotateCcw } from 'lucide-react';
import { useT } from '../contexts/AppPreferencesContext';
import { IMAGES } from '../assets/images';
import { SafeImage } from './SafeImage';
import {
  SculpturalPetalHeroSvg,
  WireframeOrbitalRingsSvg,
  WireframeTunnelSvg,
  WireframeTwinGlobesSvg,
} from './about/AboutGraphics';
import { isValidEmail } from '../lib/validation';
import { aiIllustrationAlt } from '../lib/placeInfo';
import { trackKeyEvent } from '../lib/analyticsConsent';

interface HighlightCard {
  id: string;
  category: string;
  title: string;
  meta: string;
  to: string;
  ctaLabel: string;
}

interface PillarItem {
  id: string;
  title: string;
  summary: string;
  details: string;
  to: string;
  linkLabel: string;
  visual: 'tunnel' | 'globes' | 'orbital';
}

interface JourneyStep {
  step: string;
  title: string;
  description: string;
}

interface RhythmItem {
  id: string;
  label: string;
  subtitle: string;
  to: string;
}

interface PhotoSpot {
  id: string;
  src: string;
  alt: string;
  caption: string;
}

const MANIFESTO_MODES = [
  {
    id: 'directory',
    label: 'Neighbors',
    lead: 'Explore and discover how we connect Kenyan neighborhoods through simple, public third places.',
  },
  {
    id: 'tables',
    label: 'Open Tables',
    lead: 'Join small host-led coffee, chai, and walking meetups at named public venues across Kenya.',
  },
  {
    id: 'consent',
    label: 'Privacy First',
    lead: 'Nearby neighbor profiles and public meetups with private contacts shared only when an invitation is accepted.',
  },
] as const;

const HIGHLIGHT_CARDS: HighlightCard[] = [
  {
    id: 'one-on-one',
    category: '1-on-1 Meetups',
    title: 'Coffee, Chai, Walks & Genuine Neighborhood Conversation',
    meta: 'Real availability · Zero algorithmic feed',
    to: '/browse',
    ctaLabel: 'Browse neighbors',
  },
  {
    id: 'open-tables',
    category: 'Open Tables',
    title: 'Small Public Group Tables Hosted at Cafes, Parks & Bookshops',
    meta: 'Live seat tracking · Automatic waitlists',
    to: '/tables',
    ctaLabel: 'View open tables',
  },
  {
    id: 'kenyan-cities',
    category: 'Kenyan Cities',
    title: 'Nairobi, Mombasa, Kisumu, Nakuru, Eldoret & Local Hubs',
    meta: 'Neighborhood guides · Map search support',
    to: '/cities',
    ctaLabel: 'Explore cities',
  },
  {
    id: 'safety-consent',
    category: 'Safety & Consent',
    title: 'Public Venues First with Direct Contact Kept Private Until Accepted',
    meta: 'Report & block tools · Admin moderation',
    to: '/safety',
    ctaLabel: 'Read safety guide',
  },
];

const PILLARS: PillarItem[] = [
  {
    id: 'availability',
    title: 'Availability & neighbor matching',
    summary:
      'People share open hours for kahawa, chai, walks, Bao, or board games so meeting someone nearby takes one thoughtful note instead of endless group chats.',
    details:
      'Every neighbor card displays only a first name, neighborhood, interests, and real availability windows. No seeded or sample profiles appear in production.',
    to: '/browse',
    linkLabel: 'Browse neighbors',
    visual: 'tunnel',
  },
  {
    id: 'tables',
    title: 'Public open tables & local spots',
    summary:
      'Hosts can open a small table at a neighborhood cafe, museum courtyard, park trail, or bookshop with clear seat caps, visitor notes, and optional waitlists.',
    details:
      'When a table reaches capacity, neighbors can join the waitlist and get notified if a seat opens up. Saved places and maps keep meetup planning grounded in real locations.',
    to: '/tables',
    linkLabel: 'Explore open tables',
    visual: 'globes',
  },
  {
    id: 'safety',
    title: 'Consent, privacy & community care',
    summary:
      'Direct contact methods stay hidden from public browsing and are exchanged only after a neighbor explicitly accepts a meetup request.',
    details:
      'Built-in reporting, one-tap blocking, restricted private messaging, and admin moderation help keep spaces welcoming across Nairobi, Mombasa, Kisumu, and surrounding communities.',
    to: '/safety',
    linkLabel: 'View safety policy',
    visual: 'orbital',
  },
];

const JOURNEY_STEPS: JourneyStep[] = [
  {
    step: '01',
    title: 'Share when you are free',
    description:
      'Post your open hours, neighborhood, and preferred third-place activities like morning kahawa, evening walks, or weekend Bao.',
  },
  {
    step: '02',
    title: 'Send or review a hello',
    description:
      'Browse neighbor profiles or open tables nearby and send a short invitation tied to a public spot and specific time.',
  },
  {
    step: '03',
    title: 'Connect only on mutual acceptance',
    description:
      'Contact details stay restricted until an invitation is accepted, giving every member clear boundaries and control.',
  },
  {
    step: '04',
    title: 'Meet in welcoming public spaces',
    description:
      'Gather at welcoming Kenyan cafes, libraries, forests, and community courtyards, with follow-ups and safety tools built in.',
  },
];

const PHOTO_SPOTS: PhotoSpot[] = [
  {
    id: 'bao',
    src: IMAGES.kenyaBaoCoffeeTable,
    alt: aiIllustrationAlt('coffee and a bao board on a sunny cafe table'),
    caption: 'Illustration: weekend kahawa and board-game tables in Kilimani and Westlands.',
  },
  {
    id: 'karura',
    src: IMAGES.kenyaKaruraWalk,
    alt: aiIllustrationAlt('a shaded forest walking trail'),
    caption: 'Illustration: unhurried morning walks and outdoor conversations on public trails.',
  },
  {
    id: 'museum',
    src: IMAGES.kenyaMuseumCourtyard,
    alt: aiIllustrationAlt('an open-air cultural courtyard'),
    caption: 'Illustration: cultural courtyards, bookshops, and quiet creative corners.',
  },
];

const RHYTHM_ITEMS: RhythmItem[] = [
  {
    id: 'coffee',
    label: 'Coffee & Chai',
    subtitle: 'Slow morning filter brews, spiced Kenyan chai, and unhurried table conversations.',
    to: '/tables',
  },
  {
    id: 'nairobi',
    label: 'Nairobi Parks & Walks',
    subtitle: 'Arboretum strolls, Karura trails, Kilimani courtyards, and K1 creative spaces.',
    to: '/cities/nairobi',
  },
  {
    id: 'mombasa',
    label: 'Mombasa Old Town',
    subtitle: 'Coastal heritage walks, Swahili spiced kahawa, and breezy afternoon catchups.',
    to: '/cities/mombasa',
  },
  {
    id: 'kisumu',
    label: 'Kisumu Lakeside',
    subtitle: 'Dunga waterfront sunsets, open conversation tables, and lakeside weekends.',
    to: '/cities/kisumu',
  },
  {
    id: 'bao',
    label: 'Books & Bao',
    subtitle: 'Independent bookshops, silent reading hours, Bao, and board-game meetups.',
    to: '/browse',
  },
  {
    id: 'cowork',
    label: 'Coworking & Art',
    subtitle: 'Acoustic coworking mornings, gallery visits, and small neighborhood circles.',
    to: '/cities',
  },
];

export const AboutPage: React.FC = () => {
  const t = useT();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const [manifestoIdx, setManifestoIdx] = useState(0);
  const [activeSlide, setActiveSlide] = useState(0);
  const [expandedPillar, setExpandedPillar] = useState<string | null>(null);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [activeRhythmId, setActiveRhythmId] = useState<string>(RHYTHM_ITEMS[0].id);

  // Inquiry form state
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [topic, setTopic] = useState('General question');
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<'name' | 'email' | 'message', string>>
  >({});
  const [submittedDraft, setSubmittedDraft] = useState<{
    mailtoHref: string;
    summaryText: string;
  } | null>(null);

  const clearFieldError = (field: 'name' | 'email' | 'message') => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      const remaining = Object.values(next).filter((m): m is string => Boolean(m));
      setFormError(remaining.length > 0 ? remaining.join(' ') : null);
      return next;
    });
  };
  const [copiedNotice, setCopiedNotice] = useState(false);

  const activeStep = JOURNEY_STEPS[activeStepIdx] ?? JOURNEY_STEPS[0];
  const activeRhythm = RHYTHM_ITEMS.find((item) => item.id === activeRhythmId) ?? RHYTHM_ITEMS[0];
  const activePhoto = PHOTO_SPOTS[activePhotoIdx] ?? PHOTO_SPOTS[0];
  const activeManifesto = MANIFESTO_MODES[manifestoIdx] ?? MANIFESTO_MODES[0];

  const stepSlide = (delta: number) => {
    setActiveSlide((prev) => (prev + delta + HIGHLIGHT_CARDS.length) % HIGHLIGHT_CARDS.length);
  };

  const stepJourney = (delta: number) => {
    setActiveStepIdx((prev) => (prev + delta + JOURNEY_STEPS.length) % JOURNEY_STEPS.length);
  };

  const scrollToSection = (elementId: string) => {
    const target = document.getElementById(elementId);
    if (target) {
      target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  const handleInquiryReset = () => {
    setSenderName('');
    setSenderEmail('');
    setTopic('General question');
    setMessage('');
    setFormError(null);
    setFieldErrors({});
    setSubmittedDraft(null);
    setCopiedNotice(false);
  };

  const handleInquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = senderName.trim();
    const cleanEmail = senderEmail.trim();
    const cleanMessage = message.trim();

    const nextErrors: Partial<Record<'name' | 'email' | 'message', string>> = {};
    if (cleanName.length < 2) {
      nextErrors.name = 'Please enter your name (at least 2 characters).';
    }
    if (!isValidEmail(cleanEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (cleanMessage.length < 10) {
      nextErrors.message = 'Please include a brief note (at least 10 characters).';
    }

    const errorList = Object.values(nextErrors).filter((m): m is string => Boolean(m));
    if (errorList.length > 0) {
      setFieldErrors(nextErrors);
      setFormError(errorList.join(' '));
      return;
    }

    setFieldErrors({});
    setFormError(null);
    const subject = `[ThirdPlace Kenya About] ${topic} from ${cleanName}`;
    const body = `Name: ${cleanName}\nReply Email: ${cleanEmail}\nTopic: ${topic}\n\n${cleanMessage}`;
    const mailtoHref = `mailto:thirdplacecoffeeke@gmail.com?subject=${encodeURIComponent(
      subject,
    )}&body=${encodeURIComponent(body)}`;

    trackKeyEvent('generate_lead', {
      form_name: 'about_inquiry',
      topic,
    });
    setSubmittedDraft({
      mailtoHref,
      summaryText: `${subject}\n\n${body}`,
    });
  };

  const handleCopyInquiry = async () => {
    if (!submittedDraft) return;
    try {
      await navigator.clipboard.writeText(submittedDraft.summaryText);
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2500);
    } catch {
      setCopiedNotice(false);
    }
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full bg-[#FAF7F2] text-[#39251F] focus:outline-none"
    >
      {/* 1. Opening Typographic Hero + Sculptural Walnut Canvas */}
      <section className="bg-[#FAF7F2] pt-10 md:pt-16">
        <div className="max-w-[1280px] mx-auto px-4 md:px-page-margin pb-8 md:pb-12">
          <p className="font-mono text-mono-sm text-[#81543C] tracking-wide mb-3">
            {t('about.kicker')}
          </p>
          <h1
            className="font-title font-normal tracking-[-0.025em] text-[#39251F] max-w-4xl text-balance"
            style={{ fontSize: 'clamp(2.15rem, 4.3vw, 3.65rem)', lineHeight: 1.12 }}
          >
            {t('about.titleBefore')} <span className="text-[#81543C]">{t('about.titleBrand')}</span>{t('about.titleAfter')}
          </h1>

          <div className="mt-8 md:mt-10 pt-5 border-t border-[#E9DDC9] flex flex-wrap items-center gap-5">
            <Link
              to="/browse"
              className="min-h-[44px] inline-flex items-center gap-2.5 px-6 py-2.5 rounded-full bg-[#81543C] text-white hover:bg-[#6A432F] transition-colors font-label text-label-md whitespace-nowrap shrink-0"
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
              <span>{t('browse.loadingTitle')}</span>
            </Link>
            <button
              type="button"
              data-no-glass="true"
              onClick={() => scrollToSection('about-pillars')}
              className="min-h-[44px] inline-flex items-center gap-2 px-2 py-2 text-[#39251F] hover:text-[#81543C] transition-colors font-label text-label-md whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowDown className="w-4 h-4 text-[#81543C]" aria-hidden="true" />
              <span>{t('about.howItWorks')}</span>
            </button>
          </div>
        </div>

        {/* Sculptural Walnut Feature Banner */}
        <div className="relative w-full min-h-[340px] md:min-h-[440px] overflow-hidden bg-[#39251F] text-white">
          <SculpturalPetalHeroSvg />
          <div className="relative z-10 max-w-[1280px] mx-auto px-4 md:px-page-margin h-full min-h-[340px] md:min-h-[440px] py-10 md:py-12 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-4">
              <span className="font-title text-title-md text-white/90">ThirdPlace Kenya</span>
              <span className="font-mono text-mono-sm text-white/80">
                Nairobi · Mombasa · Kisumu
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 items-end gap-6 pt-12">
              <div className="md:col-span-5">
                <p className="font-body text-body-md text-white/85 max-w-xs">
                  Designed for honest availability, consenting connections, and everyday Kenyan spaces.
                </p>
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={() => scrollToSection('about-highlights')}
                  className="mt-4 min-h-[40px] inline-flex items-center gap-2 text-white hover:text-white/80 font-label text-label-md underline underline-offset-4 cursor-pointer"
                >
                  <ArrowDown className="w-4 h-4" aria-hidden="true" />
                  <span>Explore highlights</span>
                </button>
              </div>
              <div className="md:col-span-7 md:text-right">
                <h2
                  className="font-title font-normal tracking-[-0.03em] text-white text-balance"
                  style={{ fontSize: 'clamp(2.5rem, 5.2vw, 4.4rem)', lineHeight: 1.02 }}
                >
                  Our Purpose
                </h2>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Bold Walnut Manifesto Statement Band */}
      <section className="bg-[#6F4631] text-white border-t border-[#E9DDC9]/20">
        <div className="max-w-[1280px] mx-auto px-4 md:px-page-margin py-14 md:py-24">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-4 flex flex-col gap-4">
              <p className="font-body text-body-md text-[#E9DDC9] max-w-[240px]">
                Community-led meetups at public cafés, parks, and libraries across Kenya.
              </p>
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Mission themes">
                {MANIFESTO_MODES.map((mode, idx) => {
                  const selected = idx === manifestoIdx;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      data-no-glass="true"
                      onClick={() => setManifestoIdx(idx)}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-full font-label text-label-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selected
                          ? 'bg-[#FAF7F2] text-[#39251F]'
                          : 'bg-white/12 text-white hover:bg-white/22'
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="md:col-span-8">
              <motion.p
                key={activeManifesto.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16 }}
                className="font-title font-normal tracking-[-0.025em] text-white text-balance"
                style={{ fontSize: 'clamp(1.9rem, 3.8vw, 3.25rem)', lineHeight: 1.15 }}
              >
                {activeManifesto.lead}
              </motion.p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Interactive Horizontal Showcase Carousel (How People Connect · 01 / 04) */}
      <section id="about-highlights" className="bg-[#FAF7F2] py-14 md:py-20 border-b border-[#E9DDC9]">
        <div className="max-w-[1280px] mx-auto px-4 md:px-page-margin">
          <div className="grid grid-cols-1 md:grid-cols-12 items-end gap-6 pb-8 border-b border-[#E9DDC9]">
            <div className="md:col-span-6">
              <h2
                className="font-title font-normal tracking-[-0.025em] text-balance"
                style={{ fontSize: 'clamp(2rem, 3.6vw, 3.1rem)', lineHeight: 1.08 }}
              >
                <span className="block text-[#5A3E33]">How People</span>
                <span className="block text-[#81543C]">Connect</span>
              </h2>
            </div>

            <div className="md:col-span-6 flex items-end justify-between gap-4">
              <div className="flex items-baseline gap-2 tabular-nums">
                <span
                  data-testid="about-carousel-index"
                  className="font-title font-normal text-[#81543C]"
                  style={{ fontSize: 'clamp(2.5rem, 4.2vw, 3.6rem)', lineHeight: 1 }}
                >
                  0{activeSlide + 1}
                </span>
                <span className="font-mono text-mono-sm text-[#5A3E33]">
                  / 0{HIGHLIGHT_CARDS.length}
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  data-no-glass="true"
                  aria-label="Previous highlight"
                  onClick={() => stepSlide(-1)}
                  className="w-11 h-11 rounded-full border border-[#39251F]/25 bg-white text-[#39251F] hover:border-[#81543C] hover:text-[#81543C] transition-colors inline-flex items-center justify-center cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-no-glass="true"
                  aria-label="Next highlight"
                  onClick={() => stepSlide(1)}
                  className="w-11 h-11 rounded-full border border-[#39251F]/25 bg-white text-[#39251F] hover:border-[#81543C] hover:text-[#81543C] transition-colors inline-flex items-center justify-center cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
            {HIGHLIGHT_CARDS.map((card, idx) => {
              const isActive = idx === activeSlide;
              return (
                <article
                  key={card.id}
                  onMouseEnter={() => setActiveSlide(idx)}
                  className={`flex flex-col justify-between p-6 rounded-sm border transition-colors duration-200 ${
                    isActive
                      ? 'bg-[#81543C] text-white border-[#81543C]'
                      : 'bg-white text-[#39251F] border-[#E9DDC9] hover:border-[#81543C]/60'
                  }`}
                >
                  <div>
                    <button
                      type="button"
                      data-no-glass="true"
                      onClick={() => setActiveSlide(idx)}
                      className="text-left w-full cursor-pointer focus:outline-none"
                    >
                      <span
                        className={`font-label text-label-md block mb-3 ${
                          isActive ? 'text-[#E9DDC9]' : 'text-[#81543C]'
                        }`}
                      >
                        {card.category}
                      </span>
                      <h3 className="font-title text-title-lg font-medium leading-snug text-balance">
                        {card.title}
                      </h3>
                    </button>
                  </div>

                  <div className="mt-8 pt-4 border-t border-current/15 flex flex-col gap-4">
                    <p
                      className={`font-body text-body-sm ${
                        isActive ? 'text-[#E9DDC9]' : 'text-[#5A3E33]'
                      }`}
                    >
                      {card.meta}
                    </p>
                    <Link
                      to={card.to}
                      className={`min-h-[40px] inline-flex items-center gap-2 self-start px-4 py-2 rounded-full font-label text-label-md transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-[#FAF7F2] text-[#39251F] hover:bg-white'
                          : 'border border-[#39251F]/25 text-[#39251F] hover:border-[#81543C] hover:text-[#81543C]'
                      }`}
                    >
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{card.ctaLabel}</span>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Alternating Geometric Wireframe Pillars */}
      <section id="about-pillars" className="bg-[#FAF7F2]">
        <div className="max-w-[1280px] mx-auto px-4 md:px-page-margin">
          {PILLARS.map((pillar, idx) => {
            const isExpanded = expandedPillar === pillar.id;
            return (
              <div
                key={pillar.id}
                className={`group grid grid-cols-1 lg:grid-cols-12 items-center gap-8 md:gap-12 py-14 md:py-20 ${
                  idx > 0 ? 'border-t border-[#E9DDC9]' : ''
                }`}
              >
                <div className="lg:col-span-6 flex items-center justify-center py-4">
                  {pillar.visual === 'tunnel' && <WireframeTunnelSvg />}
                  {pillar.visual === 'globes' && <WireframeTwinGlobesSvg />}
                  {pillar.visual === 'orbital' && <WireframeOrbitalRingsSvg />}
                </div>

                <div className="lg:col-span-6 flex flex-col items-start gap-4">
                  <span className="font-mono text-mono-sm text-[#5A3E33]">
                    0{idx + 1}. Core principle
                  </span>
                  <h2
                    className="font-title font-normal tracking-[-0.02em] text-[#81543C] text-balance"
                    style={{ fontSize: 'clamp(1.75rem, 2.8vw, 2.5rem)', lineHeight: 1.15 }}
                  >
                    {pillar.title}
                  </h2>
                  <p className="font-body text-body-lg text-[#5A3E33] leading-relaxed max-w-xl">
                    {pillar.summary}
                  </p>

                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.p
                        initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="font-body text-body-md text-[#39251F] leading-relaxed max-w-xl overflow-hidden"
                      >
                        {pillar.details}
                      </motion.p>
                    )}
                  </AnimatePresence>

                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      data-no-glass="true"
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedPillar(isExpanded ? null : pillar.id)}
                      className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#39251F]/25 bg-white text-[#39251F] hover:border-[#81543C] hover:text-[#81543C] transition-colors font-label text-label-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ArrowRight
                        className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-90 text-[#81543C]' : ''}`}
                        aria-hidden="true"
                      />
                      <span>{isExpanded ? 'Hide details' : 'Learn more'}</span>
                    </button>
                    <Link
                      to={pillar.to}
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 text-[#81543C] hover:underline font-label text-label-md whitespace-nowrap shrink-0"
                    >
                      <span>{pillar.linkLabel}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Interactive "How It Works" Horizontal Step Timeline */}
      <section className="bg-[#6F4631] text-white py-16 md:py-24">
        <div className="max-w-[1280px] mx-auto px-4 md:px-page-margin">
          <div className="flex items-center justify-between gap-4">
            <h2
              className="font-title font-normal tracking-[-0.025em] text-white"
              style={{ fontSize: 'clamp(2rem, 3.6vw, 3.1rem)', lineHeight: 1.08 }}
            >
              How It Works
            </h2>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                data-no-glass="true"
                aria-label="Previous step"
                onClick={() => stepJourney(-1)}
                className="w-11 h-11 rounded-full border border-[#E9DDC9]/40 text-white hover:bg-[#FAF7F2] hover:text-[#39251F] transition-colors inline-flex items-center justify-center cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-no-glass="true"
                aria-label="Next step"
                onClick={() => stepJourney(1)}
                className="w-11 h-11 rounded-full border border-[#E9DDC9]/40 text-white hover:bg-[#FAF7F2] hover:text-[#39251F] transition-colors inline-flex items-center justify-center cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mt-10 md:mt-14">
            <div className="flex items-baseline gap-8 md:gap-14 overflow-x-auto pb-4">
              {JOURNEY_STEPS.map((item, idx) => {
                const isActive = idx === activeStepIdx;
                return (
                  <button
                    key={item.step}
                    type="button"
                    data-no-glass="true"
                    onClick={() => setActiveStepIdx(idx)}
                    aria-current={isActive ? 'step' : undefined}
                    className={`font-title tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none ${
                      isActive
                        ? 'text-white font-normal'
                        : 'text-white/55 hover:text-white/85 font-normal'
                    }`}
                    style={{
                      fontSize: isActive
                        ? 'clamp(3.6rem, 7vw, 5.75rem)'
                        : 'clamp(1.75rem, 3vw, 2.5rem)',
                      lineHeight: 1,
                    }}
                  >
                    {item.step}
                  </button>
                );
              })}
            </div>

            {/* Interactive horizontal ruler line with clickable markers */}
            <div className="relative mt-4 pt-6 border-t border-white/25">
              <div className="grid grid-cols-4 gap-2 -mt-11 mb-6">
                {JOURNEY_STEPS.map((item, idx) => {
                  const isActive = idx === activeStepIdx;
                  return (
                    <button
                      key={item.step}
                      type="button"
                      data-no-glass="true"
                      aria-label={`Select step ${item.step}: ${item.title}`}
                      onClick={() => setActiveStepIdx(idx)}
                      className="min-h-[44px] flex items-center justify-start cursor-pointer"
                    >
                      <span
                        className={`block rounded-full transition-all ${
                          isActive
                            ? 'w-3.5 h-3.5 bg-white ring-4 ring-white/25'
                            : 'w-2.5 h-2.5 bg-white/50 hover:bg-white/85'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <motion.div
                key={activeStep.step}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16 }}
                className="max-w-xl"
              >
                <h3 className="font-title text-title-lg text-white mb-2">{activeStep.title}</h3>
                <p className="font-body text-body-md text-white/85 leading-relaxed">
                  {activeStep.description}
                </p>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Circular Photo Cluster & Transparent Community Commitment */}
      <section className="bg-[#FAF7F2] py-16 md:py-24 border-b border-[#E9DDC9]">
        <div className="max-w-[1280px] mx-auto px-4 md:px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5 flex flex-col items-center lg:items-start gap-5">
            <div className="relative w-full max-w-[320px] h-[300px]">
              {/* Top-left large circular spot */}
              <button
                type="button"
                data-no-glass="true"
                aria-label={`Spotlight: ${PHOTO_SPOTS[0].caption}`}
                onClick={() => setActivePhotoIdx(0)}
                className={`absolute top-0 left-12 w-36 h-36 rounded-full overflow-hidden border-2 transition-transform cursor-pointer ${
                  activePhotoIdx === 0
                    ? 'border-[#81543C] scale-[1.03]'
                    : 'border-[#E9DDC9] hover:scale-[1.02]'
                }`}
              >
                <SafeImage
                  src={PHOTO_SPOTS[0].src}
                  alt={PHOTO_SPOTS[0].alt}
                  width={160}
                  height={160}
                  className="w-full h-full object-cover sepia-[0.22] contrast-105"
                />
              </button>

              {/* Signature Burgundy accent disc */}
              <div
                aria-hidden="true"
                className="absolute top-32 right-6 w-11 h-11 rounded-full bg-[#773D45]"
              />

              {/* Bottom-left circular spot */}
              <button
                type="button"
                data-no-glass="true"
                aria-label={`Spotlight: ${PHOTO_SPOTS[1].caption}`}
                onClick={() => setActivePhotoIdx(1)}
                className={`absolute bottom-3 left-0 w-32 h-32 rounded-full overflow-hidden border-2 transition-transform cursor-pointer ${
                  activePhotoIdx === 1
                    ? 'border-[#81543C] scale-[1.03]'
                    : 'border-[#E9DDC9] hover:scale-[1.02]'
                }`}
              >
                <SafeImage
                  src={PHOTO_SPOTS[1].src}
                  alt={PHOTO_SPOTS[1].alt}
                  width={140}
                  height={140}
                  className="w-full h-full object-cover sepia-[0.22] contrast-105"
                />
              </button>

              {/* Bottom-right circular spot */}
              <button
                type="button"
                data-no-glass="true"
                aria-label={`Spotlight: ${PHOTO_SPOTS[2].caption}`}
                onClick={() => setActivePhotoIdx(2)}
                className={`absolute bottom-0 right-10 w-36 h-36 rounded-full overflow-hidden border-2 transition-transform cursor-pointer ${
                  activePhotoIdx === 2
                    ? 'border-[#81543C] scale-[1.03]'
                    : 'border-[#E9DDC9] hover:scale-[1.02]'
                }`}
              >
                <SafeImage
                  src={PHOTO_SPOTS[2].src}
                  alt={PHOTO_SPOTS[2].alt}
                  width={160}
                  height={160}
                  className="w-full h-full object-cover sepia-[0.22] contrast-105"
                />
              </button>
            </div>

            <p className="font-body text-body-sm text-[#5A3E33] max-w-xs text-center lg:text-left">
              {activePhoto.caption}
            </p>
            <p className="font-body text-[12px] leading-relaxed text-[#5A3E33]/80 max-w-xs text-center lg:text-left">
              These are AI-generated illustrations, not photographs of the venues or meetups described.
            </p>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-6">
            <h2
              className="font-title font-normal tracking-[-0.025em] text-[#39251F] text-balance"
              style={{ fontSize: 'clamp(2rem, 4vw, 3.4rem)', lineHeight: 1.1 }}
            >
              <span className="text-[#81543C]">We&apos;re here to listen.</span> Feel free to email or reach out anytime.
            </h2>

            <div className="pt-6 border-t border-[#E9DDC9] flex flex-col gap-4">
              <div>
                <h3 className="font-title text-title-md text-[#39251F]">ThirdPlace Kenya</h3>
                <p className="font-body text-body-sm text-[#5A3E33]">
                  Independent Neighborhood Directory
                </p>
              </div>
              <p className="font-body text-body-md text-[#39251F]/90 leading-relaxed">
                ThirdPlace Kenya is a neighborhood directory for coffee, chai, walks, and public meetups across Nairobi, Mombasa, Kisumu, and local Kenyan communities. Clear consent, safety, and privacy rules guide every feature, including reviews, invites, saved places, favorites, waitlists, notifications, and admin moderation where enabled.
              </p>
              <p className="font-body text-body-sm text-[#5A3E33] leading-relaxed">
                Public contact details are shared only in accepted connections, while messages and private contacts remain restricted across all community flows.
              </p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 font-label text-label-md">
                <Link to="/privacy" className="text-[#81543C] hover:underline">
                  Privacy
                </Link>
                <Link to="/terms" className="text-[#81543C] hover:underline">
                  Terms
                </Link>
                <Link to="/safety" className="text-[#81543C] hover:underline">
                  Safety
                </Link>
                <Link to="/contact" className="text-[#81543C] hover:underline">
                  Contact
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Interactive Stacked Rhythm & Cities Typographic Band */}
      <section className="bg-[#6F4631] text-white py-16 md:py-24 border-b border-[#E9DDC9]/20">
        <div className="max-w-[1280px] mx-auto px-4 md:px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 flex flex-col gap-4 lg:sticky lg:top-24">
            <h2 className="font-title text-headline-sm text-white font-medium">
              Spaces built for your rhythm
            </h2>
            <p className="font-body text-body-md text-[#E9DDC9] leading-relaxed max-w-sm">
              {activeRhythm.subtitle}
            </p>
            <div className="pt-2">
              <Link
                to={activeRhythm.to}
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#FAF7F2] text-[#39251F] hover:bg-white transition-colors font-label text-label-md whitespace-nowrap shrink-0"
              >
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
                <span>Explore {activeRhythm.label}</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col">
            {RHYTHM_ITEMS.map((item) => {
              const isActive = item.id === activeRhythmId;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-no-glass="true"
                  onMouseEnter={() => setActiveRhythmId(item.id)}
                  onFocus={() => setActiveRhythmId(item.id)}
                  onClick={() => {
                    setActiveRhythmId(item.id);
                    navigate(item.to);
                  }}
                  className={`text-left py-2 transition-colors cursor-pointer focus:outline-none ${
                    isActive ? 'text-white' : 'text-[#E9DDC9]/65 hover:text-white'
                  }`}
                  style={{ fontSize: 'clamp(1.75rem, 3.6vw, 3rem)', lineHeight: 1.15 }}
                >
                  <span className="font-title font-normal tracking-[-0.025em]">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. Split Brand & Interactive Inquiry Form Band */}
      <section className="bg-gradient-to-br from-[#39251F] via-[#59382B] to-[#81543C] text-white py-16 md:py-24">
        <div className="max-w-[1280px] mx-auto px-4 md:px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 flex flex-col gap-6">
            <h2
              className="font-title font-normal tracking-[-0.03em] text-white text-balance"
              style={{ fontSize: 'clamp(2.4rem, 4.8vw, 4rem)', lineHeight: 1.04 }}
            >
              ThirdPlace Kenya
            </h2>

            <a
              href="mailto:thirdplacecoffeeke@gmail.com"
              className="inline-flex items-center gap-2.5 text-white hover:text-[#E9DDC9] font-title text-title-lg w-fit"
            >
              <Mail className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>thirdplacecoffeeke@gmail.com</span>
            </a>

            <p className="font-body text-body-md text-[#E9DDC9] max-w-sm">
              Nairobi, Mombasa, Kisumu, Nakuru, and Eldoret community directory.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Link
                to="/contact"
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#E9DDC9]/45 text-white hover:bg-[#FAF7F2] hover:text-[#39251F] transition-colors font-label text-label-md whitespace-nowrap shrink-0"
              >
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
                <span>Support details</span>
              </Link>
              <Link
                to="/post"
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FAF7F2] text-[#39251F] hover:bg-white transition-colors font-label text-label-md whitespace-nowrap shrink-0"
              >
                <span>Post your details</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="bg-[#FAF7F2] text-[#39251F] rounded-2xl p-6 sm:p-8 shadow-xl">
              <div className="flex items-start justify-between gap-4 mb-6">
                <div>
                  <p className="font-body text-body-sm text-[#5A3E33]">How can we help?</p>
                  <h3 className="font-title text-headline-sm text-[#39251F]">Let&apos;s Talk</h3>
                </div>
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={handleInquiryReset}
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1 text-[#5A3E33] hover:text-[#81543C] font-label text-label-md cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>

              {submittedDraft ? (
                <div className="space-y-4 py-2">
                  <div className="rounded-xl bg-[#E9DDC9]/55 border border-[#81543C]/25 p-4">
                    <p className="font-title text-title-md text-[#39251F]">
                      Inquiry ready for your email app
                    </p>
                    <p className="mt-1 font-body text-body-sm text-[#5A3E33]">
                      Open your email client below or copy the message to send to thirdplacecoffeeke@gmail.com.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href={submittedDraft.mailtoHref}
                      className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#81543C] text-white hover:bg-[#6A432F] font-label text-label-md whitespace-nowrap"
                    >
                      <Mail className="w-4 h-4" aria-hidden="true" />
                      <span>Open email app</span>
                    </a>
                    <button
                      type="button"
                      data-no-glass="true"
                      onClick={() => void handleCopyInquiry()}
                      className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[#39251F]/25 text-[#39251F] hover:border-[#81543C] font-label text-label-md whitespace-nowrap cursor-pointer"
                    >
                      {copiedNotice ? (
                        <>
                          <Check className="w-4 h-4 text-[#81543C]" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" aria-hidden="true" />
                          <span>Copy message</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleInquirySubmit} noValidate className="space-y-4">
                  <div>
                    <label
                      htmlFor="about-inquiry-name"
                      className="block font-label text-label-md text-[#39251F] mb-1"
                    >
                      Name *
                    </label>
                    <input
                      id="about-inquiry-name"
                      type="text"
                      required
                      aria-invalid={Boolean(fieldErrors.name)}
                      aria-describedby={fieldErrors.name ? 'about-inquiry-name-error' : undefined}
                      value={senderName}
                      onChange={(e) => {
                        setSenderName(e.target.value);
                        clearFieldError('name');
                      }}
                      placeholder="Your name"
                      className="w-full min-h-[42px] border-b border-[#39251F]/25 focus:border-[#81543C] bg-transparent py-2 font-body text-body-md text-[#39251F] focus:outline-none"
                    />
                    {fieldErrors.name && (
                      <p id="about-inquiry-name-error" className="mt-1 font-body text-body-sm text-[#773D45]">
                        {fieldErrors.name}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="about-inquiry-email"
                      className="block font-label text-label-md text-[#39251F] mb-1"
                    >
                      Email *
                    </label>
                    <input
                      id="about-inquiry-email"
                      type="email"
                      required
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={fieldErrors.email ? 'about-inquiry-email-error' : undefined}
                      value={senderEmail}
                      onChange={(e) => {
                        setSenderEmail(e.target.value);
                        clearFieldError('email');
                      }}
                      placeholder="you@example.com"
                      className="w-full min-h-[42px] border-b border-[#39251F]/25 focus:border-[#81543C] bg-transparent py-2 font-body text-body-md text-[#39251F] focus:outline-none"
                    />
                    {fieldErrors.email && (
                      <p id="about-inquiry-email-error" className="mt-1 font-body text-body-sm text-[#773D45]">
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="about-inquiry-topic"
                      className="block font-label text-label-md text-[#39251F] mb-1"
                    >
                      Interested in
                    </label>
                    <select
                      id="about-inquiry-topic"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="w-full min-h-[42px] border-b border-[#39251F]/25 focus:border-[#81543C] bg-transparent py-2 font-body text-body-md text-[#39251F] focus:outline-none"
                    >
                      <option value="General question">General question</option>
                      <option value="Hosting an open table">Hosting an open table</option>
                      <option value="Safety or moderation report">Safety or moderation report</option>
                      <option value="Privacy or data request">Privacy or data request</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="about-inquiry-message"
                      className="block font-label text-label-md text-[#39251F] mb-1"
                    >
                      Message *
                    </label>
                    <textarea
                      id="about-inquiry-message"
                      rows={3}
                      required
                      aria-invalid={Boolean(fieldErrors.message)}
                      aria-describedby={fieldErrors.message ? 'about-inquiry-message-error' : undefined}
                      value={message}
                      onChange={(e) => {
                        setMessage(e.target.value);
                        clearFieldError('message');
                      }}
                      placeholder="How can we help?"
                      className="w-full border-b border-[#39251F]/25 focus:border-[#81543C] bg-transparent py-2 font-body text-body-md text-[#39251F] focus:outline-none resize-y"
                    />
                    {fieldErrors.message && (
                      <p id="about-inquiry-message-error" className="mt-1 font-body text-body-sm text-[#773D45]">
                        {fieldErrors.message}
                      </p>
                    )}
                  </div>

                  {formError && (
                    <p role="alert" className="font-body text-body-sm text-[#773D45]">
                      {formError}
                    </p>
                  )}

                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <p className="font-body text-body-sm text-[#5A3E33] max-w-xs">
                      Please read our{' '}
                      <Link to="/privacy" className="text-[#81543C] underline">
                        Privacy Policy
                      </Link>{' '}
                      regarding how we handle inquiries.
                    </p>
                    <button
                      type="submit"
                      data-no-glass="true"
                      className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-[#81543C] text-white hover:bg-[#6A432F] transition-colors font-label text-label-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      <span>Send inquiry</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};
