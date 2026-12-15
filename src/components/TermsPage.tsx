import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  FileText,
  Mail,
  RefreshCw,
  Scale,
  ShieldCheck,
} from 'lucide-react';

interface TermsChapter {
  id: string;
  index: string;
  title: string;
  cardHeadline: string;
  cardSummary: string;
  bgHex: string;
  textColorClass: string;
  mutedTextClass: string;
  iconBoxClass: string;
  restRotateDeg: number;
  icon: 'compass' | 'shield' | 'file' | 'refresh' | 'scale';
  paragraphs: string[];
  bullets?: string[];
  includeSafetyLink?: boolean;
  includeEmailLink?: boolean;
}

const TERMS_CHAPTERS: TermsChapter[] = [
  {
    id: 'service',
    index: '01',
    title: 'Service',
    cardHeadline: 'One directory, built for public meetups',
    cardSummary:
      'ThirdPlace Kenya is a neighborhood directory and meetup helper connecting consenting neighbors in public spots.',
    bgHex: '#39251F',
    textColorClass: 'text-white',
    mutedTextClass: 'text-white/90',
    iconBoxClass: 'border-[#E9DDC9]/40 text-white',
    restRotateDeg: -5,
    icon: 'compass',
    paragraphs: [
      'ThirdPlace Kenya is a neighborhood directory + meetup helper. It connects consenting neighbors for public, low-pressure meetups; it is not a guarantee of safe introductions, attendance, accuracy, or meetup success.',
    ],
  },
  {
    id: 'responsibilities',
    index: '02',
    title: 'Your responsibilities',
    cardHeadline: 'Real details, consent, and public venues',
    cardSummary:
      'Provide truthful details, meet only in open neighborhood spaces, and never impersonate or harvest contacts.',
    bgHex: '#E9DDC9',
    textColorClass: 'text-[#39251F]',
    mutedTextClass: 'text-[#39251F]/90',
    iconBoxClass: 'border-[#39251F]/30 text-[#39251F]',
    restRotateDeg: -2,
    icon: 'shield',
    paragraphs: [
      'Every neighbor contributes to calm, trustworthy public meetups by sharing accurate details and honoring boundaries.',
    ],
    bullets: [
      "Provide accurate profile + contact + meetup information; don't impersonate others.",
      'Meet in public neighborhood venues; never invite strangers into homes; share contact details only when comfortable; honor consent + boundaries; cancel/revoke + report issues.',
      'Treat neighbors with respect; no harassment, discrimination, threats, exploitation, unsafe behavior, spam, scams, illegal activity, or attempts to extract contact data. No qa-, seed-, test-, fake, or misleading profiles.',
      'You remain responsible for your own safety and control what contact details you share. ThirdPlace Kenya provides a directory and meetup helper and does not carry event or personal insurance.',
    ],
    includeSafetyLink: true,
  },
  {
    id: 'content',
    index: '03',
    title: 'Content you submit',
    cardHeadline: 'Share what you have rights to post',
    cardSummary:
      'You grant permission to display content needed to run the service; moderation may remove unsafe posts.',
    bgHex: '#5E6342',
    textColorClass: 'text-white',
    mutedTextClass: 'text-white/95',
    iconBoxClass: 'border-[#E9DDC9]/40 text-white',
    restRotateDeg: 1,
    icon: 'file',
    paragraphs: [
      "You grant permission to display/share content needed to run the service; don't submit content you don't have rights to; content may be moderated, removed, restricted, or reported.",
      'Public profile + meetup fields are visible as marked; private contacts + messages are restricted.',
    ],
  },
  {
    id: 'availability',
    index: '04',
    title: 'Availability + changes',
    cardHeadline: 'Evolving features without uptime promises',
    cardSummary:
      'Directory tools, notifications, and place search depend on external providers and may pause or change.',
    bgHex: '#81543C',
    textColorClass: 'text-white',
    mutedTextClass: 'text-white/90',
    iconBoxClass: 'border-[#E9DDC9]/40 text-white',
    restRotateDeg: 3.5,
    icon: 'refresh',
    paragraphs: [
      'Features may change; service may pause/limited; notifications + maps + place suggestions may depend on providers; no uptime guarantee.',
      'Accounts or access may be moderated or restricted if community safety rules are violated under applicable Kenya community and digital service laws.',
    ],
  },
  {
    id: 'legal',
    index: '05',
    title: 'Legal',
    cardHeadline: 'Questions, notices, and direct contact',
    cardSummary:
      'Reach ThirdPlace Kenya directly for terms questions, safety escalations, or content notices.',
    bgHex: '#773D45',
    textColorClass: 'text-white',
    mutedTextClass: 'text-white/90',
    iconBoxClass: 'border-[#E9DDC9]/40 text-white',
    restRotateDeg: 5.5,
    icon: 'scale',
    paragraphs: [
      'For any terms question, policy notice, or account issue, contact ThirdPlace Kenya directly using the email address below.',
    ],
    includeEmailLink: true,
  },
];

