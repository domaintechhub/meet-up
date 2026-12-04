import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Sprout } from 'lucide-react';
import authTerracottaPlants from '../assets/images/auth_terracotta_plants_1796415412077.jpg';
import authWelcomeScene from '../assets/images/auth_welcome_scene_1796415410792.jpg';
import { isValidEmail } from '../lib/validation';
import { supabase } from '../supabaseClient';

interface SignUpPageProps {
  onNotify?: (message: string, variant?: 'success' | 'info') => void;
}

export const SignUpPage: React.FC<SignUpPageProps> = () => {
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showTermsNote, setShowTermsNote] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [welcomeImgFailed, setWelcomeImgFailed] = useState(false);
  const [plantsImgFailed, setPlantsImgFailed] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setErrorMessage('Please enter your name.');
      return;
    }
    if (!isValidEmail(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setErrorMessage('Please accept the terms & conditions to continue.');
      return;
    }
    if (!supabase) {
      setErrorMessage(
        'Supabase is not configured yet. Add your project URL in src/supabaseClient.js first.',
      );
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: {
            full_name: trimmedName,
          },
        },
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      if (data.session) {
        await supabase.auth.signOut();
      }

      navigate('/login', {
        replace: true,
        state: {
          fromSignup: true,
          email: trimmedEmail,
        },
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to create account right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full max-w-[1120px] mx-auto px-4 md:px-page-margin py-6 md:py-12 flex flex-col justify-center gap-4 focus:outline-none"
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

          <div className="w-full max-w-[270px] aspect-square flex items-center justify-center">
            {welcomeImgFailed ? (
              <div className="w-48 h-48 rounded-full bg-light-surface-container flex items-center justify-center text-light-tertiary">
                <Sprout className="w-16 h-16" aria-hidden="true" />
              </div>
            ) : (
              <img
                src={authWelcomeScene}
                alt="Neighbor watering potted plants in warm terracotta pots"
                referrerPolicy="no-referrer"
                onError={() => setWelcomeImgFailed(true)}
                className="w-full h-full object-contain mix-blend-multiply select-none pointer-events-none"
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

        <section className="lg:col-span-7 px-6 pt-8 pb-4 sm:px-12 sm:pt-11 sm:pb-5 flex flex-col justify-between gap-6">
          <div className="w-full max-w-[400px] mx-auto flex flex-col gap-7">
            <div className="text-center flex flex-col gap-1.5">
              <p className="lg:hidden font-label text-label-md text-light-tertiary">
                Hello! Welcome to ThirdPlace
              </p>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                Create your account
              </h1>
            </div>

            <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">Name</span>
                <input
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="Your name here"
                  className="w-full min-h-[44px] px-0 py-2 bg-transparent border-0 border-b border-light-outline-variant text-light-on-surface placeholder:text-light-outline/65 focus:border-light-tertiary focus:outline-none font-body text-body-md transition-colors"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">E-mail</span>
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="Your e-mail here"
                  className="w-full min-h-[44px] px-0 py-2 bg-transparent border-0 border-b border-light-outline-variant text-light-on-surface placeholder:text-light-outline/65 focus:border-light-tertiary focus:outline-none font-body text-body-md transition-colors"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">Password</span>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Your password here"
                    className="w-full min-h-[44px] pl-0 pr-11 py-2 bg-transparent border-0 border-b border-light-outline-variant text-light-on-surface placeholder:text-light-outline/65 focus:border-light-tertiary focus:outline-none font-body text-body-md transition-colors"
                  />
                  <button
                    type="button"
                    data-no-glass="true"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-0 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center rounded-md text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">
                  Confirm password
                </span>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Confirm password here"
                    className="w-full min-h-[44px] pl-0 pr-11 py-2 bg-transparent border-0 border-b border-light-outline-variant text-light-on-surface placeholder:text-light-outline/65 focus:border-light-tertiary focus:outline-none font-body text-body-md transition-colors"
                  />
                  <button
                    type="button"
                    data-no-glass="true"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                    }
                    className="absolute right-0 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center rounded-md text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </label>

              <div className="flex flex-col gap-2 pt-1">
                <div className="min-h-[44px] flex items-center gap-2.5">
                  <input
                    id="signup-terms"
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => {
                      setAcceptedTerms(e.target.checked);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    className="w-4 h-4 rounded border-light-outline accent-light-tertiary cursor-pointer shrink-0"
                  />
                  <label
                    htmlFor="signup-terms"
                    className="font-body text-body-sm text-light-on-surface-variant cursor-pointer select-none"
                  >
                    I accept the{' '}
                  </label>
                  <button
                    type="button"
                    data-no-glass="true"
                    onClick={() => setShowTermsNote((prev) => !prev)}
                    className="-ml-1.5 font-body text-body-sm text-light-on-surface underline underline-offset-4 hover:text-light-tertiary cursor-pointer min-h-[44px] inline-flex items-center"
                  >
                    terms &amp; conditions
                  </button>
                </div>

                {showTermsNote && (
                  <p className="font-body text-body-sm text-light-on-surface-variant bg-light-surface-container-low/70 border border-light-outline-variant/60 rounded-md px-3 py-2">
                    Meet in public neighborhood venues, treat neighbors respectfully, and only share
                    contact details you are comfortable sharing.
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

                <p className="font-body text-body-sm text-light-on-surface-variant text-center">
                  Do you have an account?{' '}
                  <Link
                    to="/login"
                    className="font-label text-light-on-surface underline underline-offset-4 hover:text-light-tertiary"
                  >
                    Sign in
                  </Link>
                </p>
              </div>
            </form>
          </div>

          <div className="w-full flex justify-center pt-1">
            {plantsImgFailed ? null : (
              <img
                src={authTerracottaPlants}
                alt="Potted green plants in patterned terracotta pots"
                referrerPolicy="no-referrer"
                onError={() => setPlantsImgFailed(true)}
                className="w-36 sm:w-44 h-auto object-contain mix-blend-multiply select-none pointer-events-none"
              />
            )}
          </div>
        </section>
      </div>
    </main>
  );
};
