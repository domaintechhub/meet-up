import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  Clock,
  Compass,
  Download,
  Mail,
  MapPin,
  Moon,
  Save,
  UserMinus,
  Users,
} from 'lucide-react';
import { useT } from '../contexts/AppPreferencesContext';
import { useOptionalAuth } from '../contexts/AuthContext';
import { CITY_GUIDES } from '../data/menuPages';
import { useRetentionData } from '../hooks/useRetention';
import { formatHourLabel, isWithinQuietHours } from '../lib/retentionService';
import { STORAGE_KEYS } from '../lib/storageKeys';
import type { DigestFrequency, NotificationPreferences } from '../types';

interface SettingsPageProps {
  onNotify?: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, hour) => ({
  value: hour,
  label: formatHourLabel(hour),
}));

export const SettingsPage: React.FC<SettingsPageProps> = ({ onNotify }) => {
  const t = useT();
  const auth = useOptionalAuth();
  const {
    notifications,
    unreadCount,
    prefs,
    follows,
    loading,
    markRead,
    markAllRead,
    updatePrefs,
    toggleFollowTarget,
  } = useRetentionData(auth?.user?.id);

  const isDirtyRef = useRef(false);
  const [draft, setDraft] = useState<NotificationPreferences>(prefs);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isDirtyRef.current) {
      setDraft((current) => (isDirtyRef.current ? current : prefs));
    }
  }, [prefs]);

  const updateDraft = (
    updater: (prev: NotificationPreferences) => NotificationPreferences,
  ) => {
    isDirtyRef.current = true;
    setDraft(updater);
  };

  const quietNow = useMemo(() => isWithinQuietHours(draft), [draft]);
  const followedNeighborhoods = useMemo(
    () => follows.filter((f) => f.targetType === 'neighborhood'),
    [follows],
  );
  const followedHosts = useMemo(
    () => follows.filter((f) => f.targetType === 'host'),
    [follows],
  );

  const isSignedIn = Boolean(auth?.user);
  const [deletionRequested, setDeletionRequested] = useState(false);

  const handleExportData = () => {
    try {
      const payload: Record<string, unknown> = {
        exportedAt: new Date().toISOString(),
        accountEmail: auth?.user?.email ?? null,
        notificationPreferences: draft,
        follows,
        notifications,
        localStorageSnapshot: Object.entries(STORAGE_KEYS).reduce<Record<string, unknown>>(
          (acc, [name, key]) => {
            try {
              const raw = window.localStorage.getItem(key);
              if (raw !== null) acc[name] = raw;
            } catch {
              // ignore storage errors
            }
            return acc;
          },
          {},
        ),
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `thirdplace-kenya-data-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify?.('Your data export has been downloaded.', 'success');
    } catch {
      onNotify?.('Could not export your data right now.', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn || saving) return;
    setSaving(true);
    try {
      const saved = await updatePrefs(draft);
      isDirtyRef.current = false;
      setDraft(saved);
      onNotify?.('Notification settings saved.', 'success');
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'Could not save notification preferences.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-12 md:pt-10 md:pb-16 flex flex-col gap-8 focus:outline-none"
    >
      <header className="flex flex-col gap-1.5 max-w-2xl">
        <p className="font-mono text-mono-sm text-light-tertiary">Preferences &amp; Alerts</p>
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
          {t('retention.settingsTitle')}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
          Control how you hear about open table waitlists, weekly neighborhood digests, and quiet hours in Nairobi time (EAT, UTC+3).
        </p>
      </header>

      {!isSignedIn && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="font-body text-body-sm text-amber-950">
            <strong>Preview mode:</strong> Sign in to save notification preferences, turn on email alerts, or manage your account data.
          </p>
          <Link
            to="/login"
            className="min-h-[40px] inline-flex items-center justify-center px-4 py-1.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-md shrink-0"
          >
            Sign in
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 flex flex-col gap-6">
          <form
            onSubmit={handleSave}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-5 sm:p-6 flex flex-col gap-6"
          >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-title text-title-lg text-light-on-surface">
              Delivery channels &amp; digest
            </h2>
            {quietNow && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-300 font-label text-label-sm">
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Quiet hours active now</span>
              </span>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <label className="flex items-start justify-between gap-4 p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-low cursor-pointer">
              <span className="flex items-start gap-3">
                <Bell className="w-5 h-5 text-light-primary mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  <span className="block font-title text-title-sm text-light-on-surface">
                    In-app notifications
                  </span>
                  <span className="block font-body text-body-sm text-light-on-surface-variant">
                    Instant alerts in the notification bell for 12-hour waitlist seat openings and meetup updates.
                  </span>
                </span>
              </span>
              <span className="relative inline-flex items-center justify-center w-11 h-11 -mr-2 -my-2 shrink-0">
                <input
                  type="checkbox"
                  checked={draft.inAppEnabled}
                  onChange={(e) => updateDraft((prev) => ({ ...prev, inAppEnabled: e.target.checked }))}
                  className="peer absolute inset-0 w-11 h-11 opacity-0 cursor-pointer"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none w-5 h-5 rounded border border-light-outline bg-white flex items-center justify-center transition-colors peer-checked:bg-[#16361D] peer-checked:border-[#16361D] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#16361D]"
                >
                  {draft.inAppEnabled && (
                    <svg viewBox="0 0 12 10" className="w-3 h-3 text-white fill-none stroke-current stroke-2">
                      <path d="M1 5l3.2 3.2L11 1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </span>
              </span>
            </label>

            <label className="flex items-start justify-between gap-4 p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-low cursor-pointer">
              <span className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-light-primary mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  <span className="block font-title text-title-sm text-light-on-surface">
                    Email notifications &amp; digests
                  </span>
                  <span className="block font-body text-body-sm text-light-on-surface-variant">
                    Receive meetup request updates and curated neighborhood tables outside quiet hours.
                  </span>
                </span>
              </span>
              <span className="relative inline-flex items-center justify-center w-11 h-11 -mr-2 -my-2 shrink-0">
                <input
                  type="checkbox"
                  checked={draft.emailEnabled}
                  disabled={!isSignedIn}
                  onChange={(e) => updateDraft((prev) => ({ ...prev, emailEnabled: e.target.checked }))}
                  className="peer absolute inset-0 w-11 h-11 opacity-0 cursor-pointer disabled:cursor-not-allowed"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none w-5 h-5 rounded border border-light-outline bg-white flex items-center justify-center transition-colors peer-checked:bg-[#16361D] peer-checked:border-[#16361D] peer-disabled:opacity-50 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#16361D]"
                >
                  {draft.emailEnabled && (
                    <svg viewBox="0 0 12 10" className="w-3 h-3 text-white fill-none stroke-current stroke-2">
                      <path d="M1 5l3.2 3.2L11 1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </span>
              </span>
            </label>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-label text-label-md text-light-on-surface">
              Neighborhood digest cadence
            </span>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Digest frequency">
              {(
                [
                  { id: 'weekly', label: 'Weekly' },
                  { id: 'daily', label: 'Daily' },
                  { id: 'off', label: 'Off' },
                ] as ReadonlyArray<{ id: DigestFrequency; label: string }>
              ).map((opt) => {
                const selected = draft.digestFrequency === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => updateDraft((prev) => ({ ...prev, digestFrequency: opt.id }))}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border font-label text-label-md transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#16361D] text-white border-[#16361D]'
                        : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:border-light-primary'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-2 border-t border-light-outline-variant">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-light-primary" aria-hidden="true" />
              <span className="font-label text-label-md text-light-on-surface">
                Quiet hours (Nairobi EAT · UTC+3)
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Emails pause during this window so evening plans and digests never wake you up.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Quiet hours start
                </span>
                <select
                  aria-label="Quiet hours start"
                  value={draft.quietHoursStart}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      quietHoursStart: Number.parseInt(e.target.value, 10),
                    }))
                  }
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface"
                >
                  {HOUR_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Quiet hours end
                </span>
                <select
                  aria-label="Quiet hours end"
                  value={draft.quietHoursEnd}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      quietHoursEnd: Number.parseInt(e.target.value, 10),
                    }))
                  }
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface"
                >
                  {HOUR_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end">
            <button
              type="submit"
              disabled={!isSignedIn || saving}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 disabled:cursor-not-allowed font-label text-label-lg cursor-pointer"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? 'Saving...' : isSignedIn ? t('retention.savePreferences') : 'Sign in to save'}</span>
            </button>
          </div>
          </form>
        </div>

        <section
          aria-label="Followed neighborhoods and hosts"
          className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-5 sm:p-6 flex flex-col gap-5"
        >
          <div>
            <h2 className="font-title text-title-lg text-light-on-surface">
              Neighborhoods &amp; hosts you follow
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              Following a neighborhood or host prioritizes their hangouts on your Home feed and digest.
            </p>
          </div>

          <div className="flex flex-col gap-2.5">
            <h3 className="font-mono text-[12px] uppercase tracking-wider text-light-outline inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
              <span>Neighborhoods ({followedNeighborhoods.length})</span>
            </h3>
            {followedNeighborhoods.length === 0 ? (
              <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-3.5 flex flex-col gap-2">
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Not following any neighborhoods yet. Quick follow a chapter:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {CITY_GUIDES.slice(0, 4).map((guide) => (
                    <button
                      key={guide.slug}
                      type="button"
                      onClick={() => void toggleFollowTarget('neighborhood', guide.neighborhood)}
                      className="min-h-[44px] px-3.5 py-2 rounded-full border border-light-outline-variant bg-white hover:border-light-primary font-label text-label-sm text-light-on-surface cursor-pointer"
                    >
                      + {guide.neighborhood}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {followedNeighborhoods.map((f) => (
                  <li
                    key={f.id}
                    className="inline-flex items-center gap-2 pl-3 pr-1.5 py-1 rounded-full bg-[#E4EFDC] text-[#1B4D26] border border-[#C6DAB6] font-label text-label-sm"
                  >
                    <Link
                      to={`/browse?neighborhood=${encodeURIComponent(f.targetValue)}`}
                      className="hover:underline"
                    >
                      {f.targetValue}
                    </Link>
                    <button
                      type="button"
                      onClick={() => void toggleFollowTarget('neighborhood', f.targetValue)}
                      aria-label={`Unfollow ${f.targetValue}`}
                      className="w-11 h-11 -my-2 -mr-2 rounded-full hover:bg-black/10 inline-flex items-center justify-center cursor-pointer"
                    >
                      <UserMinus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-col gap-2.5 pt-2 border-t border-light-outline-variant">
            <h3 className="font-mono text-[12px] uppercase tracking-wider text-light-outline inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-light-tertiary" aria-hidden="true" />
              <span>Hosts &amp; neighbors ({followedHosts.length})</span>
            </h3>
            {followedHosts.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Tap &ldquo;{t('retention.followHost')}&rdquo; on any neighbor card or open table page to see them here.
              </p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {followedHosts.map((f) => (
                  <li
                    key={f.id}
                    className="inline-flex items-center gap-2 pl-3 pr-1.5 py-1 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-sm"
                  >
                    <span>{f.targetValue}</span>
                    <button
                      type="button"
                      onClick={() => void toggleFollowTarget('host', f.targetValue)}
                      aria-label={`Unfollow ${f.targetValue}`}
                      className="w-11 h-11 -my-2 -mr-2 rounded-full hover:bg-black/10 inline-flex items-center justify-center cursor-pointer"
                    >
                      <UserMinus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Link
            to="/cities"
            className="min-h-[44px] inline-flex items-center gap-2 font-label text-label-md text-light-primary hover:underline underline-offset-4"
          >
            <Compass className="w-4 h-4" aria-hidden="true" />
            <span>Explore city chapters</span>
          </Link>
        </section>
      </div>

      <section
        aria-label={t('retention.notifications')}
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-5 sm:p-6 flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-light-primary" aria-hidden="true" />
            <h2 className="font-title text-title-lg text-light-on-surface">
              {t('retention.notifications')}
            </h2>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-light-primary text-light-on-primary font-mono text-[12px] tabular-nums">
                {unreadCount} unread
              </span>
            )}
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllRead()}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container font-label text-label-md text-light-on-surface cursor-pointer"
            >
              <CheckCheck className="w-4 h-4 text-light-primary" aria-hidden="true" />
              <span>{t('retention.markAllRead')}</span>
            </button>
          )}
        </div>

        {loading && notifications.length === 0 ? (
          <p className="font-body text-body-md text-light-on-surface-variant py-6 text-center">
            Loading notifications...
          </p>
        ) : notifications.length === 0 ? (
          <p className="font-body text-body-md text-light-on-surface-variant py-6 text-center">
            {t('retention.noNotifications')}
          </p>
        ) : (
          <ul className="divide-y divide-light-outline-variant">
            {notifications.map((item) => {
              const isUnread = !item.readAtIso;
              return (
                <li
                  key={item.id}
                  className={`py-3.5 px-3 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isUnread ? 'bg-[#F4F8F0]' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {isUnread && (
                        <span
                          className="w-2 h-2 rounded-full bg-light-primary shrink-0"
                          aria-label="Unread"
                        />
                      )}
                      <p className="font-title text-title-sm text-light-on-surface">{item.title}</p>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                      {item.body}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.linkUrl && (
                      <Link
                        to={item.linkUrl}
                        onClick={() => {
                          if (isUnread) void markRead(item.id);
                        }}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-3 py-1.5 rounded-md border border-light-outline-variant bg-white hover:border-light-primary font-label text-label-sm text-light-primary"
                      >
                        Open
                      </Link>
                    )}
                    {isUnread && (
                      <button
                        type="button"
                        onClick={() => void markRead(item.id)}
                        className="min-h-[44px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-white hover:bg-light-surface-container font-label text-label-sm text-light-on-surface cursor-pointer"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section
        aria-label="Your data and account controls"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-5 sm:p-6 flex flex-col gap-4"
      >
        <div className="flex flex-col gap-1">
          <h2 className="font-title text-title-lg text-light-on-surface">
            Your data &amp; account deletion
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Under Kenya&rsquo;s Data Protection Act, 2019, you can export a copy of your data or request permanent deletion of your account and profile records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportData}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low hover:border-light-primary font-label text-label-md text-light-on-surface cursor-pointer"
          >
            <Download className="w-4 h-4 text-light-primary" aria-hidden="true" />
            <span>Export my data (JSON)</span>
          </button>

          <a
            href={`mailto:thirdplacecoffeeke@gmail.com?subject=${encodeURIComponent(
              'Account Deletion Request: ThirdPlace Kenya',
            )}&body=${encodeURIComponent(
              `Please permanently delete my ThirdPlace Kenya account and associated records.\nAccount email: ${auth?.user?.email ?? '(not signed in)'}`,
            )}`}
            onClick={() => setDeletionRequested(true)}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-md border border-light-error/40 bg-light-surface-container-lowest hover:bg-light-error-container/40 font-label text-label-md text-light-error transition-colors"
          >
            <Mail className="w-4 h-4" aria-hidden="true" />
            <span>Email us to delete account</span>
          </a>
        </div>

        <p className="font-body text-body-sm text-light-on-surface-variant">
          You can remove your public neighbor card immediately in{' '}
          <Link to="/me" className="underline text-light-primary">
            My activity
          </Link>
          . Full account deletion requests sent to{' '}
          <a
            href="mailto:thirdplacecoffeeke@gmail.com"
            className="underline font-medium text-light-on-surface"
          >
            thirdplacecoffeeke@gmail.com
          </a>{' '}
          are processed within 14 calendar days.
          {deletionRequested ? ' Your email draft has been opened.' : ''}
        </p>
      </section>
    </main>
  );
};
