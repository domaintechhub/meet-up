import React, { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Activity,
  CalendarClock,
  ClipboardList,
  Coffee,
  Database,
  ExternalLink,
  Image,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  ShieldAlert,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { Modal } from '../../components/Modal';
import { signOutAdmin } from '../api/auth';
import { fetchDashboardStats } from '../api/overview';
import { subscribeAdminRealtime } from '../api/realtime';
import { useAdminContext } from './AdminRoute';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
  badgeCount?: number;
}

export const AdminLayout: React.FC = () => {
  const { isPreviewMode, onNotify } = useAdminContext();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [setupModalOpen, setSetupModalOpen] = useState(false);
  const [pendingRequests, setPendingRequests] = useState(0);
  const [unresolvedReports, setUnresolvedReports] = useState(0);
  const [socialActivityCount, setSocialActivityCount] = useState(0);

  const loadBadges = useCallback(async () => {
    try {
      const stats = await fetchDashboardStats();
      setPendingRequests(stats.meetupRequestsPending);
      setUnresolvedReports(stats.safetyReportsUnresolved);
      setSocialActivityCount(stats.tableRsvpsTotal + stats.favoritesTotal);
    } catch {
      // Badge sync failures are surfaced in active page calls; avoid noisy double toasts here
    }
  }, []);

  useEffect(() => {
    void loadBadges();
    const unsubscribe = subscribeAdminRealtime({
      onReportChange: () => {
        void loadBadges();
      },
      onRequestChange: () => {
        void loadBadges();
      },
      onDirectoryChange: () => {
        void loadBadges();
      },
    });
    return unsubscribe;
  }, [loadBadges]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const navGroups: Array<{ heading: string; items: NavItem[] }> = [
    {
      heading: 'Overview',
      items: [{ to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true }],
    },
    {
      heading: 'Directory',
      items: [
        { to: '/admin/neighbors', label: 'Neighbors', icon: Users },
        { to: '/admin/tables', label: 'Open Tables', icon: MapPin },
      ],
    },
    {
      heading: 'Moderation & Activity',
      items: [
        {
          to: '/admin/requests',
          label: 'Meetup Requests',
          icon: CalendarClock,
          badgeCount: pendingRequests,
        },
        {
          to: '/admin/rsvps',
          label: 'RSVPs & Social',
          icon: Activity,
          badgeCount: socialActivityCount,
        },
        {
          to: '/admin/reports',
          label: 'Safety Reports',
          icon: ShieldAlert,
          badgeCount: unresolvedReports,
        },
      ],
    },
    {
      heading: 'System',
      items: [
        { to: '/admin/users', label: 'Users & Roles', icon: UserCog },
        { to: '/admin/media', label: 'Media Bucket', icon: Image },
        { to: '/admin/audit-log', label: 'Audit Log', icon: ClipboardList },
      ],
    },
  ];

  const handleSignOut = async () => {
    if (isPreviewMode) {
      onNotify('Local Directory Mode does not use an active Supabase Auth session.', 'info');
      return;
    }
    try {
      await signOutAdmin();
      onNotify('Signed out of Admin Dashboard.', 'info');
    } catch (err) {
      onNotify(
        `Error: ${err instanceof Error ? err.message : 'Failed to sign out.'}`,
        'info',
      );
    }
  };

  const sidebarContent = (
    <div className="h-full flex flex-col bg-light-surface-container-lowest border-r border-light-outline-variant">
      <div className="px-4 h-16 border-b border-light-outline-variant flex items-center justify-between gap-2 shrink-0">
        <Link to="/admin" className="inline-flex items-center gap-2 min-h-[44px]">
          <Coffee className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
          <span className="font-headline text-title-lg text-light-on-surface tracking-tight">
            ThirdPlace
          </span>
          <span className="px-1.5 py-0.5 rounded bg-light-primary text-light-on-primary font-mono text-[10px] leading-none uppercase tracking-wider">
            Admin
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden min-h-[44px] min-w-[44px] rounded-md inline-flex items-center justify-center text-light-on-surface hover:bg-light-surface-container cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.heading} className="space-y-1">
            <div className="px-2.5 pb-1 font-mono text-[11px] uppercase tracking-wider text-light-outline">
              {group.heading}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `min-h-[42px] px-3 py-2 rounded-lg flex items-center justify-between gap-2 font-label text-label-lg transition-colors ${
                      isActive
                        ? 'bg-light-primary text-light-on-primary shadow-xs'
                        : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full font-mono text-[11px] leading-none ${
                            isActive
                              ? 'bg-white/20 text-white'
                              : 'bg-light-error-container text-light-on-error-container'
                          }`}
                        >
                          {item.badgeCount}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-light-outline-variant space-y-1.5 shrink-0 bg-light-surface-container-low/50">
        <Link
          to="/"
          className="min-h-[42px] px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface font-label text-label-md"
        >
          <span>Public directory</span>
          <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
        </Link>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="w-full min-h-[42px] px-3 py-2 rounded-lg flex items-center gap-2 text-light-on-surface-variant hover:bg-light-error-container hover:text-light-on-error-container font-label text-label-md cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-light-surface text-light-on-surface">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-light-scrim/45"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="w-72 max-w-[85vw] h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 border-b border-light-outline-variant bg-light-surface-container-lowest/95 backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden min-h-[44px] min-w-[44px] rounded-md border border-light-outline-variant bg-light-surface-container-low inline-flex items-center justify-center cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <div
                className={`font-mono text-[11px] uppercase tracking-wider flex items-center gap-1.5 ${
                  isPreviewMode ? 'text-light-primary' : 'text-light-tertiary'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full inline-block ${
                    isPreviewMode ? 'bg-light-primary' : 'bg-light-tertiary'
                  }`}
                  aria-hidden="true"
                />
                <span>{isPreviewMode ? 'Local Directory Mode' : 'Live Supabase Console'}</span>
              </div>
              <p className="font-title text-title-md text-light-on-surface truncate">
                ThirdPlace Kenya Operations
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {isPreviewMode && (
              <button
                type="button"
                onClick={() => setSetupModalOpen(true)}
                className="min-h-[40px] px-3 py-1.5 rounded-md border border-light-primary/30 bg-light-primary/10 hover:bg-light-primary/15 text-light-primary font-label text-label-md inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Database className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Connect Supabase</span>
              </button>
            )}
            <Link
              to="/"
              className="min-h-[40px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container text-light-on-surface font-label text-label-md inline-flex items-center gap-1.5"
            >
              <span className="hidden sm:inline">View site</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto focus:outline-none space-y-5">
          {isPreviewMode && (
            <div
              role="status"
              className="rounded-xl border border-light-primary/25 bg-light-surface-container-lowest px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start sm:items-center gap-2.5">
                <Database className="w-4 h-4 text-light-primary shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                <p className="font-body text-body-sm text-light-on-surface">
                  <strong className="font-semibold">Local Directory Mode:</strong>{' '}
                  Displaying real directory, meetup, RSVP, report, and audit data saved in this browser and synced live with the public site until Supabase is connected.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSetupModalOpen(true)}
                className="shrink-0 min-h-[36px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container font-label text-label-md text-light-on-surface cursor-pointer"
              >
                Setup instructions
              </button>
            </div>
          )}
          <Outlet />
        </main>
      </div>

      <Modal
        isOpen={setupModalOpen}
        onClose={() => setSetupModalOpen(false)}
        titleId="admin-supabase-setup-title"
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-light-surface-container text-light-primary flex items-center justify-center shrink-0">
                <Database className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 id="admin-supabase-setup-title" className="font-headline text-headline-sm text-light-on-surface">
                  Connect Live Supabase Backend
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Switch from local browser storage to live Supabase database, storage, and admin auth.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSetupModalOpen(false)}
              aria-label="Close setup guide"
              className="min-h-[40px] min-w-[40px] rounded-md inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <ol className="space-y-3 font-body text-body-sm text-light-on-surface list-decimal pl-5">
            <li>
              Add <code className="font-mono text-mono-sm bg-light-surface-container px-1.5 py-0.5 rounded">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-mono text-mono-sm bg-light-surface-container px-1.5 py-0.5 rounded">VITE_SUPABASE_ANON_KEY</code> to your environment settings (or{' '}
              <code className="font-mono text-mono-sm bg-light-surface-container px-1.5 py-0.5 rounded">.env.local</code>) and restart the server.
            </li>
            <li>
              Run <code className="font-mono text-mono-sm bg-light-surface-container px-1.5 py-0.5 rounded">supabase/schema.sql</code> then{' '}
              <code className="font-mono text-mono-sm bg-light-surface-container px-1.5 py-0.5 rounded">supabase/admin.sql</code> in the Supabase SQL Editor.
            </li>
            <li>
              Sign up in the app and grant your account admin access in SQL:
              <pre className="mt-1.5 p-2.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant font-mono text-[11px] overflow-x-auto">
                insert into public.admins (user_id){'\n'}select id from auth.users where email = &apos;your@email.com&apos;;
              </pre>
            </li>
            <li>
              Deploy <code className="font-mono text-mono-sm bg-light-surface-container px-1.5 py-0.5 rounded">supabase/functions/admin-users</code> with{' '}
              <code className="font-mono text-mono-sm bg-light-surface-container px-1.5 py-0.5 rounded">SUPABASE_SERVICE_ROLE_KEY</code> (see <code className="font-mono text-mono-sm">ADMIN_SETUP.md</code>).
            </li>
          </ol>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => setSetupModalOpen(false)}
              className="min-h-[40px] px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
