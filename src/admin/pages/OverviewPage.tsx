import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bell,
  CalendarClock,
  Clock,
  Download,
  Heart,
  MapPin,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Ticket,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { logCsvExportAdmin } from '../api/auditLog';
import {
  fetchDashboardInsights,
  fetchDashboardStats,
  fetchLatestActivity,
  fetchPendingReportsPreview,
  fetchRetentionMetrics,
  fetchSignupsLast30Days,
} from '../api/overview';
import { subscribeAdminRealtime } from '../api/realtime';
import { useAdminContext } from '../components/AdminRoute';
import { exportRowsToCsv } from '../mappers';
import type {
  AdminActivityItem,
  AdminDailySignup,
  AdminDashboardInsights,
  AdminDashboardStats,
  AdminRetentionMetrics,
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

function formatKes(amount: number): string {
  return amount > 0 ? `KES ${amount.toLocaleString('en-KE')}` : 'Free entry';
}

export const OverviewPage: React.FC = () => {
  const { isPreviewMode, onNotify } = useAdminContext();
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [insights, setInsights] = useState<AdminDashboardInsights | null>(null);
  const [retention, setRetention] = useState<AdminRetentionMetrics | null>(null);
  const [signups, setSignups] = useState<AdminDailySignup[]>([]);
  const [activity, setActivity] = useState<AdminActivityItem[]>([]);
  const [pendingReports, setPendingReports] = useState<AdminSafetyReport[]>([]);
  const [chartMode, setChartMode] = useState<'activity' | 'signups'>(
    isPreviewMode ? 'activity' : 'signups',
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [
        nextStats,
        nextInsights,
        nextSignups,
        nextActivity,
        nextReports,
        nextRetention,
      ] = await Promise.all([
        fetchDashboardStats(),
        fetchDashboardInsights(),
        fetchSignupsLast30Days(),
        fetchLatestActivity(),
        fetchPendingReportsPreview(),
        fetchRetentionMetrics(),
      ]);
      setStats(nextStats);
      setInsights(nextInsights);
      setSignups(nextSignups);
      setActivity(nextActivity);
      setPendingReports(nextReports);
      setRetention(nextRetention);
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
      onDirectoryChange: () => {
        void loadAll();
      },
    });
    return unsubscribe;
  }, [loadAll]);

  const activeSeries =
    chartMode === 'activity' ? (insights?.activityLast30Days ?? []) : signups;
  const maxChartValue = Math.max(1, ...activeSeries.map((d) => d.signupCount));
  const totalChartValue = activeSeries.reduce((sum, d) => sum + d.signupCount, 0);

  const maxTopicCount = Math.max(
    1,
    ...(insights?.topicCounts.map((t) => t.count) ?? [1]),
  );

  const handleExportSummary = () => {
    if (!stats) return;
    const summaryRows = [
      { metric: 'Neighbors total', value: stats.neighborsTotal },
      { metric: 'Neighbors active', value: stats.neighborsActive },
      { metric: 'Neighbors paused', value: stats.neighborsPaused },
      { metric: 'Neighbors free today', value: stats.neighborsFreeToday },
      { metric: 'Open tables total', value: stats.openTablesTotal },
      { metric: 'Open tables open', value: stats.openTablesOpen },
      { metric: 'Open tables full', value: stats.openTablesFull },
      { metric: 'Open tables cancelled', value: stats.openTablesCancelled },
      { metric: 'Meetup requests total', value: stats.meetupRequestsTotal },
      { metric: 'Meetup requests pending', value: stats.meetupRequestsPending },
      { metric: 'Meetup requests accepted', value: stats.meetupRequestsAccepted },
      { metric: 'Table RSVPs total', value: stats.tableRsvpsTotal },
      { metric: 'Table RSVPs joined', value: stats.rsvpsJoined },
      { metric: 'Table RSVPs waitlisted', value: stats.rsvpsWaitlist },
      { metric: 'Saved favorites total', value: stats.favoritesTotal },
      { metric: 'Liked neighbors', value: stats.favoritesPeople },
      { metric: 'Liked open tables', value: stats.favoritesTables },
      { metric: 'Estimated selection entry fees (KES)', value: stats.estimatedSelectionFeesKes },
      { metric: 'Blocked neighbor links', value: stats.blockedNeighborsTotal },
      { metric: 'Safety reports total', value: stats.safetyReportsTotal },
      { metric: 'Safety reports unresolved', value: stats.safetyReportsUnresolved },
      { metric: 'Auth users total', value: stats.usersTotal },
      { metric: 'Signups last 7 days', value: stats.signupsThisWeek },
    ];
    exportRowsToCsv(
      'thirdplace-overview-summary.csv',
      [
        { label: 'Metric', getValue: (r) => r.metric },
        { label: 'Value', getValue: (r) => r.value },
      ],
      summaryRows,
    );
    void logCsvExportAdmin({
      resource: 'overview_summary',
      filename: 'thirdplace-overview-summary.csv',
      rowCount: summaryRows.length,
    }).catch(() => {});
    onNotify('Exported overview summary CSV.', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Operations Overview
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {isPreviewMode
              ? 'Live metrics, meetup selections, topic breakdown, and moderation queue synced with local browser storage.'
              : 'Live metrics, meetup selections, topic breakdown, and recent activity across Supabase tables.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/neighbors"
            className="min-h-[42px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container text-light-on-surface font-label text-label-md inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4 text-light-primary" aria-hidden="true" />
            <span>Add neighbor</span>
          </Link>
          <Link
            to="/admin/tables"
            className="min-h-[42px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container text-light-on-surface font-label text-label-md inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4 text-light-tertiary" aria-hidden="true" />
            <span>Add open table</span>
          </Link>
          <button
            type="button"
            onClick={handleExportSummary}
            disabled={!stats}
            className="min-h-[42px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container text-light-on-surface font-label text-label-md inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="min-h-[42px] px-3.5 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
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
            {stats
              ? `${stats.neighborsActive} active · ${stats.neighborsFreeToday} free today`
              : 'Loading'}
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
            {stats
              ? `${stats.meetupRequestsPending} pending · ${stats.meetupRequestsAccepted} accepted`
              : 'Loading'}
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

      {/* Meetup Bag, Selections & Likes Breakdown */}
      <section aria-label="Meetup bag and user selections breakdown" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-light-primary" aria-hidden="true" />
            <h2 className="font-title text-title-md text-light-on-surface">
              Meetup Bag &amp; User Selections
            </h2>
          </div>
          <Link
            to="/admin/rsvps"
            className="font-label text-label-md text-light-primary hover:underline inline-flex items-center gap-1"
          >
            <span>Manage selections</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <Link
            to="/admin/rsvps"
            className="px-4 py-3 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary transition-colors"
          >
            <div className="flex items-center justify-between text-light-on-surface-variant">
              <span className="font-label text-label-sm">Joined Seats</span>
              <Ticket className="w-3.5 h-3.5 text-light-tertiary" aria-hidden="true" />
            </div>
            <div className="mt-1 font-mono text-title-lg font-semibold text-light-on-surface">
              {stats ? stats.rsvpsJoined : '...'}
            </div>
          </Link>

          <Link
            to="/admin/rsvps"
            className="px-4 py-3 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary transition-colors"
          >
            <div className="flex items-center justify-between text-light-on-surface-variant">
              <span className="font-label text-label-sm">Waitlisted</span>
              <Clock className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
            </div>
            <div className="mt-1 font-mono text-title-lg font-semibold text-light-on-surface">
              {stats ? stats.rsvpsWaitlist : '...'}
            </div>
          </Link>

          <Link
            to="/admin/rsvps"
            className="px-4 py-3 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest hover:border-[#EC4899]/60 transition-colors"
          >
            <div className="flex items-center justify-between text-light-on-surface-variant">
              <span className="font-label text-label-sm">Liked Places</span>
              <Heart className="w-3.5 h-3.5 text-[#EC4899] fill-[#EC4899]" aria-hidden="true" />
            </div>
            <div className="mt-1 font-mono text-title-lg font-semibold text-light-on-surface">
              {stats ? stats.favoritesTables : '...'}
            </div>
          </Link>

          <Link
            to="/admin/rsvps"
            className="px-4 py-3 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest hover:border-[#EC4899]/60 transition-colors"
          >
            <div className="flex items-center justify-between text-light-on-surface-variant">
              <span className="font-label text-label-sm">Liked Neighbors</span>
              <Heart className="w-3.5 h-3.5 text-[#EC4899] fill-[#EC4899]" aria-hidden="true" />
            </div>
            <div className="mt-1 font-mono text-title-lg font-semibold text-light-on-surface">
              {stats ? stats.favoritesPeople : '...'}
            </div>
          </Link>

          <Link
            to="/admin/rsvps"
            className="px-4 py-3 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary transition-colors"
          >
            <div className="flex items-center justify-between text-light-on-surface-variant">
              <span className="font-label text-label-sm">Blocked Links</span>
              <UserX className="w-3.5 h-3.5 text-light-error" aria-hidden="true" />
            </div>
            <div className="mt-1 font-mono text-title-lg font-semibold text-light-on-surface">
              {stats ? stats.blockedNeighborsTotal : '...'}
            </div>
          </Link>

          <Link
            to="/admin/tables"
            className="px-4 py-3 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary transition-colors"
          >
            <div className="flex items-center justify-between text-light-on-surface-variant">
              <span className="font-label text-label-sm">Est. Bag Fees</span>
              <ShoppingBag className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
            </div>
            <div className="mt-1 font-mono text-title-md font-semibold text-light-on-surface truncate">
              {stats ? formatKes(stats.estimatedSelectionFeesKes) : '...'}
            </div>
          </Link>
        </div>
      </section>

      {/* Retention, Waitlist Holds & Follows Health */}
      <section aria-label="Retention and waitlist metrics" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-light-primary" aria-hidden="true" />
            <h2 className="font-title text-title-md text-light-on-surface">
              Retention &amp; Waitlist Health
            </h2>
          </div>
          <span className="font-mono text-[11px] text-light-on-surface-variant">
            {isPreviewMode ? 'Local demo metrics' : 'Supabase cohorts & 12h holds'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              D7 Retention
            </span>
            <div className="mt-1 font-headline text-headline-md text-light-on-surface tabular-nums">
              {retention ? `${retention.d7RetentionPct}%` : '...'}
            </div>
            <p className="mt-0.5 font-mono text-[11px] text-light-on-surface-variant">
              {retention
                ? `${retention.d7ReturnedUsers}/${retention.d7EligibleUsers} users`
                : 'Loading'}
            </p>
          </div>

          <div className="p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              D30 Retention
            </span>
            <div className="mt-1 font-headline text-headline-md text-light-on-surface tabular-nums">
              {retention ? `${retention.d30RetentionPct}%` : '...'}
            </div>
            <p className="mt-0.5 font-mono text-[11px] text-light-on-surface-variant">
              {retention
                ? `${retention.d30ReturnedUsers}/${retention.d30EligibleUsers} users`
                : 'Loading'}
            </p>
          </div>

          <div className="p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Waitlist 12h Holds
            </span>
            <div className="mt-1 font-headline text-headline-md text-light-on-surface tabular-nums">
              {retention ? retention.waitlistActiveHoldsCount : '...'}
            </div>
            <p className="mt-0.5 font-mono text-[11px] text-light-on-surface-variant">
              {retention
                ? `${retention.waitlistPromotedCount} promoted · ${retention.waitlistTotalCount} queued`
                : 'Loading'}
            </p>
          </div>

          <div className="p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Notifications
            </span>
            <div className="mt-1 font-headline text-headline-md text-light-on-surface tabular-nums">
              {retention ? retention.notificationsTotal : '...'}
            </div>
            <p className="mt-0.5 font-mono text-[11px] text-light-primary">
              {retention ? `${retention.notificationsUnread} unread` : 'Loading'}
            </p>
          </div>

          <div className="p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Follows
            </span>
            <div className="mt-1 font-headline text-headline-md text-light-on-surface tabular-nums">
              {retention ? retention.followsTotal : '...'}
            </div>
            <p className="mt-0.5 font-mono text-[11px] text-light-on-surface-variant">
              {retention ? `${retention.uniqueFollowers} neighbor(s) following` : 'Loading'}
            </p>
          </div>
        </div>
      </section>

      {/* Chart + Moderation Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className="lg:col-span-2 p-5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                {chartMode === 'activity'
                  ? 'Community activity (last 30 days)'
                  : 'New auth signups (last 30 days)'}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {chartMode === 'activity'
                  ? 'New neighbor posts, open tables, meetup requests, RSVPs, likes, and reports by date.'
                  : isPreviewMode
                    ? 'Requires connected Supabase Auth to track daily user registrations.'
                    : 'Daily auth.users registrations grouped by UTC date.'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div
                role="tablist"
                aria-label="Chart metric view"
                className="inline-flex rounded-md border border-light-outline-variant bg-light-surface-container-low p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={chartMode === 'activity'}
                  onClick={() => setChartMode('activity')}
                  className={`px-2.5 py-1 rounded text-label-sm font-label cursor-pointer transition-colors ${
                    chartMode === 'activity'
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  Activity
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={chartMode === 'signups'}
                  onClick={() => setChartMode('signups')}
                  className={`px-2.5 py-1 rounded text-label-sm font-label cursor-pointer transition-colors ${
                    chartMode === 'signups'
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  Auth signups
                </button>
              </div>
              <span className="font-mono text-mono-sm text-light-on-surface-variant">
                {totalChartValue} total · Peak {maxChartValue}/d
              </span>
            </div>
          </div>

          <div
            className="h-44 flex items-end gap-1 pt-4 border-b border-light-outline-variant"
            role="img"
            aria-label={
              chartMode === 'activity'
                ? 'Daily community activity over the last 30 days'
                : 'Daily signups over the last 30 days'
            }
          >
            {activeSeries.map((day) => {
              const heightPct =
                day.signupCount > 0 ? Math.max(10, (day.signupCount / maxChartValue) * 100) : 3;
              return (
                <div
                  key={day.signupDate}
                  title={`${formatShortDate(day.signupDate)}: ${day.signupCount} ${
                    chartMode === 'activity' ? 'event(s)' : 'signup(s)'
                  }`}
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
            <span>{activeSeries[0] ? formatShortDate(activeSeries[0].signupDate) : ''}</span>
            <span>
              {activeSeries[Math.floor(activeSeries.length / 2)]
                ? formatShortDate(activeSeries[Math.floor(activeSeries.length / 2)].signupDate)
                : ''}
            </span>
            <span>
              {activeSeries[activeSeries.length - 1]
                ? formatShortDate(activeSeries[activeSeries.length - 1].signupDate)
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

      {/* Topic Themes, Categories, Cities & Most Engaged Open Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="p-5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-light-primary" aria-hidden="true" />
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Topics, Categories &amp; Cities
              </h2>
            </div>
            <Link
              to="/admin/neighbors"
              className="font-label text-label-md text-light-primary hover:underline"
            >
              Browse neighbors
            </Link>
          </div>

          <div className="space-y-2.5">
            {(insights?.topicCounts ?? []).map((item) => {
              const pct = Math.max(4, Math.round((item.count / maxTopicCount) * 100));
              return (
                <div key={item.topic} className="space-y-1">
                  <div className="flex items-center justify-between font-label text-label-sm">
                    <span className="inline-flex items-center gap-2 text-light-on-surface">
                      <span
                        className="w-2.5 h-2.5 rounded-sm inline-block shrink-0"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      {item.label}
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant">
                      {item.count} active neighbor{item.count === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-light-surface-container overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-light-outline-variant/60">
            <div>
              <h3 className="font-mono text-[11px] uppercase tracking-wider text-light-outline mb-2">
                Venue Categories
              </h3>
              {insights && insights.categoryCounts.length > 0 ? (
                <ul className="space-y-1.5">
                  {insights.categoryCounts.slice(0, 5).map((cat) => (
                    <li
                      key={cat.label}
                      className="flex items-center justify-between font-body text-body-sm"
                    >
                      <span className="text-light-on-surface truncate">{cat.label}</span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant">
                        {cat.count}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="font-body text-body-sm text-light-on-surface-variant">No tables yet.</p>
              )}
            </div>

            <div>
              <h3 className="font-mono text-[11px] uppercase tracking-wider text-light-outline mb-2">
                Top Kenyan Cities
              </h3>
              {insights && insights.cityCounts.length > 0 ? (
                <ul className="space-y-1.5">
                  {insights.cityCounts.slice(0, 5).map((city) => (
                    <li
                      key={city.label}
                      className="flex items-center justify-between font-body text-body-sm"
                    >
                      <span className="text-light-on-surface truncate">{city.label}</span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant">
                        {city.count}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="font-body text-body-sm text-light-on-surface-variant">No cities yet.</p>
              )}
            </div>
          </div>
        </section>

        <section className="p-5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-light-tertiary" aria-hidden="true" />
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Most Engaged Open Tables
              </h2>
            </div>
            <Link
              to="/admin/tables"
              className="font-label text-label-md text-light-primary hover:underline inline-flex items-center gap-1"
            >
              <span>All tables</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          {!insights || insights.popularTables.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-8 text-center">
              <p className="font-body text-body-md text-light-on-surface-variant">
                No active open tables found.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-light-outline-variant/60">
              {insights.popularTables.map((table) => (
                <li key={table.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-title text-body-md font-semibold text-light-on-surface truncate">
                      {table.placeName}
                    </div>
                    <div className="font-mono text-mono-sm text-light-on-surface-variant truncate">
                      {table.city} · {formatKes(table.entryFeeKes)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 font-mono text-[11px]">
                    <span className="px-2 py-0.5 rounded bg-light-surface-container text-light-on-surface">
                      {table.goingNum} going
                    </span>
                    <span className="px-2 py-0.5 rounded bg-light-tertiary/15 text-light-tertiary">
                      {table.rsvpCount} RSVP
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#EC4899]/10 text-[#EC4899] inline-flex items-center gap-1">
                      <Heart className="w-3 h-3 fill-[#EC4899]" aria-hidden="true" />
                      {table.favoriteCount}
                    </span>
                  </div>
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
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className={`mt-0.5 w-6 h-6 rounded-md inline-flex items-center justify-center shrink-0 ${
                      item.kind === 'favorite'
                        ? 'bg-[#EC4899]/15 text-[#EC4899]'
                        : item.kind === 'rsvp'
                          ? 'bg-light-tertiary/15 text-light-tertiary'
                          : item.kind === 'report'
                            ? 'bg-light-error-container text-light-on-error-container'
                            : item.kind === 'request'
                              ? 'bg-light-primary/15 text-light-primary'
                              : 'bg-light-surface-container text-light-on-surface-variant'
                    }`}
                    aria-hidden="true"
                  >
                    {item.kind === 'favorite' ? (
                      <Heart className="w-3.5 h-3.5 fill-[#EC4899]" />
                    ) : item.kind === 'rsvp' ? (
                      <Ticket className="w-3.5 h-3.5" />
                    ) : item.kind === 'report' ? (
                      <ShieldAlert className="w-3.5 h-3.5" />
                    ) : item.kind === 'request' ? (
                      <CalendarClock className="w-3.5 h-3.5" />
                    ) : (
                      <Activity className="w-3.5 h-3.5" />
                    )}
                  </span>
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
