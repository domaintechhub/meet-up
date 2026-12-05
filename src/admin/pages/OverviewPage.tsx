import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CalendarClock,
  MapPin,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  fetchDashboardStats,
  fetchLatestActivity,
  fetchPendingReportsPreview,
  fetchSignupsLast30Days,
} from '../api/overview';
import { subscribeAdminRealtime } from '../api/realtime';
import { useAdminContext } from '../components/AdminRoute';
import type {
  AdminActivityItem,
  AdminDailySignup,
  AdminDashboardStats,
  AdminSafetyReport,
} from '../types';

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-KE', { month: 'short', day: 'numeric' });
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-KE', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const OverviewPage: React.FC = () => {
  const { isPreviewMode, onNotify } = useAdminContext();
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [signups, setSignups] = useState<AdminDailySignup[]>([]);
  const [activity, setActivity] = useState<AdminActivityItem[]>([]);
  const [pendingReports, setPendingReports] = useState<AdminSafetyReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextStats, nextSignups, nextActivity, nextReports] = await Promise.all([
        fetchDashboardStats(),
        fetchSignupsLast30Days(),
        fetchLatestActivity(),
        fetchPendingReportsPreview(),
      ]);
      setStats(nextStats);
      setSignups(nextSignups);
      setActivity(nextActivity);
      setPendingReports(nextReports);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load dashboard overview.';
      setError(msg);
      onNotify(`Error: ${msg}`, 'info');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadAll();
    const unsubscribe = subscribeAdminRealtime({
      onReportChange: () => {
        void loadAll();
      },
      onRequestChange: () => {
        void loadAll();
      },
    });
    return unsubscribe;
  }, [loadAll]);

  const maxSignup = Math.max(1, ...signups.map((d) => d.signupCount));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Operations Overview
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {isPreviewMode
              ? 'Live metrics, moderation queue, and activity synced with local browser storage.'
              : 'Live metrics, moderation queue, and recent activity across Supabase tables.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="min-h-[44px] px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container text-light-on-surface font-label text-label-md inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh metrics</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-light-error-container text-light-on-error-container border border-light-outline-variant font-body text-body-md"
        >
          {error}
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <Link
          to="/admin/neighbors"
          className="p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">Neighbors</span>
            <Users className="w-4 h-4 text-light-primary" aria-hidden="true" />
          </div>
          <div className="mt-2 font-headline text-headline-lg text-light-on-surface">
            {stats ? stats.neighborsTotal : '...'}
          </div>
          <div className="mt-1 font-mono text-mono-sm text-light-on-surface-variant">
            {stats ? `${stats.neighborsActive} active · ${stats.neighborsPaused} paused` : 'Loading'}
          </div>
        </Link>

        <Link
          to="/admin/tables"
          className="p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">Open Tables</span>
            <MapPin className="w-4 h-4 text-light-tertiary" aria-hidden="true" />
          </div>
          <div className="mt-2 font-headline text-headline-lg text-light-on-surface">
            {stats ? stats.openTablesTotal : '...'}
          </div>
          <div className="mt-1 font-mono text-mono-sm text-light-on-surface-variant">
            {stats
              ? `${stats.openTablesOpen} open · ${stats.openTablesFull} full · ${stats.openTablesCancelled} off`
              : 'Loading'}
          </div>
        </Link>

        <Link
          to="/admin/requests"
          className="p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Meetup Requests
            </span>
            <CalendarClock className="w-4 h-4 text-light-primary" aria-hidden="true" />
          </div>
          <div className="mt-2 font-headline text-headline-lg text-light-on-surface">
            {stats ? stats.meetupRequestsTotal : '...'}
          </div>
          <div className="mt-1 font-mono text-mono-sm text-light-primary">
            {stats ? `${stats.meetupRequestsPending} pending review` : 'Loading'}
          </div>
        </Link>

        <Link
          to="/admin/reports"
          className="p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Safety Reports
            </span>
            <ShieldAlert className="w-4 h-4 text-light-error" aria-hidden="true" />
          </div>
          <div className="mt-2 font-headline text-headline-lg text-light-on-surface">
            {stats ? stats.safetyReportsTotal : '...'}
          </div>
          <div className="mt-1 font-mono text-mono-sm text-light-error">
            {stats ? `${stats.safetyReportsUnresolved} unresolved` : 'Loading'}
          </div>
        </Link>

        <Link
          to="/admin/users"
          className="p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">Auth Users</span>
            <UserCheck className="w-4 h-4 text-light-tertiary" aria-hidden="true" />
          </div>
          <div className="mt-2 font-headline text-headline-lg text-light-on-surface">
            {stats ? stats.usersTotal : '...'}
          </div>
          <div className="mt-1 font-mono text-mono-sm text-light-tertiary">
            {stats
              ? isPreviewMode
                ? 'Requires Supabase Auth'
                : `${stats.signupsThisWeek} joined last 7d`
              : 'Loading'}
          </div>
        </Link>
      </div>

      {/* Secondary counts strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link
          to="/admin/rsvps"
          className="px-4 py-3 rounded-xl border border-light-outline-variant bg-light-surface-container-low flex items-center justify-between hover:bg-light-surface-container transition-colors"
        >
          <span className="font-label text-label-md text-light-on-surface-variant">Table RSVPs</span>
          <span className="font-mono text-title-md text-light-on-surface">
            {stats ? stats.tableRsvpsTotal : '...'}
          </span>
        </Link>
        <Link
          to="/admin/rsvps"
          className="px-4 py-3 rounded-xl border border-light-outline-variant bg-light-surface-container-low flex items-center justify-between hover:bg-light-surface-container transition-colors"
        >
          <span className="font-label text-label-md text-light-on-surface-variant">
            Saved Favorites
          </span>
          <span className="font-mono text-title-md text-light-on-surface">
            {stats ? stats.favoritesTotal : '...'}
          </span>
        </Link>
        <Link
          to="/admin/rsvps"
          className="px-4 py-3 rounded-xl border border-light-outline-variant bg-light-surface-container-low flex items-center justify-between hover:bg-light-surface-container transition-colors"
        >
          <span className="font-label text-label-md text-light-on-surface-variant">
            Blocked Neighbor Links
          </span>
          <span className="font-mono text-title-md text-light-on-surface">
            {stats ? stats.blockedNeighborsTotal : '...'}
          </span>
        </Link>
      </div>

      {/* Chart + Moderation Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className="lg:col-span-2 p-5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                New signups (last 30 days)
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {isPreviewMode
                  ? 'Requires connected Supabase Auth to track daily user registrations.'
                  : 'Daily auth.users registrations grouped by UTC date.'}
              </p>
            </div>
            <span className="font-mono text-mono-sm text-light-on-surface-variant">
              Peak: {maxSignup} / day
            </span>
          </div>

          <div
            className="h-44 flex items-end gap-1 pt-4 border-b border-light-outline-variant"
            role="img"
            aria-label="Daily signups over the last 30 days"
          >
            {signups.map((day) => {
              const heightPct = day.signupCount > 0 ? Math.max(10, (day.signupCount / maxSignup) * 100) : 3;
              return (
                <div
                  key={day.signupDate}
                  title={`${formatShortDate(day.signupDate)}: ${day.signupCount} signup(s)`}
                  className="flex-1 h-full flex flex-col justify-end group"
                >
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full rounded-t transition-colors ${
                      day.signupCount > 0
                        ? 'bg-light-primary group-hover:bg-light-primary-container'
                        : 'bg-light-surface-container'
                    }`}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-light-outline">
            <span>{signups[0] ? formatShortDate(signups[0].signupDate) : ''}</span>
            <span>
              {signups[Math.floor(signups.length / 2)]
                ? formatShortDate(signups[Math.floor(signups.length / 2)].signupDate)
                : ''}
            </span>
            <span>
              {signups[signups.length - 1]
                ? formatShortDate(signups[signups.length - 1].signupDate)
                : ''}
            </span>
          </div>
        </section>

        <section className="p-5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Unresolved reports
            </h2>
            <Link
              to="/admin/reports"
              className="font-label text-label-md text-light-primary hover:underline inline-flex items-center gap-1"
            >
              <span>Open queue</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          {pendingReports.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-8 text-center">
              <p className="font-body text-body-md text-light-on-surface-variant">
                No unresolved safety reports right now.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-light-outline-variant/60">
              {pendingReports.map((report) => (
                <li key={report.id} className="py-2.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-title text-body-md font-semibold text-light-on-surface truncate">
                      {report.personName}
                    </div>
                    <div className="font-body text-body-sm text-light-on-surface-variant truncate">
                      {report.reason}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full font-mono text-[11px] shrink-0 ${
                      report.status === 'submitted'
                        ? 'bg-light-error-container text-light-on-error-container'
                        : 'bg-light-surface-container text-light-primary'
                    }`}
                  >
                    {report.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Latest Activity Feed */}
      <section className="p-5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-light-primary" aria-hidden="true" />
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Latest activity feed
            </h2>
          </div>
          <Link
            to="/admin/audit-log"
            className="font-label text-label-md text-light-primary hover:underline"
          >
            View full audit log
          </Link>
        </div>

        {activity.length === 0 ? (
          <p className="py-6 text-center font-body text-body-md text-light-on-surface-variant">
            No recent events recorded yet.
          </p>
        ) : (
          <ul className="divide-y divide-light-outline-variant/60">
            {activity.map((item) => (
              <li key={item.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <Link
                    to={item.href}
                    className="font-body text-body-md font-medium text-light-on-surface hover:text-light-primary"
                  >
                    {item.title}
                  </Link>
                  <p className="font-mono text-mono-sm text-light-on-surface-variant truncate">
                    {item.subtitle}
                  </p>
                </div>
                <span className="font-mono text-mono-sm text-light-outline shrink-0">
                  {formatDateTime(item.createdAtIso)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
