import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Coffee,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { useOptionalAuth } from '../contexts/AuthContext';
import type { OpenTable } from '../data/neighbors';
import {
  isInviteCurrentlyValid,
  lookupInviteByCode,
  normalizeInviteCode,
  redeemInviteCode,
  storePendingInviteCode,
} from '../lib/invitesService';
import type { InviteCode } from '../types';
import { resetCircuitBreaker } from '../lib/supabaseResilient';

interface InvitePageProps {
  tables: OpenTable[];
  onNotify?: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

export const InvitePage: React.FC<InvitePageProps> = ({ tables, onNotify }) => {
  const { code = '' } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const auth = useOptionalAuth();
  const cleanCode = normalizeInviteCode(code);

  const [invite, setInvite] = useState<InviteCode | null>(null);
  const [loading, setLoading] = useState(true);
  const [redeeming, setRedeeming] = useState(false);
  const [redeemedMessage, setRedeemedMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const isSignedIn = Boolean(auth?.session && auth?.user);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMessage(null);
    void lookupInviteByCode(cleanCode)
      .then((found) => {
        if (cancelled) return;
        setInvite(found);
        if (found && isInviteCurrentlyValid(found)) {
          storePendingInviteCode(found.code);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setInvite(null); // error != "not found"
        setErrorMessage(err instanceof Error ? err.message : 'Could not check this invite.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [cleanCode, isSignedIn, reloadToken]);

  const linkedTable = invite?.tableId
    ? tables.find((t) => t.id === invite.tableId)
    : undefined;
  const isValid = invite ? isInviteCurrentlyValid(invite) : false;
  const isOwnInvite = Boolean(
    invite && auth?.user?.id && invite.creatorUserId === auth.user.id,
  );

  const handleJoinWithInvite = () => {
    if (invite) {
      storePendingInviteCode(invite.code);
    }
    navigate(`/signup?invite=${encodeURIComponent(cleanCode)}`);
  };

  const handleAcceptSignedIn = async () => {
    if (!invite || redeeming) return;
    setRedeeming(true);
    setErrorMessage(null);
    try {
      const res = await redeemInviteCode(invite.code, auth?.user?.id);
      const msg =
        res.status === 'already_redeemed'
          ? `You already accepted ${res.creatorName}'s invite.`
          : `Welcome! Accepted ${res.creatorName}'s invite.`;
      setRedeemedMessage(msg);
      onNotify?.(msg, 'success');
      if (res.tableId) {
        navigate(`/tables/${res.tableId}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not redeem invite.';
      setErrorMessage(msg);
      onNotify?.(msg, 'error');
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-12 md:pt-10 md:pb-16 focus:outline-none"
    >
      <div className="w-full max-w-[780px] mx-auto flex flex-col gap-6">
      <div>
        <Link
          to="/"
          className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 -ml-3 font-label text-label-lg text-light-on-surface-variant hover:text-light-primary rounded-full"
        >
          <ArrowLeft className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>Back home</span>
        </Link>
      </div>

      {loading ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-8 text-center">
          <p className="font-body text-body-md text-light-on-surface-variant">
            Checking your invitation...
          </p>
        </section>
      ) : errorMessage && !invite ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-8 text-center flex flex-col items-center gap-4">
          <AlertCircle className="w-10 h-10 text-light-error" aria-hidden="true" />
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Having trouble loading this invitation
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-md">{errorMessage}</p>
          <button
            type="button"
            onClick={() => {
              resetCircuitBreaker();
              setErrorMessage(null);
              setReloadToken((v) => v + 1);
            }}
            className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer"
          >
            Retry
          </button>
        </section>
      ) : !invite ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-8 text-center flex flex-col items-center gap-4">
          <AlertCircle className="w-10 h-10 text-light-outline" aria-hidden="true" />
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Invite link not found
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
            This invitation code may have been removed or mistyped. You can still explore open tables and neighbors across Kenya.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to="/tables"
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
            >
              <span>Explore open tables</span>
            </Link>
            <Link
              to="/browse"
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-lg"
            >
              <span>Browse neighbors</span>
            </Link>
          </div>
        </section>
      ) : (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 sm:p-8 flex flex-col gap-6 shadow-sm">
          <div className="flex flex-col gap-3">
            <span className="inline-flex items-center gap-1.5 self-start px-3 py-1 rounded-full bg-[#E4EFDC] text-[#1B4D26] font-label text-label-sm font-semibold">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Neighbor invite · {invite.code}</span>
            </span>

            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
              {invite.creatorName} invited you to ThirdPlace Kenya
            </h1>

            <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose">
              Meet friendly neighbors across Nairobi, Mombasa, Kisumu, and beyond for coffee, chai, walks, and small-group tables in public places.
            </p>
          </div>

          {(linkedTable || invite.tableTitle) && (
            <div className="rounded-xl bg-light-surface-container-low border border-[#EFE3D7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-full bg-[#E4EFDC] text-[#2E7D32] flex items-center justify-center shrink-0">
                  <Coffee className="w-5 h-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-mono text-mono-sm text-light-tertiary">
                    Open table invitation
                  </p>
                  <h2 className="font-title text-title-md text-light-on-surface">
                    {linkedTable?.placeName || invite.tableTitle}
                  </h2>
                  {linkedTable && (
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {linkedTable.title} · {linkedTable.area}, {linkedTable.city} · {linkedTable.schedule}
                    </p>
                  )}
                </div>
              </div>
              {linkedTable && (
                <Link
                  to={`/tables/${linkedTable.id}`}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-light-outline-variant bg-white text-light-on-surface hover:border-light-primary font-label text-label-md shrink-0"
                >
                  <span>View table</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              )}
            </div>
          )}

          {!isValid ? (
            <div
              role="status"
              className="rounded-lg bg-amber-50 border border-amber-300 px-4 py-3 text-amber-950 font-body text-body-sm"
            >
              This invite link has expired or reached its maximum number of uses, though you can still join ThirdPlace directly.
            </div>
          ) : null}

          {redeemedMessage && (
            <div
              role="status"
              className="rounded-lg bg-[#E4EFDC] border border-[#2E7D32]/30 px-4 py-3 flex items-center gap-2 text-[#1B4D26] font-body text-body-md"
            >
              <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{redeemedMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg bg-light-error-container/50 border border-light-error/30 px-4 py-3 text-light-error font-body text-body-sm"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-light-outline-variant">
            {isSignedIn ? (
              isOwnInvite ? (
                <Link
                  to="/me"
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
                >
                  <Award className="w-4 h-4" aria-hidden="true" />
                  <span>Manage your invites in My activity</span>
                </Link>
              ) : isValid && !redeemedMessage ? (
                <button
                  type="button"
                  disabled={redeeming}
                  onClick={() => void handleAcceptSignedIn()}
                  className="min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-label text-label-lg cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  <span>{redeeming ? 'Accepting...' : 'Accept invite & continue'}</span>
                </button>
              ) : (
                <Link
                  to={linkedTable ? `/tables/${linkedTable.id}` : '/browse'}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
                >
                  <span>{linkedTable ? 'Open invited table' : 'Browse neighbors'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              )
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleJoinWithInvite}
                  className="min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  <span>Join ThirdPlace with this invite</span>
                </button>
                <Link
                  to={`/login?invite=${encodeURIComponent(cleanCode)}`}
                  className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container font-label text-label-lg"
                >
                  Sign in to accept
                </Link>
              </>
            )}
          </div>
        </section>
      )}
      </div>
    </main>
  );
};
