import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Lock, Mail, RefreshCw, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Modal } from './Modal';

export const AuthGateModal: React.FC = () => {
  const navigate = useNavigate();
  const {
    authGate,
    closeAuthGate,
    clearPendingAction,
    user,
    resendVerificationEmail,
    refreshAuthSession,
  } = useAuth();

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setFeedback(null);
    setBusy(false);
  }, [authGate?.isOpen, authGate?.mode]);

  if (!authGate) return null;

  const handleDismiss = () => {
    clearPendingAction();
    closeAuthGate();
  };

  const handleGoSignIn = () => {
    const returnTo = authGate.returnTo || '/';
    closeAuthGate();
    navigate('/login', { state: { from: returnTo } });
  };

  const handleGoSignUp = () => {
    const returnTo = authGate.returnTo || '/';
    closeAuthGate();
    navigate('/signup', { state: { from: returnTo } });
  };

  const handleResend = async () => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    const res = await resendVerificationEmail();
    setFeedback({ ok: res.ok, text: res.message });
    setBusy(false);
  };

  const handleRefreshVerification = async () => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    const verified = await refreshAuthSession();
    if (!verified) {
      setFeedback({
        ok: false,
        text: 'Your email still appears unverified. Click the confirmation link in your inbox first.',
      });
    }
    setBusy(false);
  };

  return (
    <Modal
      isOpen={authGate.isOpen}
      onClose={handleDismiss}
      titleId="auth-gate-title"
      maxWidthClass="max-w-md"
      panelClassName="gap-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-light-surface-container text-light-primary inline-flex items-center justify-center shrink-0">
            {authGate.mode === 'verify' ? (
              <Mail className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Lock className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div>
            <h2
              id="auth-gate-title"
              className="font-headline text-headline-md text-light-on-surface"
            >
              {authGate.mode === 'verify' ? 'Please verify your email' : 'Sign in to continue'}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              {authGate.mode === 'verify'
                ? `To ${authGate.actionLabel}, confirm your email address${user?.email ? ` (${user.email})` : ''} using the link we sent you.`
                : `Sign in to your ThirdPlace account to ${authGate.actionLabel}. Nothing was saved yet.`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Close prompt"
          className="w-10 h-10 rounded-full inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {feedback && (
        <div
          role={feedback.ok ? 'status' : 'alert'}
          className={`rounded-lg border px-3.5 py-2.5 font-body text-body-sm flex items-start gap-2 ${
            feedback.ok
              ? 'bg-light-surface-container-low border-light-tertiary/40 text-light-tertiary'
              : 'bg-light-error-container/50 border-light-error/30 text-light-error'
          }`}
        >
          {feedback.ok && <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {authGate.mode === 'signin' ? (
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleDismiss}
            className="min-h-[44px] px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container font-label text-label-lg cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleGoSignUp}
            className="min-h-[44px] px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-lg cursor-pointer"
          >
            Create account
          </button>
          <button
            type="button"
            onClick={handleGoSignIn}
            className="min-h-[44px] px-5 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer"
          >
            Sign in
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleResend()}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-label text-label-lg cursor-pointer"
          >
            <Mail className="w-4 h-4" aria-hidden="true" />
            <span>{busy ? 'Sending...' : 'Resend verification email'}</span>
          </button>
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
            <button
              type="button"
              onClick={handleDismiss}
              className="min-h-[42px] px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container font-label text-label-md cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRefreshVerification()}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-md cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>I&apos;ve verified — check again</span>
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};
