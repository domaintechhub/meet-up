import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Sprout,
} from 'lucide-react';
import { IMAGES } from '../assets/images';
import { getRequiredSiteUrl } from '../lib/appMode';
import { clearPlacesMemoryCache } from '../lib/placesSearch/cache';
import { clearUserSessionStorage } from '../lib/storageKeys';
import { isValidEmail } from '../lib/validation';
import { aiIllustrationAlt } from '../lib/placeInfo';
import { supabase } from '../supabaseClient';
import { grantPreviewAuthSession } from './ProtectedRoute';

interface SignInPageProps {
  onNotify?: (message: string, variant?: 'success' | 'info') => void;
}

interface SignInLocationState {
  fromSignup?: boolean;
  email?: string;
  from?: string;
}

type AuthViewMode = 'signin' | 'forgot' | 'recovery';

function formatAuthError(message: string): {
  summary: string;
  showRecoveryHint: boolean;
} {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials') || lower.includes('invalid_credentials')) {
    return {
      summary:
        'Email or password did not match. Double-check your password, reset it below, resend your confirmation email, or sign up if you have not created an account here yet.',
      showRecoveryHint: true,
    };
  }
  if (lower.includes('email not confirmed')) {
    return {
      summary:
        'Your email address has not been confirmed yet. Check your inbox (or spam folder) or resend the confirmation email below.',
      showRecoveryHint: true,
    };
  }
  return {
    summary: message,
    showRecoveryHint: false,
  };
}

