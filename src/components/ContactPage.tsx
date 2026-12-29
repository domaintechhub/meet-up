import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Copy, Mail } from 'lucide-react';
import { useT } from '../contexts/AppPreferencesContext';
import { IMAGES } from '../assets/images';
import { SafeImage } from './SafeImage';
import { isValidEmail } from '../lib/validation';
import { aiIllustrationAlt } from '../lib/placeInfo';
import { trackKeyEvent } from '../lib/analyticsConsent';
import {
  AsteriskMedallionSvg,
  DiamondClusterBadgeSvg,
  ProcessStepSceneSvg,
  SparkleMedallionSvg,
  SquiggleArrowSvg,
  WindingPathArrowSvg,
} from './contact/ContactGraphics';

interface SupportTopic {
  num: string;
  title: string;
  summary: string;
  actionLabel: string;
  actionTo: string;
}

interface ProcessStep {
  step: string;
  progress: number;
  title: string;
  description: string;
  checklist: string[];
}

const MARQUEE_ITEMS = [
  'SAFETY REPORTS',
  'PRIVACY REQUESTS',
  'PROFILE CORRECTIONS',
  'ACCOUNT HELP',
  'DATA ACCESS',
  'COMMUNITY CARE',
];

const SUPPORT_TOPICS: SupportTopic[] = [
  {
    num: '01',
    title: 'ACCOUNT & PROFILE CORRECTIONS',
    summary:
      'Need to fix details on your neighbor card or update an account email? Email thirdplacecoffeeke@gmail.com with your account email, name, the relevant page, and what needs updating.',
    actionLabel: 'Go to your details',
    actionTo: '/post',
  },
  {
    num: '02',
    title: 'SAFETY & HARASSMENT REPORTS',
    summary:
      'Report abuse, harassment, scams, fake profiles, contact harvesting, or privacy concerns. Use the in-app block and safety report controls directly on cards where available.',
    actionLabel: 'Read Safety Policy',
    actionTo: '/safety',
  },
  {
    num: '03',
    title: 'DATA ACCESS & DELETION REQUESTS',
    summary:
      'For data-protection questions, data access, retention inquiries, or account deletion requests, include your verified account email so we can verify ownership safely.',
    actionLabel: 'Read Privacy Policy',
    actionTo: '/privacy',
  },
  {
    num: '04',
    title: 'WHAT TO INCLUDE IN YOUR EMAIL',
    summary:
      'Share your account email, name, the relevant page URL or section, and a clear note describing what happened so the issue can be reviewed quickly.',
    actionLabel: 'Jump to message form',
    actionTo: '#contact-form-section',
  },
  {
    num: '05',
    title: 'WHAT NEVER TO SHARE',
    summary:
      'Do not send passwords, API keys, one-time codes (OTPs), payment details, or private messages unless explicitly requested through a safe verified channel.',
    actionLabel: 'Review security practices',
    actionTo: '/safety',
  },
  {
    num: '06',
    title: 'EMERGENCY & IMMINENT DANGER',
    summary:
      'For imminent physical danger, contact local emergency services right away. Use thirdplacecoffeeke@gmail.com for support, safety, and privacy notices.',
    actionLabel: 'View Terms & disclosures',
    actionTo: '/terms',
  },
];

const PROCESS_STEPS: ProcessStep[] = [
  {
    step: 'STEP 01',
    progress: 33,
    title: 'Prepare your support details',
    description:
      'Gather your account email, display name, the page involved, and a clear description of the issue or profile correction.',
    checklist: [
      'Include the verified email tied to your account',
      'Mention the relevant neighbor card, open table, or page',
      'Describe what happened or what needs updating',
      'Keep passwords, OTPs, API keys, and payments out of emails',
    ],
  },
  {
    step: 'STEP 02',
    progress: 66,
    title: 'Use in-app controls or email directly',
    description:
      'Block or report unsafe profiles directly inside the app where available, or email thirdplacecoffeeke@gmail.com for review.',
    checklist: [
      'In-app block restricts access immediately across implemented flows',
      'Safety reports log details for moderator review',
      'Use the inquiry form below to compose a clean mailto draft',
      'Call local emergency services immediately for imminent danger',
    ],
  },
  {
    step: 'STEP 03',
    progress: 100,
    title: 'Review, privacy & transparent limits',
    description:
      'All support, moderation, and data-deletion requests go directly to thirdplacecoffeeke@gmail.com and require verified email confirmation before action.',
    checklist: [
      'Review current Terms, Privacy, and Safety disclosures',
      'Data deletion and access requests require verified email match',
      'No retaliation is permitted for good-faith reports',
      'Only share private details inside verified, official channels',
    ],
  },
];

const DOCK_SECTIONS = [
  { id: 'contact-overview', label: 'Overview' },
  { id: 'contact-topics', label: 'Topics' },
  { id: 'contact-steps', label: 'Process' },
  { id: 'contact-form-section', label: 'Message' },
] as const;

