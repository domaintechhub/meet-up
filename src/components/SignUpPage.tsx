import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Sparkles, Sprout } from 'lucide-react';
import { IMAGES } from '../assets/images';
import {
  getPendingInviteCode,
  lookupInviteByCode,
  normalizeInviteCode,
  redeemInviteCode,
  storePendingInviteCode,
} from '../lib/invitesService';
import { getRequiredSiteUrl } from '../lib/appMode';
import { maxAdultBirthDate, MIN_ACCOUNT_AGE, validateAdultBirthDate } from '../lib/ageCheck';
import { isValidEmail } from '../lib/validation';
import { aiIllustrationAlt } from '../lib/placeInfo';
import { trackKeyEvent } from '../lib/analyticsConsent';
import { supabase } from '../supabaseClient';
import type { InviteCode } from '../types';
import { grantPreviewAuthSession } from './ProtectedRoute';

export function formatSignUpError(rawMessage: string): string {
  const msg = (rawMessage || '').trim();
  const lower = msg.toLowerCase();

  if (lower.includes('birth_date') || lower.includes('date of birth')) {
    if (lower.includes('18') || lower.includes('adult') || lower.includes('older')) {
      return `You must be ${MIN_ACCOUNT_AGE} or older to create a ThirdPlace account.`;
    }
    return 'Please enter a valid date of birth (YYYY-MM-DD).';
  }
  if (lower.includes('18 or older') || lower.includes('must be 18')) {
    return `You must be ${MIN_ACCOUNT_AGE} or older to create a ThirdPlace account.`;
  }
  if (lower.includes('database error saving new user')) {
    return 'We could not finish creating your account right now. Please check your date of birth and try again in a moment.';
  }
  if (lower.includes('already registered') || lower.includes('already exists') || lower.includes('email_exists')) {
    return 'An account with this email already exists. Try signing in or resetting your password.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many sign-up attempts right now. Please wait a few minutes and try again.';
  }
  if (lower.includes('weak password') || lower.includes('password should')) {
    return 'Please choose a stronger password with at least 10 characters.';
  }
  if (lower.includes('invalid email') || lower.includes('unable to validate email')) {
    return 'Please enter a valid email address.';
  }
  if (lower.includes('network') || lower.includes('failed to fetch')) {
    return 'Could not reach the server. Check your connection and try again.';
  }
  return msg || 'Unable to create account right now.';
}

interface SignUpPageProps {
  onNotify?: (message: string, variant?: 'success' | 'info') => void;
}