export const SignInPage: React.FC<SignInPageProps> = ({ onNotify }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const initialState = location.state as SignInLocationState | null;

  const [mode, setMode] = useState<AuthViewMode>(() => {
    if (typeof window === 'undefined') return 'signin';
    const { hash, pathname, search } = window.location;
    if (
      hash.includes('type=recovery') ||
      search.includes('mode=recovery') ||
      pathname === '/reset-password' ||
      pathname === '/auth/callback'
    ) {
      return 'recovery';
    }
    if (pathname === '/forgot-password') return 'forgot';
    return 'signin';
  });

  const [email, setEmail] = useState(initialState?.email ?? '');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmRecovery, setShowConfirmRecovery] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResendingConfirmation, setIsResendingConfirmation] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showRecoveryHint, setShowRecoveryHint] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    initialState?.fromSignup
      ? 'Your account has been created. Please check your email and verify your address before signing in.'
      : null,
  );
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [welcomeImgFailed, setWelcomeImgFailed] = useState(false);

  const searchParamsForRedirect = new URLSearchParams(location.search);
  const requestedRedirect =
    initialState?.from ?? searchParamsForRedirect.get('next') ?? searchParamsForRedirect.get('from');
  const isPeopleRedirect = Boolean(
    requestedRedirect &&
      (requestedRedirect === '/browse' ||
        requestedRedirect.startsWith('/browse?') ||
        requestedRedirect.startsWith('/people/') ||
        requestedRedirect.startsWith('/neighbors/')),
  );

  useEffect(() => {
    const state = location.state as SignInLocationState | null;
    if (state?.email) {
      setEmail(state.email);
    }
    if (state?.fromSignup) {
      setStatusMessage(
        'Your account has been created. Please check your email and verify your address before signing in.',
      );
    }
  }, [location.state]);

  useEffect(() => {
    if (location.pathname === '/forgot-password') {
      setMode('forgot');
    } else if (
      location.pathname === '/reset-password' ||
      location.pathname === '/auth/callback'
    ) {
      setMode('recovery');
    }
  }, [location.pathname]);

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSignedInEmail(data.session?.user?.email ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      setSignedInEmail(session?.user?.email ?? null);
      if (event === 'PASSWORD_RECOVERY') {
        setMode('recovery');
        setErrorMessage(null);
        setStatusMessage('Choose a new password for your account.');
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim().toLowerCase();
    if (!isValidEmail(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      setShowRecoveryHint(false);
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      setShowRecoveryHint(false);
      return;
    }
    if (!supabase) {
      setErrorMessage('Sign-in is currently unavailable. Please try again later.');
      setShowRecoveryHint(false);
      return;
    }

    setErrorMessage(null);
    setShowRecoveryHint(false);
    setStatusMessage(null);
    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        const formatted = formatAuthError(error.message);
        setErrorMessage(formatted.summary);
        setShowRecoveryHint(formatted.showRecoveryHint);
        return;
      }

      if (!data.session) {
        setErrorMessage('Check your email and confirm your account before signing in.');
        setShowRecoveryHint(true);
        return;
      }

      onNotify?.('Signed in to ThirdPlace.', 'success');
      const state = location.state as SignInLocationState | null;
      const searchParams = new URLSearchParams(location.search);
      const fromPath = state?.from ?? searchParams.get('next') ?? searchParams.get('from');
      const safeTarget =
        fromPath && fromPath.startsWith('/') && !fromPath.startsWith('//')
          ? fromPath
          : state?.fromSignup
            ? '/post'
            : '/';
      navigate(safeTarget, { replace: true });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim().toLowerCase();
    if (!isValidEmail(trimmedEmail)) {
      setErrorMessage('Please enter the email address for your account.');
      return;
    }
    if (!supabase) {
      setErrorMessage('Sign-in is currently unavailable.');
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);
    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: `${getRequiredSiteUrl('password reset')}/login?mode=recovery`,
      });
      if (error) {
        setErrorMessage(error.message);
        return;
      }
      setStatusMessage(
        `If an account exists for ${trimmedEmail}, we sent a password reset link. Check your inbox and spam folder.`,
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to send reset email.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdatePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (newPassword.length < 10) {
      setErrorMessage('New password must be at least 10 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }
    if (!supabase) {
      setErrorMessage('Sign-in is currently unavailable.');
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);
    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setErrorMessage(error.message);
        return;
      }
      onNotify?.('Password updated. You are signed in.', 'success');
      navigate('/', { replace: true });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (isResendingConfirmation || !supabase) return;
    const trimmedEmail = email.trim().toLowerCase();
    if (!isValidEmail(trimmedEmail)) {
      setErrorMessage('Enter your email address above first so we can resend confirmation.');
      return;
    }

    setIsResendingConfirmation(true);
    setErrorMessage(null);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: trimmedEmail,
        options: {
          emailRedirectTo: `${getRequiredSiteUrl('email verification')}/login`,
        },
      });
      if (error) {
        setErrorMessage(error.message);
        return;
      }
      setShowRecoveryHint(false);
      setStatusMessage(
        `Confirmation link sent to ${trimmedEmail}. Open the link in your email, then sign in.`,
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not resend confirmation email.');
    } finally {
      setIsResendingConfirmation(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    clearUserSessionStorage();
    clearPlacesMemoryCache();
    setSignedInEmail(null);
    setStatusMessage('Signed out.');
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-12 md:pt-10 md:pb-16 flex flex-col justify-center gap-4 focus:outline-none"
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
                src={IMAGES.kenyaChaiTable}
                alt={aiIllustrationAlt('friends sharing chai, mandazi, and coffee at a veranda table')}
                referrerPolicy="no-referrer"
                onError={() => setWelcomeImgFailed(true)}
                className="w-full h-full object-cover select-none pointer-events-none"
              />
            )}
          </div>

          <div className="flex flex-col items-center gap-2 max-w-[28ch]">
            <p className="font-title text-title-md text-light-on-surface">
              Your neighborhood table awaits
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant text-balance">
              Sign in to manage your neighbor card, requests, and saved open tables.
            </p>
          </div>
        </aside>

        <section className="lg:col-span-7 px-6 pt-8 pb-4 sm:px-12 sm:pt-11 sm:pb-5 flex flex-col justify-between gap-6">
          <div className="w-full max-w-[400px] mx-auto flex flex-col gap-7">
            <div className="text-center flex flex-col gap-1.5">
              <p className="lg:hidden font-label text-label-md text-light-tertiary">
                Hello! Welcome to ThirdPlace
              </p>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                {!supabase
                  ? 'Continue without signing in'
                  : mode === 'forgot'
                    ? 'Reset your password'
                    : mode === 'recovery'
                      ? 'Choose a new password'
                      : 'Sign in to your account'}
              </h1>
              {isPeopleRedirect && mode === 'signin' && (
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Sign in to view the People page and neighbor profiles.
                </p>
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
                      No sign-in needed in preview
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      You can browse neighbors, save seats at open tables, and post your own
                      meetup card right away.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <Link
                    to={
                      (() => {
                        const searchParams = new URLSearchParams(location.search);
                        const candidate =
                          initialState?.from ?? searchParams.get('next') ?? searchParams.get('from');
                        return candidate && candidate.startsWith('/') && !candidate.startsWith('//')
                          ? candidate
                          : '/post';
                      })()
                    }
                    onClick={() => grantPreviewAuthSession()}
                    className="min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-md bg-light-tertiary text-light-on-tertiary hover:bg-light-tertiary-container font-label text-label-lg"
                  >
                    {isPeopleRedirect ? 'Continue to People' : 'Post your details'}
                  </Link>
                  <Link
                    to="/me"
                    onClick={() => grantPreviewAuthSession()}
                    className="min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:border-light-primary font-label text-label-lg"
                  >
                    My activity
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
              <>
            {signedInEmail && mode === 'signin' && (
              <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col gap-3">
                <p className="font-body text-body-sm text-light-on-surface">
                  Signed in as <span className="font-mono text-light-tertiary">{signedInEmail}</span>.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to="/"
                    className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-md bg-light-tertiary text-light-on-tertiary font-label text-label-md"
                  >
                    Continue to site
                  </Link>
                  <button
                    type="button"
                    data-no-glass="true"
                    onClick={() => void handleSignOut()}
                    className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface hover:border-light-primary cursor-pointer"
                  >
                    Switch account
                  </button>
                </div>
              </div>
            )}

            {statusMessage && (
              <div
                role="status"
                className="font-body text-body-sm text-light-tertiary bg-light-surface-container-low border border-light-tertiary/35 rounded-lg px-3.5 py-2.5 flex flex-col gap-2"
              >
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{statusMessage}</span>
                </div>
                {mode === 'signin' && email.trim() && (
                  <button
                    type="button"
                    data-no-glass="true"
                    disabled={isResendingConfirmation}
                    onClick={() => void handleResendConfirmation()}
                    className="self-start ml-6 font-label text-label-sm underline underline-offset-4 hover:opacity-80 cursor-pointer"
                  >
                    {isResendingConfirmation ? 'Sending...' : 'Resend confirmation email'}
                  </button>
                )}
              </div>
            )}

            {mode === 'signin' && (
              <form onSubmit={handleSignInSubmit} noValidate className="flex flex-col gap-5">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="signin-email"
                    className="font-label text-label-md text-light-on-surface"
                  >
                    E-mail
                  </label>
                  <input
                    id="signin-email"
                    type="email"
                    autoComplete="email"
                    aria-required="true"
                    aria-invalid={Boolean(errorMessage && !email.trim())}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorMessage) {
                        setErrorMessage(null);
                        setShowRecoveryHint(false);
                      }
                    }}
                    placeholder="Your e-mail here"
                    className="w-full min-h-[44px] px-0 py-2 bg-transparent border-0 border-b border-light-outline-variant text-light-on-surface placeholder:text-light-outline/65 focus:border-light-tertiary focus:outline-none font-body text-body-md transition-colors"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="signin-password"
                      className="font-label text-label-md text-light-on-surface"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      data-no-glass="true"
                      onClick={() => {
                        setMode('forgot');
                        setErrorMessage(null);
                        setShowRecoveryHint(false);
                        setStatusMessage(null);
                      }}
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-end px-1 font-label text-label-sm text-light-on-surface-variant underline underline-offset-4 hover:text-light-tertiary cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="signin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      aria-required="true"
                      aria-invalid={Boolean(errorMessage && !password)}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMessage) {
                          setErrorMessage(null);
                          setShowRecoveryHint(false);
                        }
                      }}
                      placeholder="Your password here"
                      className="w-full min-h-[44px] pl-0 pr-12 py-2 bg-transparent border-0 border-b border-light-outline-variant text-light-on-surface placeholder:text-light-outline/65 focus:border-light-tertiary focus:outline-none font-body text-body-md transition-colors"
                    />
                    <button
                      type="button"
                      data-no-glass="true"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-controls="signin-password"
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
                </div>

                <div className="pt-3 flex flex-col items-center gap-3">
                  <button
                    type="submit"
                    data-no-glass="true"
                    disabled={isSubmitting}
                    className="w-full sm:w-auto sm:min-w-[210px] min-h-[46px] inline-flex items-center justify-center px-8 py-2.5 rounded-md bg-light-tertiary text-light-on-tertiary hover:bg-light-tertiary-container disabled:opacity-60 transition-colors duration-state-change font-label text-label-lg cursor-pointer"
                  >
                    {isSubmitting ? 'Signing in...' : 'Sign in'}
                  </button>

                  {errorMessage && (
                    <div
                      role="alert"
                      className="w-full font-body text-body-sm text-light-error bg-light-error-container/50 border border-light-error/30 rounded-md px-3 py-2.5 flex flex-col gap-2"
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{errorMessage}</span>
                      </div>
                      {showRecoveryHint && (
                        <div className="flex flex-wrap items-center gap-3 pl-6 pt-0.5">
                          <button
                            type="button"
                            data-no-glass="true"
                            onClick={() => {
                              setMode('forgot');
                              setErrorMessage(null);
                              setShowRecoveryHint(false);
                            }}
                            className="min-h-[44px] px-1.5 inline-flex items-center gap-1 font-label text-label-sm underline underline-offset-4 hover:opacity-80 cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Reset password</span>
                          </button>
                          <button
                            type="button"
                            data-no-glass="true"
                            disabled={isResendingConfirmation}
                            onClick={() => void handleResendConfirmation()}
                            className="min-h-[44px] px-1.5 inline-flex items-center gap-1 font-label text-label-sm underline underline-offset-4 hover:opacity-80 cursor-pointer"
                          >
                            <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              {isResendingConfirmation ? 'Sending...' : 'Resend confirmation'}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <p className="font-body text-body-sm text-light-on-surface-variant text-center inline-flex flex-wrap items-center justify-center gap-x-1">
                    <span>Don&apos;t have an account?</span>
                    <Link
                      to="/signup"
                      className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-1.5 font-label text-light-on-surface underline underline-offset-4 hover:text-light-tertiary"
                    >
                      Sign up
                    </Link>
                  </p>
                </div>
              </form>
            )}

            {mode === 'forgot' && (
              <form onSubmit={handleForgotPasswordSubmit} noValidate className="flex flex-col gap-5">
                <p className="font-body text-body-md text-light-on-surface-variant text-center">
                  Enter the email address for your ThirdPlace account and we&apos;ll send a link to
                  set a new password.
                </p>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="forgot-email"
                    className="font-label text-label-md text-light-on-surface"
                  >
                    E-mail
                  </label>
                  <input
                    id="forgot-email"
                    type="email"
                    autoComplete="email"
                    aria-required="true"
                    aria-invalid={Boolean(errorMessage)}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Your e-mail here"
                    className="w-full min-h-[44px] px-0 py-2 bg-transparent border-0 border-b border-light-outline-variant text-light-on-surface placeholder:text-light-outline/65 focus:border-light-tertiary focus:outline-none font-body text-body-md transition-colors"
                  />
                </div>

                <div className="pt-2 flex flex-col items-center gap-3">
                  <button
                    type="submit"
                    data-no-glass="true"
                    disabled={isSubmitting}
                    className="w-full sm:w-auto sm:min-w-[210px] min-h-[46px] inline-flex items-center justify-center px-8 py-2.5 rounded-md bg-light-tertiary text-light-on-tertiary hover:bg-light-tertiary-container disabled:opacity-60 transition-colors duration-state-change font-label text-label-lg cursor-pointer"
                  >
                    {isSubmitting ? 'Sending link...' : 'Send reset link'}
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

                  <button
                    type="button"
                    data-no-glass="true"
                    onClick={() => {
                      setMode('signin');
                      setErrorMessage(null);
                      setStatusMessage(null);
                    }}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-2 font-label text-label-md text-light-on-surface underline underline-offset-4 hover:text-light-tertiary cursor-pointer"
                  >
                    Back to sign in
                  </button>
                </div>
              </form>
            )}

            {mode === 'recovery' && (
              <form onSubmit={handleUpdatePasswordSubmit} noValidate className="flex flex-col gap-5">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="recovery-new-password"
                    className="font-label text-label-md text-light-on-surface"
                  >
                    New password
                  </label>
                  <div className="relative">
                    <input
                      id="recovery-new-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={10}
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="At least 10 characters"
                      className="w-full min-h-[44px] pl-0 pr-12 py-2 bg-transparent border-0 border-b border-light-outline-variant text-light-on-surface placeholder:text-light-outline/65 focus:border-light-tertiary focus:outline-none font-body text-body-md transition-colors"
                    />
                    <button
                      type="button"
                      data-no-glass="true"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide new password' : 'Show new password'}
                      aria-controls="recovery-new-password"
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
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="recovery-confirm-password"
                    className="font-label text-label-md text-light-on-surface"
                  >
                    Confirm new password
                  </label>
                  <div className="relative">
                    <input
                      id="recovery-confirm-password"
                      type={showConfirmRecovery ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={10}
                      value={confirmNewPassword}
                      onChange={(e) => {
                        setConfirmNewPassword(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="Confirm new password"
                      className="w-full min-h-[44px] pl-0 pr-12 py-2 bg-transparent border-0 border-b border-light-outline-variant text-light-on-surface placeholder:text-light-outline/65 focus:border-light-tertiary focus:outline-none font-body text-body-md transition-colors"
                    />
                    <button
                      type="button"
                      data-no-glass="true"
                      onClick={() => setShowConfirmRecovery((prev) => !prev)}
                      aria-label={
                        showConfirmRecovery
                          ? 'Hide confirm new password'
                          : 'Show confirm new password'
                      }
                      aria-controls="recovery-confirm-password"
                      aria-pressed={showConfirmRecovery}
                      className="absolute right-0 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center rounded-md text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                    >
                      {showConfirmRecovery ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="pt-2 flex flex-col items-center gap-3">
                  <button
                    type="submit"
                    data-no-glass="true"
                    disabled={isSubmitting}
                    className="w-full sm:w-auto sm:min-w-[210px] min-h-[46px] inline-flex items-center justify-center px-8 py-2.5 rounded-md bg-light-tertiary text-light-on-tertiary hover:bg-light-tertiary-container disabled:opacity-60 transition-colors duration-state-change font-label text-label-lg cursor-pointer"
                  >
                    {isSubmitting ? 'Saving...' : 'Update password'}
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
                </div>
              </form>
            )}
              </>
            )}
          </div>

          <div className="pt-2" />
        </section>
      </div>
    </main>
  );
};