export const ContactPage: React.FC = () => {
  const t = useT();
  const prefersReducedMotion = useReducedMotion();

  const [activeDockId, setActiveDockId] = useState<string>('contact-overview');
  const [openTopicNum, setOpenTopicNum] = useState<string>('01');
  const [statementHovered, setStatementHovered] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);

  // Form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Profile or account help');
  const [details, setDetails] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedOk, setSubmittedOk] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<'name' | 'email' | 'details', string>>
  >({});

  const clearFieldError = (field: 'name' | 'email' | 'details') => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      const remaining = Object.values(next).filter((m): m is string => Boolean(m));
      setFormError(remaining.length > 0 ? remaining.join(' ') : null);
      return next;
    });
  };
  const [preparedMailto, setPreparedMailto] = useState<{
    href: string;
    gmailHref: string;
    plainText: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const activeStep = PROCESS_STEPS[stepIdx] ?? PROCESS_STEPS[0];

  const scrollToId = (id: string) => {
    setActiveDockId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  const cycleStep = (delta: number) => {
    setStepIdx((prev) => (prev + delta + PROCESS_STEPS.length) % PROCESS_STEPS.length);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanDetails = details.trim();

    const nextErrors: Partial<Record<'name' | 'email' | 'details', string>> = {};
    if (cleanName.length < 2) {
      nextErrors.name = 'Please enter your name (at least 2 characters).';
    }
    if (!isValidEmail(cleanEmail)) {
      nextErrors.email = 'Please enter your valid account email address.';
    }
    if (cleanDetails.length < 10) {
      nextErrors.details =
        'Please describe the relevant page and what happened (at least 10 characters).';
    }

    const errorList = Object.values(nextErrors).filter((m): m is string => Boolean(m));
    if (errorList.length > 0) {
      setFieldErrors(nextErrors);
      setFormError(errorList.join(' '));
      return;
    }

    setFieldErrors({});
    setFormError(null);
    setSubmittedOk(false);

    const subject = `[ThirdPlace Kenya Support] ${topic} from ${cleanName}`;
    const body = `Account Email: ${cleanEmail}\nName: ${cleanName}\nTopic: ${topic}\n\nDetails:\n${cleanDetails}`;
    const href = `mailto:thirdplacecoffeeke@gmail.com?subject=${encodeURIComponent(
      subject,
    )}&body=${encodeURIComponent(body)}`;
    const gmailHref = `https://mail.google.com/mail/?view=cm&fs=1&to=thirdplacecoffeeke@gmail.com&su=${encodeURIComponent(
      subject,
    )}&body=${encodeURIComponent(body)}`;
    const fallbackDraft = {
      href,
      gmailHref,
      plainText: `${subject}\n\n${body}`,
    };

    setFormError(null);
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          topic,
          details: cleanDetails,
          website: honeypot,
        }),
      });
      if (response.ok) {
        trackKeyEvent('generate_lead', {
          form_name: 'contact',
          topic,
        });
        setSubmittedOk(true);
        setPreparedMailto(null);
        setFullName('');
        setEmail('');
        setDetails('');
        setHoneypot('');
        return;
      }
      // Direct form delivery may be unavailable (for example, no email provider key yet,
      // rate limiting, or a transient outage). Do not surface raw server errors; prepare a
      // clean draft so the member can still reach the inbox from their own email app.
      setPreparedMailto(fallbackDraft);
    } catch {
      setPreparedMailto(fallbackDraft);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!preparedMailto) return;
    try {
      await navigator.clipboard.writeText(preparedMailto.plainText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full bg-[#F3F1E8] text-[#2B2E1E] focus:outline-none"
    >
      {/* 1. Opening Typographic Hero + Marquee + Architectural Workbench Card */}
      <section id="contact-overview" className="max-w-[1280px] mx-auto px-4 md:px-page-margin pt-10 md:pt-14 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8">
            <h1
              className="font-title font-medium tracking-[-0.035em] text-[#2B2E1E] text-balance"
              style={{ fontSize: 'clamp(2.5rem, 5.4vw, 4.5rem)', lineHeight: 1.03 }}
            >
              {t('contact.titleLine1')}
              <span className="flex flex-wrap items-center gap-3 mt-1">
                <SquiggleArrowSvg className="w-12 sm:w-16 h-8 sm:h-10 text-[#5E6342] shrink-0" />
                <span>{t('contact.titleLine2')}</span>
                <AsteriskMedallionSvg className="w-10 h-10 sm:w-12 sm:h-12 shrink-0" />
              </span>
            </h1>
          </div>

          <div className="lg:col-span-4 flex flex-col justify-between gap-5 pt-2">
            <p className="font-body text-body-md text-[#4C503B] leading-relaxed">
              {t('contact.subtitle')}
            </p>
            <button
              type="button"
              data-no-glass="true"
              onClick={() => scrollToId('contact-topics')}
              className="min-h-[40px] inline-flex items-center gap-2 text-[#3C4128] hover:text-[#5E6342] font-label text-label-md w-fit cursor-pointer"
            >
              <ArrowDown className="w-4 h-4" aria-hidden="true" />
              <span>{t('contact.exploreTopics')}</span>
            </button>
          </div>
        </div>

        {/* Continuous Horizontal Ticker */}
        <div className="mt-10 border-y border-[#3C4128]/15 py-2.5 overflow-hidden marquee-group">
          <div className="flex w-max animate-marquee-left">
            {[0, 1].map((dup) => (
              <div key={dup} className="flex items-center gap-6 pr-6" aria-hidden={dup === 1}>
                {MARQUEE_ITEMS.map((item) => (
                  <span
                    key={`${dup}-${item}`}
                    className="inline-flex items-center gap-6 font-mono text-[12px] tracking-[0.14em] text-[#4C503B] whitespace-nowrap"
                  >
                    <span>{item}</span>
                    <ArrowRight className="w-3 h-3 text-[#777B55]" aria-hidden="true" />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

      </section>

      {/* 2. Editorial Intro + Floating Speech Prompt + Kinetic Statement */}
      <section className="max-w-[1280px] mx-auto px-4 md:px-page-margin py-14 md:py-20 border-t border-[#3C4128]/14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-2">
            <span className="font-mono text-mono-sm text-[#5E6342]">( Support )</span>
          </div>

          <div className="lg:col-span-4">
            <h2 className="font-title text-headline-md text-[#2B2E1E] font-medium tracking-tight leading-snug">
              Clear answers &amp; direct community care
            </h2>
          </div>

          <div className="lg:col-span-6 flex flex-col gap-6">
            <p className="font-body text-body-md text-[#4C503B] leading-relaxed">
              Send your account email, name, relevant page, and what happened. For safety reports, use in-app block and report controls alongside direct email at{' '}
              <a
                href="mailto:thirdplacecoffeeke@gmail.com"
                className="text-[#3C4128] underline underline-offset-2 font-medium"
              >
                thirdplacecoffeeke@gmail.com
              </a>
              .
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#3C4128]/18 px-4 py-3 font-body text-body-sm text-[#2B2E1E] max-w-[260px]">
                Do not send passwords, API keys, OTPs, payment details, or private messages.
              </div>
              <button
                type="button"
                data-no-glass="true"
                onClick={() => scrollToId('contact-form-section')}
                className="min-h-[48px] px-7 py-3 rounded-full bg-[#3C4128] text-white hover:bg-[#5E6342] transition-colors font-label text-label-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                Send a message
              </button>
            </div>
          </div>
        </div>

        {/* Kinetic Large Statement Strip */}
        <div
          onMouseEnter={() => setStatementHovered(true)}
          onMouseLeave={() => setStatementHovered(false)}
          className="mt-16 md:mt-24 py-8 border-y border-[#3C4128]/14 overflow-hidden"
        >
          <div
            className="flex flex-wrap items-center justify-center gap-4 sm:gap-7 font-title font-medium tracking-[-0.04em] select-none"
            style={{ fontSize: 'clamp(2.5rem, 6.2vw, 5.2rem)', lineHeight: 1 }}
          >
            <span className="text-[#2B2E1E]">We</span>
            <SquiggleArrowSvg
              className={`w-14 sm:w-20 h-9 sm:h-12 transition-transform duration-300 ${
                statementHovered && !prefersReducedMotion ? 'translate-x-2 text-[#3C4128]' : 'text-[#777B55]'
              }`}
            />
            <span
              className={`transition-colors duration-300 ${
                statementHovered ? 'text-[#2B2E1E]' : 'text-[#5E6342]'
              }`}
            >
              are
            </span>
            <SparkleMedallionSvg className="w-11 h-11 sm:w-14 sm:h-14" />
            <span className="text-[#2B2E1E]">listening.</span>
          </div>
        </div>
      </section>

      {/* 3. Expandable Numbered Accordion Rows (01..06 with Badge Pop-In) */}
      <section id="contact-topics" className="max-w-[1280px] mx-auto px-4 md:px-page-margin py-12 md:py-16">
        <div className="mb-8 flex items-end justify-between gap-4">
          <h2 className="font-title text-headline-md text-[#2B2E1E] font-medium">
            Support topics &amp; guidelines
          </h2>
          <span className="font-mono text-mono-sm text-[#5E6342]">06 topics</span>
        </div>

        <div className="border-t border-[#3C4128]/15">
          {SUPPORT_TOPICS.map((item) => {
            const isOpen = openTopicNum === item.num;
            return (
              <div key={item.num} className="border-b border-[#3C4128]/15">
                <button
                  type="button"
                  data-no-glass="true"
                  aria-expanded={isOpen}
                  onClick={() => setOpenTopicNum(isOpen ? '' : item.num)}
                  className="w-full py-5 md:py-6 grid grid-cols-12 items-center gap-4 text-left cursor-pointer hover:bg-[#3C4128]/[0.04] transition-colors px-1"
                >
                  <span
                    className={`col-span-2 sm:col-span-2 font-mono text-mono-sm tabular-nums ${
                      isOpen ? 'text-[#3C4128] font-semibold' : 'text-[#5E6342]'
                    }`}
                  >
                    {isOpen ? `(${item.num})` : item.num}
                  </span>

                  <span className="col-span-2 sm:col-span-3 font-mono text-body-md text-[#3C4128]">
                    {isOpen ? '( - )' : '( + )'}
                  </span>

                  <span className="col-span-8 sm:col-span-7 font-title text-title-md sm:text-title-lg font-medium tracking-tight text-[#2B2E1E]">
                    {item.title}
                  </span>
                </button>

                {isOpen && (
                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16 }}
                    className="pb-7 pt-1 px-1 grid grid-cols-12 items-center gap-4"
                  >
                    <div className="col-span-12 sm:col-span-5 flex items-center sm:justify-center py-2">
                      <DiamondClusterBadgeSvg className="w-16 h-16 sm:w-20 sm:h-20" />
                    </div>
                    <div className="col-span-12 sm:col-span-7 space-y-4">
                      <p className="font-body text-body-md text-[#4C503B] leading-relaxed">
                        {item.summary}
                      </p>
                      {item.actionTo.startsWith('#') ? (
                        <button
                          type="button"
                          data-no-glass="true"
                          onClick={() => scrollToId(item.actionTo.slice(1))}
                          className="min-h-[40px] inline-flex items-center gap-2 text-[#3C4128] hover:underline font-label text-label-md cursor-pointer"
                        >
                          <span>{item.actionLabel}</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      ) : (
                        <Link
                          to={item.actionTo}
                          className="min-h-[40px] inline-flex items-center gap-2 text-[#3C4128] hover:underline font-label text-label-md"
                        >
                          <span>{item.actionLabel}</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                  </motion.div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Interactive Step-by-Step Support Process with Progress Bar */}
      <section id="contact-steps" className="max-w-[1280px] mx-auto px-4 md:px-page-margin py-14 md:py-20 border-t border-[#3C4128]/14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start mb-10">
          <div className="lg:col-span-3">
            <span className="font-mono text-mono-sm text-[#5E6342]">( How It Works )</span>
          </div>
          <div className="lg:col-span-4">
            <h2 className="font-title text-headline-lg text-[#2B2E1E] font-medium tracking-tight leading-tight">
              Clear steps for every request
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="font-body text-body-md text-[#4C503B] leading-relaxed">
              Follow these three steps when asking for help, reporting unsafe behavior, or requesting data access or deletion.
            </p>
          </div>
        </div>

        {/* Step Controls + Live Progress Meter */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pb-6">
          <div className="lg:col-span-5 flex items-center gap-3">
            <h3 className="font-title text-headline-md text-[#2B2E1E] font-medium">
              {activeStep.title}
            </h3>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {PROCESS_STEPS.map((step, idx) => {
                  const selected = idx === stepIdx;
                  return (
                    <button
                      key={step.step}
                      type="button"
                      data-no-glass="true"
                      onClick={() => setStepIdx(idx)}
                      className={`min-h-[44px] px-3.5 py-1.5 rounded-full font-mono text-[12px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        selected
                          ? 'bg-[#3C4128] text-white'
                          : 'bg-[#DDE1CF] text-[#2B2E1E] hover:bg-[#C9D0B5]'
                      }`}
                    >
                      {step.step}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <span
                  data-testid="contact-step-progress"
                  className="font-mono text-mono-sm text-[#2B2E1E] tabular-nums"
                >
                  PROGRESS {activeStep.progress}%
                </span>
                <button
                  type="button"
                  data-no-glass="true"
                  aria-label="Previous support step"
                  onClick={() => cycleStep(-1)}
                  className="w-9 h-9 rounded-full border border-[#3C4128]/25 inline-flex items-center justify-center text-[#2B2E1E] hover:bg-[#3C4128] hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-no-glass="true"
                  aria-label="Next support step"
                  onClick={() => cycleStep(1)}
                  className="w-9 h-9 rounded-full border border-[#3C4128]/25 inline-flex items-center justify-center text-[#2B2E1E] hover:bg-[#3C4128] hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="w-full h-2 rounded-full bg-[#DDE1CF] overflow-hidden">
              <div
                className="h-full bg-[#5E6342] transition-all duration-300"
                style={{ width: `${activeStep.progress}%` }}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 bg-[#FAF7F2] rounded-2xl border border-[#3C4128]/14 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <p className="font-body text-body-md text-[#2B2E1E] leading-relaxed">
              {activeStep.description}
            </p>
            <div>
              <p className="font-label text-label-md text-[#3C4128] mb-3">Checklist:</p>
              <ul className="space-y-2 font-body text-body-sm text-[#4C503B] list-disc pl-5">
                {activeStep.checklist.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl overflow-hidden bg-[#313624]">
            <ProcessStepSceneSvg stepIndex={stepIdx} />
          </div>
        </div>
      </section>

      {/* 5. Alternating Tinted Channel & Policy Showcase Bands */}
      <section className="space-y-6 pb-14">
        <div className="bg-[#E9DDC9] border-y border-[#39251F]/12">
          <div className="max-w-[1280px] mx-auto px-4 md:px-page-margin py-12 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 flex flex-col gap-3">
              <span className="font-mono text-mono-sm text-[#5E6342]">Safety + emergencies</span>
              <h2 className="font-title text-headline-md text-[#39251F] font-medium">
                Safety &amp; Moderation Tools
              </h2>
              <p className="font-body text-body-md text-[#5A3E33] leading-relaxed">
                For imminent danger, contact local emergency services. Abuse, harassment, scams, fake profiles, and privacy concerns can be reported in-app or by email.
              </p>
              <Link
                to="/safety"
                className="mt-2 min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#3C4128] text-white hover:bg-[#5E6342] transition-colors font-label text-label-md w-fit"
              >
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
                <span>Open Safety Policy</span>
              </Link>
            </div>
            <div className="lg:col-span-7 rounded-2xl overflow-hidden border border-[#39251F]/12 bg-[#FAF7F2] p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#F3F1E8] border border-[#3C4128]/14">
                <p className="font-label text-label-md text-[#2B2E1E]">In-app blocking</p>
                <p className="mt-1 font-body text-body-sm text-[#4C503B]">
                  Block profiles directly from neighbor detail screens where available.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#F3F1E8] border border-[#3C4128]/14">
                <p className="font-label text-label-md text-[#2B2E1E]">Verified channels only</p>
                <p className="mt-1 font-body text-body-sm text-[#4C503B]">
                  Never share passwords, OTPs, API keys, or private payment info.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-[#DDE1CF] border-y border-[#3C4128]/14">
          <div className="max-w-[1280px] mx-auto px-4 md:px-page-margin py-12 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 flex flex-col gap-3">
              <span className="font-mono text-mono-sm text-[#3C4128]">Legal + privacy</span>
              <h2 className="font-title text-headline-md text-[#2B2E1E] font-medium">
                Privacy &amp; Data Rights
              </h2>
              <p className="font-body text-body-md text-[#3C4128] leading-relaxed">
                Read our Privacy Policy and Terms for data-protection rights, retention details, and deletion requests.
              </p>
              <div className="mt-2 flex flex-wrap gap-3">
                <Link
                  to="/privacy"
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#3C4128] text-white hover:bg-[#5E6342] transition-colors font-label text-label-md"
                >
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  <span>Privacy Policy</span>
                </Link>
                <Link
                  to="/terms"
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#3C4128]/35 text-[#2B2E1E] hover:bg-[#FAF7F2]/75 transition-colors font-label text-label-md"
                >
                  <span>Terms</span>
                </Link>
              </div>
            </div>
            <div className="lg:col-span-7 rounded-2xl overflow-hidden border border-[#3C4128]/14 bg-[#FAF7F2] p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#F3F1E8] border border-[#3C4128]/14">
                <p className="font-label text-label-md text-[#2B2E1E]">Data deletion requests</p>
                <p className="mt-1 font-body text-body-sm text-[#4C503B]">
                  Include your verified account email when requesting account or profile removal.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#F3F1E8] border border-[#3C4128]/14">
                <p className="font-label text-label-md text-[#2B2E1E]">Direct privacy &amp; safety contact</p>
                <p className="mt-1 font-body text-body-sm text-[#4C503B]">
                  Send privacy, moderation, and abuse reports directly to thirdplacecoffeeke@gmail.com.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Three Square Tinted Support Channel Cards */}
      <section className="max-w-[1280px] mx-auto px-4 md:px-page-margin py-12 md:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end mb-10">
          <div className="lg:col-span-3">
            <span className="font-mono text-mono-sm text-[#5E6342]">( Channels )</span>
          </div>
          <div className="lg:col-span-4">
            <h2 className="font-title text-headline-lg text-[#2B2E1E] font-medium">Support Channels</h2>
          </div>
          <div className="lg:col-span-5">
            <p className="font-body text-body-md text-[#4C503B]">
              Every support path keeps your account credentials private and routes directly to real community care.
            </p>
            <p className="mt-2 font-body text-body-sm text-[#4C503B]/85">
              Channel artwork below is AI-generated illustration, not photographs of the places described.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="flex flex-col gap-4">
            <div className="aspect-square rounded-2xl bg-[#E9DDC9] overflow-hidden border border-[#39251F]/10">
              <SafeImage
                src={IMAGES.kenyaBaoCoffeeTable}
                alt={aiIllustrationAlt('Kenyan coffee table setting')}
                width={420}
                height={420}
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <h3 className="font-title text-title-lg text-[#2B2E1E]">Direct Email</h3>
              <p className="mt-1 font-body text-body-sm text-[#4C503B] leading-relaxed">
                Send account updates, profile corrections, or general help questions to thirdplacecoffeeke@gmail.com.
              </p>
            </div>
            <a
              href="mailto:thirdplacecoffeeke@gmail.com"
              className="mt-auto min-h-[40px] px-4 py-2 rounded-full bg-[#5E6342] text-white hover:bg-[#3C4128] font-label text-label-md inline-flex items-center justify-center w-fit"
            >
              Email Support
            </a>
          </div>

          <div className="flex flex-col gap-4">
            <div className="aspect-square rounded-2xl bg-[#D5DBC4] overflow-hidden border border-[#3C4128]/15">
              <SafeImage
                src={IMAGES.kenyaKaruraWalk}
                alt={aiIllustrationAlt('forest walking trail')}
                width={420}
                height={420}
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <h3 className="font-title text-title-lg text-[#2B2E1E]">Safety Reporting</h3>
              <p className="mt-1 font-body text-body-sm text-[#4C503B] leading-relaxed">
                Block or report harassment, scams, fake profiles, or privacy issues in-app, or reach emergency services for danger.
              </p>
            </div>
            <Link
              to="/safety"
              className="mt-auto min-h-[40px] px-4 py-2 rounded-full bg-[#3C4128] text-white hover:bg-[#5E6342] font-label text-label-md inline-flex items-center justify-center w-fit"
            >
              Safety Policy
            </Link>
          </div>

          <div className="flex flex-col gap-4">
            <div className="aspect-square rounded-2xl bg-[#E3D1CE] overflow-hidden border border-[#773D45]/15">
              <SafeImage
                src={IMAGES.kenyaMuseumCourtyard}
                alt={aiIllustrationAlt('open-air courtyard architecture')}
                width={420}
                height={420}
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <h3 className="font-title text-title-lg text-[#2B2E1E]">Privacy &amp; Legal</h3>
              <p className="mt-1 font-body text-body-sm text-[#4C503B] leading-relaxed">
                Review data-protection disclosures, retention rules, and service terms for ThirdPlace Kenya.
              </p>
            </div>
            <Link
              to="/privacy"
              className="mt-auto min-h-[40px] px-4 py-2 rounded-full bg-[#773D45] text-white hover:bg-[#5E2E35] font-label text-label-md inline-flex items-center justify-center w-fit"
            >
              Privacy Policy
            </Link>
          </div>
        </div>
      </section>

      {/* 7. Dark Botanical Olive Rounded CTA & Interactive Support Form Band */}
      <section id="contact-form-section" className="max-w-[1280px] mx-auto px-4 md:px-page-margin pt-4 pb-10">
        <div className="rounded-3xl bg-[#313624] text-white p-7 sm:p-12 md:p-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7">
              <h2
                className="font-title font-medium tracking-[-0.035em] text-white text-balance"
                style={{ fontSize: 'clamp(2.4rem, 5.2vw, 4.4rem)', lineHeight: 1.03 }}
              >
                Send Your
                <br />
                Support Note
              </h2>
            </div>

            <div className="lg:col-span-5 flex flex-col items-start lg:items-end gap-4">
              <div className="flex items-center gap-3">
                <AsteriskMedallionSvg className="w-12 h-12" />
                <SparkleMedallionSvg className="w-12 h-12" />
              </div>
              <WindingPathArrowSvg />
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 flex flex-col justify-between gap-8">
              <p className="font-body text-body-md text-[#E9DDC9]/90 leading-relaxed max-w-sm">
                Include your account email, name, relevant page, and what happened. Do not send passwords, API keys, OTPs, payment details, or private messages.
              </p>

              <div className="space-y-2">
                <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#C8CCB0]">
                  Contact us
                </p>
                <a
                  href="mailto:thirdplacecoffeeke@gmail.com"
                  className="inline-flex items-center gap-2 font-title text-title-md text-[#E9DDC9] hover:text-white hover:underline"
                >
                  <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>thirdplacecoffeeke@gmail.com</span>
                </a>
                <p className="font-body text-body-sm text-[#C8CCB0]">
                  Primary inbox for community support, safety reports, and data inquiries.
                </p>
                <p className="font-body text-body-sm text-[#E9DDC9]/90 pt-3 border-t border-[#E9DDC9]/15">
                  <strong className="text-white">Immediate danger in Kenya:</strong> call{' '}
                  <strong className="text-white">999</strong>,{' '}
                  <strong className="text-white">112</strong>, or{' '}
                  <strong className="text-white">911</strong>. Share your venue name, street, and what happened.
                </p>
              </div>
            </div>

            <div className="lg:col-span-7">
              {submittedOk ? (
                <div className="rounded-2xl border border-[#C6DAB6]/40 bg-[#3E442E]/70 p-6 space-y-3" role="status">
                  <p className="font-title text-title-lg text-white">Message sent</p>
                  <p className="font-body text-body-sm text-[#E9DDC9]/90">
                    Thank you for reaching out. We use your message only to reply. See our{' '}
                    <Link to="/privacy" className="underline text-white">
                      Privacy Policy
                    </Link>
                    .
                  </p>
                  <button
                    type="button"
                    data-no-glass="true"
                    onClick={() => setSubmittedOk(false)}
                    className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-full border border-[#E9DDC9]/35 text-[#E9DDC9] hover:bg-[#E9DDC9]/10 font-label text-label-md cursor-pointer"
                  >
                    Send another message
                  </button>
                </div>
              ) : preparedMailto ? (
                <div className="rounded-2xl border border-[#E9DDC9]/20 bg-[#3E442E]/70 p-6 space-y-4">
                  <p className="font-title text-title-lg text-white">
                    Your support email is ready
                  </p>
                  <p className="font-body text-body-sm text-[#E9DDC9]/90">
                    Nothing has been sent yet. Choose your email app or Gmail in the browser to send this prepared message to{' '}
                    <span className="whitespace-nowrap">thirdplacecoffeeke@gmail.com</span>, or copy the text and send it from any inbox.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href={preparedMailto.href}
                      className="min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#E9DDC9] text-[#2B2E1E] hover:bg-white font-label text-label-md whitespace-nowrap"
                    >
                      <Mail className="w-4 h-4" aria-hidden="true" />
                      <span>Open email app</span>
                    </a>
                    <a
                      href={preparedMailto.gmailHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#E9DDC9]/45 text-[#E9DDC9] hover:bg-[#E9DDC9]/10 font-label text-label-md whitespace-nowrap"
                    >
                      <span>Open in Gmail</span>
                    </a>
                    <button
                      type="button"
                      data-no-glass="true"
                      onClick={() => void handleCopy()}
                      className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#E9DDC9]/35 text-[#E9DDC9] hover:bg-[#E9DDC9]/10 font-label text-label-md whitespace-nowrap cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-4 h-4" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" aria-hidden="true" />
                          <span>Copy message</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      data-no-glass="true"
                      onClick={() => setPreparedMailto(null)}
                      className="min-h-[44px] px-3 py-2 text-[#C8CCB0] hover:text-white font-label text-label-md cursor-pointer"
                    >
                      Edit note
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-6">
                  <div className="hidden" aria-hidden="true">
                    <label htmlFor="contact-website">Leave blank</label>
                    <input
                      id="contact-website"
                      name="website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={honeypot}
                      onChange={(e) => setHoneypot(e.target.value)}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="block font-mono text-[12px] uppercase tracking-[0.12em] text-[#C8CCB0] mb-1"
                    >
                      First &amp; Last Name *
                    </label>
                    <input
                      id="contact-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      aria-invalid={Boolean(fieldErrors.name)}
                      aria-describedby={fieldErrors.name ? 'contact-name-error' : undefined}
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        clearFieldError('name');
                      }}
                      placeholder="Your name"
                      className="w-full min-h-[44px] border-b border-[#E9DDC9]/30 focus:border-[#E9DDC9] bg-transparent py-2 font-body text-body-md text-white placeholder:text-[#C8CCB0]/55 focus:outline-none"
                    />
                    {fieldErrors.name && (
                      <p id="contact-name-error" className="mt-1 font-body text-body-sm text-[#F4B8BE]">
                        {fieldErrors.name}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="contact-email"
                      className="block font-mono text-[12px] uppercase tracking-[0.12em] text-[#C8CCB0] mb-1"
                    >
                      Account Email *
                    </label>
                    <input
                      id="contact-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={fieldErrors.email ? 'contact-email-error' : undefined}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError('email');
                      }}
                      placeholder="you@example.com"
                      className="w-full min-h-[44px] border-b border-[#E9DDC9]/30 focus:border-[#E9DDC9] bg-transparent py-2 font-body text-body-md text-white placeholder:text-[#C8CCB0]/55 focus:outline-none"
                    />
                    {fieldErrors.email && (
                      <p id="contact-email-error" className="mt-1 font-body text-body-sm text-[#F4B8BE]">
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="contact-topic"
                      className="block font-mono text-[12px] uppercase tracking-[0.12em] text-[#C8CCB0] mb-1"
                    >
                      Topic
                    </label>
                    <select
                      id="contact-topic"
                      name="topic"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="w-full min-h-[44px] border-b border-[#E9DDC9]/30 focus:border-[#E9DDC9] bg-[#313624] py-2 font-body text-body-md text-white focus:outline-none"
                    >
                      <option value="Profile or account help">Profile or account help</option>
                      <option value="Safety or harassment report">Safety or harassment report</option>
                      <option value="Data access or deletion request">Data access or deletion request</option>
                      <option value="Content correction">Content correction</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="contact-details"
                      className="block font-mono text-[12px] uppercase tracking-[0.12em] text-[#C8CCB0] mb-1"
                    >
                      Relevant page &amp; what happened *
                    </label>
                    <textarea
                      id="contact-details"
                      name="details"
                      rows={3}
                      required
                      aria-invalid={Boolean(fieldErrors.details)}
                      aria-describedby={fieldErrors.details ? 'contact-details-error' : undefined}
                      value={details}
                      onChange={(e) => {
                        setDetails(e.target.value);
                        clearFieldError('details');
                      }}
                      placeholder="Share the page and how we can help..."
                      className="w-full border-b border-[#E9DDC9]/30 focus:border-[#E9DDC9] bg-transparent py-2 font-body text-body-md text-white placeholder:text-[#C8CCB0]/55 focus:outline-none resize-y"
                    />
                    {fieldErrors.details && (
                      <p id="contact-details-error" className="mt-1 font-body text-body-sm text-[#F4B8BE]">
                        {fieldErrors.details}
                      </p>
                    )}
                  </div>

                  <p className="font-body text-body-sm text-[#C8CCB0]">
                    We use this only to reply. See our{' '}
                    <Link to="/privacy" className="underline text-[#E9DDC9] hover:text-white">
                      Privacy Policy
                    </Link>
                    .
                  </p>

                  {formError && (
                    <p role="alert" className="font-body text-body-sm text-[#F4B8BE]">
                      {formError}
                    </p>
                  )}

                  <div className="pt-2">
                    <button
                      type="submit"
                      data-no-glass="true"
                      disabled={isSubmitting}
                      className="min-h-[46px] inline-flex items-center gap-2.5 px-7 py-2.5 rounded-full bg-[#E9DDC9] text-[#2B2E1E] hover:bg-white disabled:opacity-60 transition-colors font-label text-label-md whitespace-nowrap cursor-pointer"
                    >
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      <span>{isSubmitting ? 'Sending...' : 'Send message'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Clean Light Bottom Policy Bar */}
      <section className="max-w-[1280px] mx-auto px-4 md:px-page-margin py-8 pb-12 md:pb-16 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 border-t border-[#3C4128]/14">
        <div className="space-y-1">
          <p className="font-title text-title-md text-[#2B2E1E]">ThirdPlace Kenya</p>
          <p className="font-body text-body-sm text-[#4C503B]">
            Neighborhood Directory &amp; Meetup Support · Kenya
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 font-label text-label-md">
          <Link to="/privacy" className="text-[#3C4128] hover:underline">
            Privacy Policy
          </Link>
          <Link to="/terms" className="text-[#3C4128] hover:underline">
            Terms
          </Link>
          <Link to="/safety" className="text-[#3C4128] hover:underline">
            Safety
          </Link>
          <Link to="/about" className="text-[#3C4128] hover:underline">
            About
          </Link>
          <button
            type="button"
            data-no-glass="true"
            aria-label="Scroll back to top"
            onClick={() => scrollToId('contact-overview')}
            className="w-10 h-10 rounded-full border border-[#3C4128]/25 inline-flex items-center justify-center text-[#2B2E1E] hover:bg-[#3C4128] hover:text-white transition-colors cursor-pointer"
          >
            <ArrowUp className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Floating Bottom Segmented Pill Navigation (desktop) */}
      <div className="hidden md:flex fixed bottom-5 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
        <nav
          aria-label="Contact page sections"
          className="pointer-events-auto bg-[#313624]/95 backdrop-blur-md border border-[#E9DDC9]/20 rounded-full p-1 shadow-lg flex items-center gap-1"
        >
          {DOCK_SECTIONS.map((sec) => {
            const active = activeDockId === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                data-no-glass="true"
                onClick={() => scrollToId(sec.id)}
                className={`min-h-[36px] px-4 py-1.5 rounded-full font-label text-label-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#E9DDC9] text-[#2B2E1E]'
                    : 'text-[#E9DDC9]/80 hover:text-white'
                }`}
              >
                {sec.label}
              </button>
            );
          })}
        </nav>
      </div>
    </main>
  );
};