export const SignUpPage: React.FC<SignUpPageProps> = ({ onNotify }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const returnTo = (() => {
    const from =
      (location.state as { from?: string } | null)?.from ??
      searchParams.get('next') ??
      searchParams.get('from');
    return from && from.startsWith('/') && !from.startsWith('//') ? from : null;
  })();
  const queryInvite = normalizeInviteCode(searchParams.get('invite') || '');
  const activeInviteCode = queryInvite || getPendingInviteCode() || '';

  const [inviteDetails, setInviteDetails] = useState<InviteCode | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedAge18, setAcceptedAge18] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<'name' | 'email' | 'birthDate' | 'password' | 'confirmPassword' | 'age18' | 'terms', string>>
  >({});
  const [welcomeImgFailed, setWelcomeImgFailed] = useState(false);

  const clearFieldError = (
    field: 'name' | 'email' | 'birthDate' | 'password' | 'confirmPassword' | 'age18' | 'terms',
  ) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (errorMessage) setErrorMessage(null);
  };

  useEffect(() => {
    if (!activeInviteCode) return;
    storePendingInviteCode(activeInviteCode);
    let cancelled = false;
    void lookupInviteByCode(activeInviteCode).then((found) => {
      if (!cancelled) setInviteDetails(found);
    });
    return () => {
      cancelled = true;
    };
  }, [activeInviteCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    const nextErrors: Partial<
      Record<'name' | 'email' | 'birthDate' | 'password' | 'confirmPassword' | 'age18' | 'terms', string>
    > = {};

    if (!trimmedName) {
      nextErrors.name = 'Please enter your name.';
    }
    if (!isValidEmail(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    const dobCheck = validateAdultBirthDate(birthDate);
    if (!dobCheck.ok || !dobCheck.birthDate) {
      nextErrors.birthDate = dobCheck.error ?? 'Please enter a valid date of birth.';
    }
    if (password.length < 10) {
      nextErrors.password = 'Password must be at least 10 characters.';
    }
    if (password !== confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }
    if (!acceptedAge18) {
      nextErrors.age18 = 'You must confirm you are 18 years or older to create an account.';
    }
    if (!acceptedTerms) {
      nextErrors.terms =
        'Please accept the Terms & Conditions and acknowledge the Privacy Policy to continue.';
    }

    const errorList = Object.values(nextErrors).filter((msg): msg is string => Boolean(msg));
    if (errorList.length > 0) {
      setFieldErrors(nextErrors);
      setErrorMessage(errorList.join(' '));
      return;
    }

    if (!supabase) {
      setFieldErrors({});
      setErrorMessage('Sign-up is currently unavailable. Please try again later.');
      return;
    }

    setFieldErrors({});
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          emailRedirectTo: `${getRequiredSiteUrl('email verification')}/login`,
          data: {
            full_name: trimmedName,
            birth_date: dobCheck.birthDate,
            ...(activeInviteCode ? { invited_by_code: activeInviteCode } : {}),
          },
        },
      });

      if (error) {
        setErrorMessage(formatSignUpError(error.message));
        return;
      }

      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setErrorMessage(
          'An account with this email already exists. Try signing in or resetting your password.',
        );
        return;
      }

      trackKeyEvent('sign_up', {
        method: 'email',
        has_invite: Boolean(activeInviteCode),
      });

      if (data.session) {
        let targetRoute = returnTo ?? '/post';
        if (activeInviteCode) {
          try {
            const redeemed = await redeemInviteCode(activeInviteCode, data.user?.id);
            if (redeemed.tableId) {
              targetRoute = `/tables/${redeemed.tableId}`;
            }
          } catch {
            // Non-blocking attribution fallback; auth state effect handles cleanup.
          }
        }
        onNotify?.('Welcome to ThirdPlace! Your account is ready.', 'success');
        navigate(targetRoute, { replace: true });
        return;
      }

      navigate('/login', {
        replace: true,
        state: {
          fromSignup: true,
          email: trimmedEmail,
          ...(returnTo ? { from: returnTo } : {}),
        },
      });
    } catch (err) {
      setErrorMessage(
        formatSignUpError(err instanceof Error ? err.message : 'Unable to create account right now.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pt-10 md:pb-16 flex flex-col justify-center gap-4 focus:outline-none"
    >
      <div>
        <Link
          to="/"
          className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 -ml-3 font-label text-label-lg text-light-on-surface-variant hover:text-light-tertiary transition-colors duration-state-change rounded-full"
        >
          <ArrowLeft className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>Back home</span>
        </Link>
      </div>

      <div className="w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <aside className="hidden lg:flex lg:col-span-5 bg-light-surface-container-low/65 border-r border-light-outline-variant/70 px-10 py-12 flex-col items-center justify-between text-center gap-8">
          <div className="flex flex-col items-center gap-1">
            <p className="font-body text-title-lg text-light-on-surface">Hello! Welcome to</p>
            <p className="font-headline text-headline-lg text-light-tertiary tracking-tight">
              ThirdPlace
            </p>
          </div>

          <div className="w-full max-w-[300px] aspect-[4/3] rounded-xl overflow-hidden border border-light-outline-variant shadow-sm flex items-center justify-center bg-light-surface-container">
            {welcomeImgFailed ? (
              <div className="w-full h-full flex items-center justify-center text-light-tertiary">
                <Sprout className="w-16 h-16" aria-hidden="true" />
              </div>
            ) : (
              <img
                src={IMAGES.heroNairobiThirdplace}
                alt={aiIllustrationAlt('neighbors chatting over coffee and books in a sunny courtyard')}
                referrerPolicy="no-referrer"
                onError={() => setWelcomeImgFailed(true)}
                className="w-full h-full object-cover select-none pointer-events-none"
              />
            )}
          </div>

          <div className="flex flex-col items-center gap-2 max-w-[28ch]">
            <p className="font-title text-title-md text-light-on-surface">
              Meet neighbors in real life
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant text-balance">
              We help you find friendly coffee, chai, walks, and open tables near you.
            </p>
          </div>
        </aside>

        <section className="lg:col-span-7 px-6 pt-8 pb-6 sm:px-12 sm:pt-11 sm:pb-8 flex flex-col justify-between gap-6">
          <div className="w-full max-w-[400px] mx-auto flex flex-col gap-7">
            <div className="text-center flex flex-col gap-1.5">
              <p className="lg:hidden font-label text-label-md text-light-tertiary">
                Hello! Welcome to ThirdPlace
              </p>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                {!supabase ? 'Start without an account' : 'Create your account'}
              </h1>
              {activeInviteCode && (
                <div
                  role="status"
                  className="mt-1 inline-flex items-center justify-center gap-1.5 px-3 py-1 rounded-full bg-[#E4EFDC] text-[#1B4D26] font-label text-label-sm self-center"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {inviteDetails
                      ? `Invited by ${inviteDetails.creatorName} (${inviteDetails.code})`
                      : `Referral invite ${activeInviteCode} applied`}
                  </span>
                </div>
              )}
            </div>

            {!supabase ? (
              <div className="rounded-2xl border border-light-primary/25 bg-light-surface-container-low p-5 flex flex-col gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-light-primary/12 text-light-primary flex items-center justify-center shrink-0">
                    <Sprout className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="font-title text-title-md text-light-on-surface">
                      Start posting right away
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      You can publish your neighbor card, save seats at open tables, and manage
                      your meetup activity right away in this preview.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <Link
                    to={returnTo ?? '/post'}
                    onClick={() => grantPreviewAuthSession()}
                    className="min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-md bg-light-tertiary text-light-on-tertiary hover:bg-light-tertiary-container font-label text-label-lg"
                  >
                    Post your details
                  </Link>
                  <Link
                    to="/browse"
                    onClick={() => grantPreviewAuthSession()}
                    className="min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:border-light-primary font-label text-label-lg"
                  >
                    Browse neighbors
                  </Link>
                </div>

                {import.meta.env.DEV && (
                  <div className="pt-3 border-t border-light-outline-variant/70 space-y-1.5">
                    <p className="font-label text-label-md text-light-on-surface">
                      Developer setup (dev only)
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      To test cloud auth, set{' '}
                      <code className="font-mono text-[12px] bg-light-surface-container px-1.5 py-0.5 rounded">
                        VITE_SUPABASE_URL
                      </code>{' '}
                      and{' '}
                      <code className="font-mono text-[12px] bg-light-surface-container px-1.5 py-0.5 rounded">
                        VITE_SUPABASE_ANON_KEY
                      </code>{' '}
                      and run{' '}
                      <code className="font-mono text-[12px] bg-light-surface-container px-1.5 py-0.5 rounded">
                        supabase/schema.sql
                      </code>
                      .{' '}
                      <Link to="/setup" className="underline text-light-primary">
                        View setup status
                      </Link>
                    </p>
                  </div>
                )}
              </div>
            ) : (
            <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="signup-name"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Name
                </label>
                <input
                  id="signup-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? 'signup-name-error' : undefined}
                  onChange={(e) => {
                    setName(e.target.value);
                    clearFieldError('name');
                  }}
                  placeholder="Your name here"
                  className="w-full min-h-[44px] px-0 py-2 bg-transparent border-0 border-b border-light-outline-variant text-light-on-surface placeholder:text-light-outline/65 focus:border-light-tertiary focus:outline-none font-body text-body-md transition-colors"
                />
                {fieldErrors.name && (
                  <p id="signup-name-error" className="font-body text-body-sm text-light-error">
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="signup-email"
                  className="font-label text-label-md text-light-on-surface"
                >
                  E-mail
                </label>
                <input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'signup-email-error' : undefined}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearFieldError('email');
                  }}
                  placeholder="Your e-mail here"
                  className="w-full min-h-[44px] px-0 py-2 bg-transparent border-0 border-b border-light-outline-variant text-light-on-surface placeholder:text-light-outline/65 focus:border-light-tertiary focus:outline-none font-body text-body-md transition-colors"
                />
                {fieldErrors.email && (
                  <p id="signup-email-error" className="font-body text-body-sm text-light-error">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="signup-dob"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Date of birth
                </label>
                <input
                  id="signup-dob"
                  type="date"
                  autoComplete="bday"
                  required
                  min="1900-01-01"
                  max={maxAdultBirthDate()}
                  aria-invalid={Boolean(fieldErrors.birthDate)}
                  aria-describedby={
                    fieldErrors.birthDate ? 'signup-dob-error signup-dob-help' : 'signup-dob-help'
                  }
                  value={birthDate}
                  onChange={(e) => {
                    setBirthDate(e.target.value);
                    clearFieldError('birthDate');
                  }}
                  className="w-full min-h-[44px] px-0 py-2 bg-transparent border-0 border-b border-light-outline-variant text-light-on-surface focus:border-light-tertiary focus:outline-none font-body text-body-md transition-colors"
                />
                {fieldErrors.birthDate && (
                  <p id="signup-dob-error" className="font-body text-body-sm text-light-error">
                    {fieldErrors.birthDate}
                  </p>
                )}
                <p
                  id="signup-dob-help"
                  className="font-body text-body-sm text-light-on-surface-variant"
                >
                  Used only to confirm you&apos;re 18+. Never shown publicly on your card.
                </p>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="signup-password"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="signup-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={10}
                    value={password}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? 'signup-password-error' : undefined}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearFieldError('password');
                    }}
                    placeholder="Your password here"
                    className="w-full min-h-[44px] pl-0 pr-12 py-2 bg-transparent border-0 border-b border-light-outline-variant text-light-on-surface placeholder:text-light-outline/65 focus:border-light-tertiary focus:outline-none font-body text-body-md transition-colors"
                  />
                  <button
                    type="button"
                    data-no-glass="true"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-controls="signup-password"
                    aria-pressed={showPassword}
                    className="absolute right-0 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center rounded-md text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p id="signup-password-error" className="font-body text-body-sm text-light-error">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="signup-confirm-password"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Confirm password
                </label>
                <div className="relative">
                  <input
                    id="signup-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={10}
                    value={confirmPassword}
                    aria-invalid={Boolean(fieldErrors.confirmPassword)}
                    aria-describedby={
                      fieldErrors.confirmPassword ? 'signup-confirm-password-error' : undefined
                    }
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      clearFieldError('confirmPassword');
                    }}
                    placeholder="Confirm password here"
                    className="w-full min-h-[44px] pl-0 pr-12 py-2 bg-transparent border-0 border-b border-light-outline-variant text-light-on-surface placeholder:text-light-outline/65 focus:border-light-tertiary focus:outline-none font-body text-body-md transition-colors"
                  />
                  <button
                    type="button"
                    data-no-glass="true"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                    }
                    aria-controls="signup-confirm-password"
                    aria-pressed={showConfirmPassword}
                    className="absolute right-0 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center rounded-md text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.confirmPassword && (
                  <p id="signup-confirm-password-error" className="font-body text-body-sm text-light-error">
                    {fieldErrors.confirmPassword}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1 pt-1">
                <div className="min-h-[44px] flex items-center gap-1">
                  <span className="relative inline-flex items-center justify-center w-11 h-11 -ml-2.5 shrink-0">
                    <input
                      id="signup-age-18"
                      type="checkbox"
                      required
                      checked={acceptedAge18}
                      aria-invalid={Boolean(fieldErrors.age18)}
                      aria-describedby={fieldErrors.age18 ? 'signup-age-18-error' : undefined}
                      onChange={(e) => {
                        setAcceptedAge18(e.target.checked);
                        clearFieldError('age18');
                      }}
                      className="peer absolute inset-0 w-11 h-11 opacity-0 cursor-pointer"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none w-5 h-5 rounded border border-light-outline bg-white flex items-center justify-center transition-colors peer-checked:bg-light-tertiary peer-checked:border-light-tertiary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-light-tertiary"
                    >
                      {acceptedAge18 && (
                        <svg viewBox="0 0 12 10" className="w-3 h-3 text-white fill-none stroke-current stroke-2">
                          <path d="M1 5l3.2 3.2L11 1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </span>
                  </span>
                  <label
                    htmlFor="signup-age-18"
                    className="font-body text-body-sm text-light-on-surface-variant cursor-pointer select-none"
                  >
                    I confirm that I am 18 years of age or older.
                  </label>
                </div>
                {fieldErrors.age18 && (
                  <p id="signup-age-18-error" className="font-body text-body-sm text-light-error">
                    {fieldErrors.age18}
                  </p>
                )}

                <div className="min-h-[44px] flex items-start gap-1">
                  <span className="relative inline-flex items-center justify-center w-11 h-11 -ml-2.5 -mt-1.5 shrink-0">
                    <input
                      id="signup-terms"
                      type="checkbox"
                      required
                      checked={acceptedTerms}
                      aria-invalid={Boolean(fieldErrors.terms)}
                      aria-describedby={fieldErrors.terms ? 'signup-terms-error' : undefined}
                      onChange={(e) => {
                        setAcceptedTerms(e.target.checked);
                        clearFieldError('terms');
                      }}
                      className="peer absolute inset-0 w-11 h-11 opacity-0 cursor-pointer"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none w-5 h-5 rounded border border-light-outline bg-white flex items-center justify-center transition-colors peer-checked:bg-light-tertiary peer-checked:border-light-tertiary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-light-tertiary"
                    >
                      {acceptedTerms && (
                        <svg viewBox="0 0 12 10" className="w-3 h-3 text-white fill-none stroke-current stroke-2">
                          <path d="M1 5l3.2 3.2L11 1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </span>
                  </span>
                  <label
                    htmlFor="signup-terms"
                    className="font-body text-body-sm text-light-on-surface-variant cursor-pointer select-none leading-relaxed"
                  >
                    I accept the{' '}
                    <Link
                      to="/terms"
                      className="text-light-on-surface underline underline-offset-4 hover:text-light-tertiary inline-flex items-center min-h-[44px] -my-2.5 py-1"
                    >
                      Terms &amp; Conditions
                    </Link>{' '}
                    and acknowledge the{' '}
                    <Link
                      to="/privacy"
                      className="text-light-on-surface underline underline-offset-4 hover:text-light-tertiary inline-flex items-center min-h-[44px] -my-2.5 py-1"
                    >
                      Privacy Policy
                    </Link>
                    .
                  </label>
                </div>
                {fieldErrors.terms && (
                  <p id="signup-terms-error" className="font-body text-body-sm text-light-error">
                    {fieldErrors.terms}
                  </p>
                )}
              </div>

              <div className="pt-2 flex flex-col items-center gap-3">
                <button
                  type="submit"
                  data-no-glass="true"
                  disabled={isSubmitting}
                  className="w-full sm:w-auto sm:min-w-[210px] min-h-[46px] inline-flex items-center justify-center px-8 py-2.5 rounded-md bg-light-tertiary text-light-on-tertiary hover:bg-light-tertiary-container disabled:opacity-60 transition-colors duration-state-change font-label text-label-lg cursor-pointer"
                >
                  {isSubmitting ? 'Creating account...' : 'Create'}
                </button>

                {errorMessage && (
                  <p
                    role="alert"
                    className="w-full font-body text-body-sm text-light-error bg-light-error-container/50 border border-light-error/30 rounded-md px-3 py-2 flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{errorMessage}</span>
                  </p>
                )}

                <p className="font-body text-body-sm text-light-on-surface-variant text-center inline-flex flex-wrap items-center justify-center gap-x-1">
                  <span>Do you have an account?</span>
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-1.5 font-label text-light-on-surface underline underline-offset-4 hover:text-light-tertiary"
                  >
                    Sign in
                  </Link>
                </p>
              </div>
            </form>
            )}
          </div>

          <div className="pt-2" />
        </section>
      </div>
    </main>
  );
};