function renderChapterIcon(icon: TermsChapter['icon']) {
  const className = 'w-4 h-4';
  switch (icon) {
    case 'compass':
      return <Compass className={className} aria-hidden="true" />;
    case 'shield':
      return <ShieldCheck className={className} aria-hidden="true" />;
    case 'file':
      return <FileText className={className} aria-hidden="true" />;
    case 'refresh':
      return <RefreshCw className={className} aria-hidden="true" />;
    case 'scale':
      return <Scale className={className} aria-hidden="true" />;
  }
}

export const TermsPage: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const [activeIdx, setActiveIdx] = useState<number>(0);

  const activeChapter = TERMS_CHAPTERS[activeIdx] ?? TERMS_CHAPTERS[0];

  const stepChapter = (delta: number) => {
    setActiveIdx((prev) => (prev + delta + TERMS_CHAPTERS.length) % TERMS_CHAPTERS.length);
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="relative flex-1 w-full bg-[#EFE7D8] text-[#39251F] -mb-10 overflow-x-clip focus:outline-none"
    >
      {/* Subtle Topographic Contour Background SVG */}
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 w-full h-full opacity-55 select-none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid slice"
        viewBox="0 0 1200 800"
      >
        <g fill="none" stroke="#D2C2AA" strokeWidth="1.15">
          <path d="M-80 140 C 180 60, 320 260, 560 180 C 820 90, 960 220, 1280 120" />
          <path d="M-60 220 C 200 130, 360 320, 620 240 C 860 160, 1020 300, 1290 210" />
          <path d="M-100 310 C 160 230, 390 390, 650 320 C 900 250, 1040 380, 1300 310" />
          <path d="M-90 420 C 140 340, 340 500, 600 430 C 870 360, 1020 490, 1290 420" />
          <path d="M-70 540 C 170 460, 370 610, 640 530 C 890 460, 1050 580, 1280 510" />
          <path d="M-50 650 C 210 580, 410 700, 690 630 C 930 570, 1090 670, 1300 620" />
          <path d="M 140 120 C 260 40, 440 80, 460 190 C 480 300, 290 360, 170 280 C 70 210, 60 170, 140 120 Z" />
          <path d="M 790 480 C 920 410, 1080 460, 1110 570 C 1140 680, 960 730, 820 660 C 710 600, 710 520, 790 480 Z" />
        </g>
      </svg>

      {/* Architectural Frame Corner Registration Ticks */}
      <div className="relative z-10 max-w-[1320px] mx-auto px-4 sm:px-8 pt-6 md:pt-8 pb-16 md:pb-20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="min-h-[40px] inline-flex items-center gap-2 font-mono text-mono-sm uppercase tracking-[0.08em] text-[#5A3E33] hover:text-[#39251F] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back home · Service Terms</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-no-glass="true"
              aria-label="Previous terms clause"
              onClick={() => stepChapter(-1)}
              className="w-10 h-10 rounded-full bg-[#FAF7F2] border border-[#39251F]/20 text-[#39251F] hover:border-[#39251F]/50 transition-colors inline-flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-no-glass="true"
              aria-label="Next terms clause"
              onClick={() => stepChapter(1)}
              className="w-10 h-10 rounded-full bg-[#39251F] text-white hover:bg-[#52372E] transition-colors inline-flex items-center justify-center cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Centered Opening Statement Matching Video Frame 00:00 */}
        <header className="mt-10 md:mt-14 max-w-3xl mx-auto text-center">
          <p className="font-mono text-mono-sm uppercase tracking-[0.08em] text-[#5A3E33]">
            ThirdPlace Kenya · Service Terms
          </p>
          <h1
            className="mt-3 font-title font-medium tracking-[-0.03em] text-[#39251F] text-balance"
            style={{ fontSize: 'clamp(2.1rem, 4.5vw, 3.65rem)', lineHeight: 1.06 }}
          >
            Terms &amp; Conditions built on clear neighbor trust
          </h1>
          <p className="mt-4 font-body text-body-md text-[#5A3E33] max-w-xl mx-auto leading-relaxed">
            Explore the five chapters governing how ThirdPlace Kenya directories, public meetups, submitted content, and legal notices work.
          </p>
        </header>

        {/* Fanned Overlapping Color-Coded Cards Deck (Video Frames 00:01 - 00:04) */}
        <section
          aria-label="Interactive Terms chapters deck"
          className="mt-12 md:mt-16"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 md:flex md:flex-row md:items-center md:justify-center gap-4 md:gap-0 px-0 md:px-4">
            {TERMS_CHAPTERS.map((chapter, idx) => {
              const isSelected = idx === activeIdx;

              return (
                <motion.button
                  key={chapter.id}
                  type="button"
                  data-no-glass="true"
                  aria-pressed={isSelected}
                  onClick={() => setActiveIdx(idx)}
                  initial={
                    prefersReducedMotion
                      ? false
                      : { opacity: 0, y: 40, rotate: chapter.restRotateDeg }
                  }
                  animate={{
                    opacity: 1,
                    y: isSelected ? -14 : 0,
                    rotate: isSelected || prefersReducedMotion ? 0 : chapter.restRotateDeg,
                    scale: isSelected ? 1.03 : 1,
                  }}
                  whileHover={
                    prefersReducedMotion
                      ? undefined
                      : { y: -12, rotate: 0, transition: { duration: 0.18 } }
                  }
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.35,
                    delay: prefersReducedMotion ? 0 : idx * 0.06,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  style={{
                    backgroundColor: chapter.bgHex,
                    zIndex: isSelected ? 30 : 10 + idx,
                  }}
                  className={`relative md:w-[248px] lg:w-[264px] min-h-[290px] sm:min-h-[320px] md:min-h-[350px] ${
                    idx > 0 ? 'md:-ml-9 lg:-ml-10' : ''
                  } rounded-md p-6 flex flex-col justify-between text-left cursor-pointer focus:outline-none ${
                    chapter.textColorClass
                  } ${
                    isSelected
                      ? 'shadow-[0_24px_48px_rgba(57,37,31,0.3)] ring-2 ring-[#39251F] ring-offset-2 ring-offset-[#EFE7D8]'
                      : 'shadow-[0_14px_32px_rgba(57,37,31,0.18)]'
                  }`}
                >
                  {/* Top-left square outlined icon badge */}
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span
                      className={`w-9 h-9 rounded-md border inline-flex items-center justify-center ${chapter.iconBoxClass}`}
                    >
                      {renderChapterIcon(chapter.icon)}
                    </span>
                    <span className="font-mono text-[12px] uppercase tracking-[0.08em] opacity-80 tabular-nums">
                      {chapter.index}
                    </span>
                  </div>

                  {/* Bottom-aligned headline and concise summary */}
                  <div className="mt-12 space-y-2.5">
                    <p className="font-mono text-[12px] uppercase tracking-[0.08em] opacity-80">
                      {chapter.title}
                    </p>
                    <h2 className="font-title text-title-lg font-semibold leading-snug tracking-tight">
                      {chapter.cardHeadline}
                    </h2>
                    <p className={`font-body text-body-sm leading-relaxed ${chapter.mutedTextClass}`}>
                      {chapter.cardSummary}
                    </p>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* Active Clause Deep Reader + Complete Terms Reference */}
        <section
          aria-label="Selected terms chapter details"
          className="mt-12 md:mt-16 max-w-4xl mx-auto"
        >
          <motion.div
            key={activeChapter.id}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
            className="rounded-xl bg-[#FAF7F2]/95 border border-[#39251F]/15 p-6 sm:p-8 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#39251F]/12">
              <div className="flex items-center gap-3">
                <span
                  style={{ backgroundColor: activeChapter.bgHex }}
                  className={`w-8 h-8 rounded-md inline-flex items-center justify-center ${activeChapter.textColorClass}`}
                >
                  {renderChapterIcon(activeChapter.icon)}
                </span>
                <div>
                  <p className="font-mono text-[12px] uppercase tracking-[0.08em] text-[#5A3E33]">
                    Chapter {activeChapter.index} of 05
                  </p>
                  <h2 className="font-title text-headline-sm text-[#39251F]">
                    {activeChapter.title}
                  </h2>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {TERMS_CHAPTERS.map((c, idx) => (
                  <button
                    key={c.id}
                    type="button"
                    data-no-glass="true"
                    onClick={() => setActiveIdx(idx)}
                    className={`min-h-[36px] px-3 py-1 rounded-md font-label text-label-sm transition-colors cursor-pointer ${
                      idx === activeIdx
                        ? 'bg-[#39251F] text-white'
                        : 'bg-[#E9DDC9]/65 text-[#39251F] hover:bg-[#E9DDC9]'
                    }`}
                  >
                    {c.index}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 space-y-3 font-body text-body-md text-[#39251F] leading-relaxed">
              {activeChapter.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}

              {activeChapter.bullets && (
                <ul className="space-y-2 list-disc pl-5 text-[#39251F]">
                  {activeChapter.bullets.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}

              {activeChapter.includeSafetyLink && (
                <p className="pt-1">
                  Review full guidelines on the{' '}
                  <Link
                    to="/safety"
                    className="font-semibold text-[#773D45] underline underline-offset-4 hover:text-[#39251F]"
                  >
                    Safety
                  </Link>{' '}
                  page.
                </p>
              )}

              {activeChapter.includeEmailLink && (
                <p className="pt-1">
                  Contact:{' '}
                  <a
                    href="mailto:thirdplacecoffeeke@gmail.com"
                    className="font-semibold text-[#773D45] underline underline-offset-4 hover:text-[#39251F]"
                  >
                    thirdplacecoffeeke@gmail.com
                  </a>
                  .
                </p>
              )}
            </div>
          </motion.div>
        </section>

        {/* Full Readable Clauses Index + Legal Review Notice */}
        <section
          aria-label="Full terms overview and legal notice"
          className="mt-10 max-w-4xl mx-auto space-y-6"
        >
          <div className="rounded-xl bg-[#FAF7F2]/90 border border-[#39251F]/15 p-6 sm:p-8 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {TERMS_CHAPTERS.map((chapter, idx) => (
                <div
                  key={chapter.id}
                  className="border-t border-[#39251F]/12 pt-4 space-y-2"
                >
                  <button
                    type="button"
                    data-no-glass="true"
                    onClick={() => setActiveIdx(idx)}
                    className="text-left font-title text-title-md text-[#39251F] hover:text-[#773D45] transition-colors cursor-pointer"
                  >
                    {chapter.index}. {chapter.title}
                  </button>
                  {chapter.paragraphs.map((p) => (
                    <p key={p} className="font-body text-body-sm text-[#5A3E33] leading-relaxed">
                      {p}
                    </p>
                  ))}
                  {chapter.bullets && (
                    <ul className="list-disc pl-4 space-y-1 font-body text-body-sm text-[#5A3E33]">
                      {chapter.bullets.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-5 border-t border-[#39251F]/12 flex flex-wrap items-center justify-between gap-4 font-body text-body-sm text-[#5A3E33]">
              <div className="flex flex-wrap items-center gap-3">
                <span>Organization: ThirdPlace Kenya. Jurisdiction intended: Kenya.</span>
                <a
                  href="mailto:thirdplacecoffeeke@gmail.com"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#39251F] underline underline-offset-4 hover:text-[#773D45]"
                >
                  <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>thirdplacecoffeeke@gmail.com</span>
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-4 font-label text-label-md">
                <Link to="/privacy" className="text-[#39251F] hover:text-[#773D45] underline underline-offset-4">
                  Privacy
                </Link>
                <Link to="/safety" className="text-[#39251F] hover:text-[#773D45] underline underline-offset-4">
                  Safety
                </Link>
                <Link to="/about" className="text-[#39251F] hover:text-[#773D45] underline underline-offset-4">
                  About
                </Link>
                <Link to="/contact" className="text-[#39251F] hover:text-[#773D45] underline underline-offset-4">
                  Contact
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
};
