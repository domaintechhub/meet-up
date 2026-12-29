import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Mail,
  PauseCircle,
  Pencil,
  PlayCircle,
  PlusCircle,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react';
import { useT } from '../contexts/AppPreferencesContext';
import { useOptionalAuth } from '../contexts/AuthContext';
import { useIsMobile } from '../hooks/useIsMobile';
import { compressProfilePhoto } from '../lib/imageUpload';
import { getProfileInitials } from '../lib/profile';
import {
  loadProfileExtras,
  saveProfileExtras,
  type ProfileExtras,
} from '../lib/profileDetails';
import { supabase } from '../supabaseClient';
import type { Neighbor } from '../types';
import { ConfirmActionModal } from './ConfirmActionModal';
import { MobileEditProfileSheet } from './MobileEditProfileSheet';

const MOBILE_INTEREST_OPTIONS = [
  { id: 'Coffee & chai', label: 'Coffee & chai' },
  { id: 'Nature walks', label: 'Nature walks' },
  { id: 'Board games & Bao', label: 'Board games & Bao' },
  { id: 'Co-working', label: 'Co-working' },
  { id: 'Books & film', label: 'Books & film' },
  { id: 'Sketching', label: 'Sketching' },
];

interface ProfilePageProps {
  neighbors: Neighbor[];
  onRenameOwnPosts?: (name: string) => Promise<boolean> | boolean | void;
  onTogglePauseOwnPost?: (person: Neighbor) => Promise<boolean> | boolean | void;
  onDeleteOwnPost: (personId: string) => Promise<boolean> | boolean | void;
  onNotify?: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  neighbors,
  onRenameOwnPosts,
  onTogglePauseOwnPost,
  onDeleteOwnPost,
  onNotify,
}) => {
  const navigate = useNavigate();
  const t = useT();
  const isMobile = useIsMobile();
  const auth = useOptionalAuth();
  const user = auth?.user ?? null;
  const ownPosts = useMemo(() => neighbors.filter((n) => n.isOwnPost), [neighbors]);
  const profileScopeId = ownPosts[0]?.id || user?.id || 'local';
  const [profileExtras, setProfileExtras] = useState<ProfileExtras>(() =>
    loadProfileExtras(profileScopeId),
  );
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | undefined>(undefined);

  useEffect(() => {
    setProfileExtras(loadProfileExtras(profileScopeId));
  }, [profileScopeId]);

  const metadataName =
    typeof user?.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name.trim()
      : '';
  const fallbackName =
    metadataName ||
    ownPosts[0]?.name ||
    user?.email?.split('@')[0] ||
    'ThirdPlace member';

  const [name, setName] = useState(fallbackName);
  const [nameDirty, setNameDirty] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameSaved, setNameSaved] = useState(false);

  const [busyCardId, setBusyCardId] = useState<string | null>(null);
  const [avatarErrored, setAvatarErrored] = useState(false);
  const [cardError, setCardError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Neighbor | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!nameDirty) setName(fallbackName);
  }, [fallbackName, nameDirty]);

  useEffect(() => {
    setAvatarErrored(false);
  }, [ownPosts[0]?.avatarUrl]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingName) return;

    const trimmed = name.trim();
    if (!trimmed) {
      setNameError('Please enter your display name.');
      setNameSaved(false);
      return;
    }
    if (trimmed.length > 80) {
      setNameError('Display name must be 80 characters or fewer.');
      setNameSaved(false);
      return;
    }
    if (!supabase) {
      setNameError('Profile editing is currently unavailable. Please try again later.');
      setNameSaved(false);
      return;
    }

    setNameError(null);
    setNameSaved(false);
    setSavingName(true);
    try {
      const { error } = await supabase.auth.updateUser({
        data: { full_name: trimmed },
      });
      if (error) {
        setNameError(error.message);
        return;
      }

      const renamed = onRenameOwnPosts ? await onRenameOwnPosts(trimmed) : true;
      if (renamed === false) {
        setNameError(
          'Your account name was saved, but your public profile card could not be updated. Try editing the card below.',
        );
        return;
      }

      setName(trimmed);
      setNameDirty(false);
      setNameSaved(true);
      onNotify?.('Profile name updated.', 'success');
    } catch (err) {
      setNameError(err instanceof Error ? err.message : 'Could not update your profile name.');
    } finally {
      setSavingName(false);
    }
  };

  const handleTogglePause = async (post: Neighbor) => {
    if (!onTogglePauseOwnPost || busyCardId) return;
    setBusyCardId(post.id);
    setCardError(null);
    try {
      const ok = await onTogglePauseOwnPost(post);
      if (ok === false) {
        setCardError('Could not update your profile card right now. Please try again.');
      }
    } catch (err) {
      setCardError(
        err instanceof Error ? err.message : 'Could not update your profile card right now.',
      );
    } finally {
      setBusyCardId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const ok = await onDeleteOwnPost(deleteTarget.id);
      if (ok === false) {
        setDeleteError('Could not delete your profile card right now. Please try again.');
        return;
      }
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Could not delete your profile card.');
    } finally {
      setDeleting(false);
    }
  };

  const initials = getProfileInitials(name || fallbackName);

  const updateExtras = (next: ProfileExtras) => {
    setProfileExtras(next);
    saveProfileExtras(profileScopeId, next);
    if (user?.id && user.id !== profileScopeId) {
      saveProfileExtras(user.id, next);
    }
  };

  const handleMobilePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsCompressingPhoto(true);
    setPhotoError(undefined);
    try {
      const compressed = await compressProfilePhoto(file, 800);
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read photo file.'));
        reader.readAsDataURL(compressed);
      });
      updateExtras({ ...profileExtras, avatarDataUrl: dataUrl });
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      setIsCompressingPhoto(false);
      e.target.value = '';
    }
  };

  const mobileBio = profileExtras.bioOverride ?? ownPosts[0]?.cardBio ?? '';
  const mobileInterests =
    profileExtras.interestsOverride ?? ownPosts[0]?.tags ?? ownPosts[0]?.detailInterests ?? [];
  const mobileAvatarUrl = profileExtras.avatarDataUrl || ownPosts[0]?.avatarUrl;
  const mobileNeighborhood =
    profileExtras.prompts.whereILive || ownPosts[0]?.neighborhood || '';

  if (isMobile) {
    return (
      <>
        <MobileEditProfileSheet
          title="Edit Profile"
          displayName={name || fallbackName}
          initials={initials}
          avatarUrl={mobileAvatarUrl}
          isCompressingPhoto={isCompressingPhoto}
          photoError={photoError}
          onPhotoChange={handleMobilePhotoChange}
          onRemovePhoto={
            profileExtras.avatarDataUrl
              ? () => updateExtras({ ...profileExtras, avatarDataUrl: undefined })
              : undefined
          }
          neighborhood={mobileNeighborhood}
          onNeighborhoodChange={(value) =>
            updateExtras({
              ...profileExtras,
              prompts: { ...profileExtras.prompts, whereILive: value },
            })
          }
          bio={mobileBio}
          onBioChange={(value) => updateExtras({ ...profileExtras, bioOverride: value })}
          selectedInterests={mobileInterests}
          interestOptions={MOBILE_INTEREST_OPTIONS}
          onToggleInterest={(interestId) => {
            const next = mobileInterests.includes(interestId)
              ? mobileInterests.filter((item) => item !== interestId)
              : [...mobileInterests, interestId];
            updateExtras({ ...profileExtras, interestsOverride: next });
          }}
          extras={profileExtras}
          onUpdateExtras={updateExtras}
          cardDetails={{
            showCardFields: true,
            name,
            onNameChange: (value) => {
              setName(value);
              setNameDirty(true);
              setNameSaved(false);
              if (nameError) setNameError(null);
            },
          }}
          errorMessage={nameError || cardError}
          statusMessage={nameSaved ? 'Your profile is saved.' : null}
          saving={savingName}
          doneLabel="Done"
          onDone={() => {
            saveProfileExtras(profileScopeId, profileExtras);
            if (nameDirty && supabase) {
              void handleSaveName({ preventDefault: () => {} } as React.FormEvent);
            } else {
              onNotify?.('Profile saved.', 'success');
              navigate('/me');
            }
          }}
          onClose={() => navigate('/me')}
          footerExtras={
            <section className="flex flex-col gap-3">
              <h2 className="font-title text-[18px] font-semibold text-[#222222]">
                Account &amp; card
              </h2>
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/settings"
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl border border-[#D4D4D0] bg-white font-title text-[14px] text-[#222222]"
                >
                  <ShieldCheck className="w-4 h-4 text-[#1B4D26]" aria-hidden="true" />
                  <span>Settings</span>
                </Link>
                {ownPosts[0] ? (
                  <>
                    <Link
                      to={`/post?edit=${encodeURIComponent(ownPosts[0].id)}`}
                      className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl border border-[#D4D4D0] bg-white font-title text-[14px] text-[#222222]"
                    >
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                      <span>Edit card schedule</span>
                    </Link>
                    {onTogglePauseOwnPost && (
                      <button
                        type="button"
                        disabled={busyCardId === ownPosts[0].id}
                        onClick={() => void handleTogglePause(ownPosts[0])}
                        className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl border border-[#D4D4D0] bg-white font-title text-[14px] text-[#222222] cursor-pointer"
                      >
                        {ownPosts[0].status === 'paused' ? (
                          <PlayCircle className="w-4 h-4 text-[#1B4D26]" aria-hidden="true" />
                        ) : (
                          <PauseCircle className="w-4 h-4 text-[#1B4D26]" aria-hidden="true" />
                        )}
                        <span>{ownPosts[0].status === 'paused' ? 'Resume' : 'Pause'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(ownPosts[0]);
                      }}
                      className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl border border-[#FFDAD6] bg-white font-title text-[14px] text-[#BA1A1A] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      <span>Delete profile</span>
                    </button>
                  </>
                ) : (
                  <Link
                    to="/post"
                    className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl border border-[#D4D4D0] bg-white font-title text-[14px] text-[#222222]"
                  >
                    <PlusCircle className="w-4 h-4 text-[#1B4D26]" aria-hidden="true" />
                    <span>Create profile card</span>
                  </Link>
                )}
              </div>
            </section>
          }
        />

        <ConfirmActionModal
          isOpen={Boolean(deleteTarget)}
          onClose={() => {
            if (!deleting) {
              setDeleteTarget(null);
              setDeleteError(null);
            }
          }}
          onConfirm={handleConfirmDelete}
          title="Delete this profile card?"
          description={
            deleteTarget
              ? `This removes ${deleteTarget.name}'s public card from the directory and politely closes open requests tied to it. Your account stays active.`
              : ''
          }
          confirmLabel="Delete card"
          busy={deleting}
          errorMessage={deleteError}
        />
      </>
    );
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-12 md:pt-10 md:pb-16 flex flex-col gap-8 focus:outline-none"
    >
      <header className="flex flex-col gap-2 max-w-2xl">
        <Link
          to="/me"
          className="inline-flex items-center gap-1.5 self-start min-h-[36px] font-label text-label-md text-light-primary hover:underline underline-offset-4"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t('profile.backToActivity')}</span>
        </Link>
        <p className="font-mono text-mono-sm text-light-tertiary">{t('profile.kicker')}</p>
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
          {t('profile.title')}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
          {t('profile.subtitle')}
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-label="Account details"
          className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-5 sm:p-6 flex flex-col gap-5"
        >
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-[#E4EFDC] text-[#1B4D26] border border-[#C6DAB6] flex items-center justify-center overflow-hidden shrink-0">
              {ownPosts[0]?.avatarUrl && !avatarErrored ? (
                <img
                  src={ownPosts[0].avatarUrl}
                  alt=""
                  width={64}
                  height={64}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarErrored(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-title text-title-lg">{initials}</span>
              )}
            </div>
            <div className="min-w-0">
              <h2 className="font-title text-title-lg text-light-on-surface truncate">
                {name || fallbackName}
              </h2>
              {user?.email && (
                <p className="font-body text-body-sm text-light-on-surface-variant inline-flex items-center gap-1.5 mt-0.5 break-all">
                  <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{user.email}</span>
                </p>
              )}
            </div>
          </div>

          <form onSubmit={handleSaveName} noValidate className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="profile-display-name"
                className="font-label text-label-md text-light-on-surface"
              >
                Display name
              </label>
              <input
                id="profile-display-name"
                type="text"
                autoComplete="name"
                maxLength={80}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setNameDirty(true);
                  setNameSaved(false);
                  if (nameError) setNameError(null);
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none"
              />
              <p className="font-body text-body-sm text-light-on-surface-variant">
                This updates your account name and the name on your neighbor card.
              </p>
            </div>

            {nameError && (
              <p
                role="alert"
                className="rounded-md bg-light-error-container/50 border border-light-error/40 px-3 py-2 font-body text-body-sm text-light-error flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{nameError}</span>
              </p>
            )}
            {nameSaved && (
              <p
                role="status"
                className="rounded-md bg-[#F2F7EE] border border-[#C6DAB6] px-3 py-2 font-body text-body-sm text-[#1B4D26] flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Your profile name is saved.</span>
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={savingName}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-label text-label-lg cursor-pointer"
              >
                <UserRound className="w-4 h-4" aria-hidden="true" />
                <span>{savingName ? 'Saving...' : 'Save name'}</span>
              </button>
              <Link
                to="/settings"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:border-light-primary font-label text-label-md"
              >
                <ShieldCheck className="w-4 h-4 text-light-primary" aria-hidden="true" />
                <span>Settings</span>
              </Link>
            </div>
          </form>
        </section>

        <section
          aria-label="Public profile cards"
          className="lg:col-span-7 flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-title text-title-lg text-light-on-surface">
                Public neighbor card
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                This is the profile other neighbors see in Browse and on your meetup requests.
              </p>
            </div>
            {ownPosts.length > 0 && (
              <Link
                to="/post"
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary font-label text-label-md text-light-on-surface"
              >
                <PlusCircle className="w-4 h-4 text-light-primary" aria-hidden="true" />
                <span>New card</span>
              </Link>
            )}
          </div>

          {cardError && (
            <p
              role="alert"
              className="rounded-md bg-light-error-container/50 border border-light-error/40 px-3 py-2 font-body text-body-sm text-light-error flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{cardError}</span>
            </p>
          )}

          {ownPosts.length === 0 ? (
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-2xl p-8 text-center flex flex-col items-center gap-3">
              <UserRound className="w-9 h-9 text-light-outline" aria-hidden="true" />
              <h3 className="font-title text-title-lg text-light-on-surface">
                You don&rsquo;t have a public profile card yet
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Create a card to share when you are free for coffee, chai, walks, or board games.
                You can edit, pause, or delete it here anytime.
              </p>
              <Link
                to="/post"
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
              >
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
                <span>Create profile card</span>
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {ownPosts.map((post) => {
                const isPaused = post.status === 'paused';
                const isBusy = busyCardId === post.id;
                return (
                  <article
                    key={post.id}
                    className={`bg-light-surface-container-lowest border rounded-2xl p-5 flex flex-col gap-4 ${
                      isPaused
                        ? 'border-dashed border-light-outline'
                        : 'border-light-outline-variant'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-title text-title-lg text-light-on-surface break-words">
                          {post.name}
                        </h3>
                        <p className="font-mono text-mono-sm text-light-tertiary mt-0.5">
                          {post.neighborhood} · {post.nextTime}
                        </p>
                      </div>
                      <span
                        className={`font-label text-label-sm px-2.5 py-1 rounded-full shrink-0 ${
                          isPaused
                            ? 'bg-amber-50 text-amber-900 border border-amber-300'
                            : 'bg-light-surface-container-low text-light-tertiary border border-light-tertiary/30'
                        }`}
                      >
                        {isPaused ? 'Paused' : 'Active'}
                      </span>
                    </div>

                    <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                      {post.cardBio}
                    </p>

                    {isPaused && (
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Hidden from the public directory until you resume it.
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-outline-variant">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/people/${post.id}`}
                          className="min-h-[40px] inline-flex items-center px-3 py-1.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md"
                        >
                          View card
                        </Link>
                        <Link
                          to={`/post?edit=${encodeURIComponent(post.id)}`}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </Link>
                        {onTogglePauseOwnPost && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleTogglePause(post)}
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container disabled:opacity-60 font-label text-label-md cursor-pointer"
                          >
                            {isPaused ? (
                              <PlayCircle
                                className="w-4 h-4 text-light-tertiary"
                                aria-hidden="true"
                              />
                            ) : (
                              <PauseCircle
                                className="w-4 h-4 text-light-primary"
                                aria-hidden="true"
                              />
                            )}
                            <span>
                              {isBusy ? 'Saving...' : isPaused ? 'Resume' : 'Pause'}
                            </span>
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget(post);
                        }}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-light-error hover:bg-light-surface-container-low font-label text-label-md cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                        <span>Delete profile</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-title text-title-sm text-light-on-surface">
                Need to delete your whole account?
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Account removal is handled by support after verifying your email.
              </p>
            </div>
            <Link
              to="/contact"
              className="min-h-[40px] inline-flex items-center justify-center px-4 py-2 rounded-md border border-light-outline-variant bg-white hover:border-light-primary font-label text-label-md text-light-primary shrink-0"
            >
              Contact support
            </Link>
          </div>
        </section>
      </div>

      <ConfirmActionModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        onConfirm={handleConfirmDelete}
        title="Delete this profile card?"
        description={
          deleteTarget
            ? `This removes ${deleteTarget.name}'s public card from the directory and politely closes open requests tied to it. Your account stays active.`
            : ''
        }
        confirmLabel="Delete card"
        busy={deleting}
        errorMessage={deleteError}
      />
    </main>
  );
};
