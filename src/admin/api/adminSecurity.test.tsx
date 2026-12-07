// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => {
  const fromSpy = vi.fn(() => {
    throw new Error('DB query executed without admin check!');
  });
  const storageFromSpy = vi.fn(() => {
    throw new Error('Storage accessed without admin check!');
  });
  const functionsInvokeSpy = vi.fn(async () => {
    throw new Error('Edge function invoked without admin check!');
  });
  const rpcSpy = vi.fn(async (fnName: string) => {
    if (fnName === 'is_admin') {
      return { data: state.isAdmin, error: null };
    }
    throw new Error(`RPC ${fnName} executed without admin check!`);
  });
  const getSessionSpy = vi.fn(async () => ({
    data: {
      session: state.hasSession
        ? { user: { id: 'user-nonadmin-1', email: 'member@example.com' } }
        : null,
    },
    error: null,
  }));
  const getUserSpy = vi.fn(async () => ({
    data: {
      user: state.hasSession
        ? { id: 'user-nonadmin-1', email: 'member@example.com' }
        : null,
    },
    error: null,
  }));

  return {
    configured: true,
    hasSession: true,
    isAdmin: false,
    fromSpy,
    storageFromSpy,
    functionsInvokeSpy,
    rpcSpy,
    getSessionSpy,
    getUserSpy,
    mockClient: {
      auth: {
        getSession: getSessionSpy,
        getUser: getUserSpy,
        onAuthStateChange: () => ({
          data: { subscription: { unsubscribe: () => {} } },
        }),
        signOut: vi.fn(async () => ({ error: null })),
      },
      rpc: rpcSpy,
      from: fromSpy,
      storage: { from: storageFromSpy },
      functions: { invoke: functionsInvokeSpy },
    },
  };
});

vi.mock('../../supabaseClient', () => ({
  get isSupabaseConfigured() {
    return state.configured;
  },
  get supabase() {
    return state.configured ? state.mockClient : null;
  },
}));

import App from '../../App';
import { Footer } from '../../components/Footer';
import { Header } from '../../components/Header';
import { MobileBottomNav } from '../../components/MobileBottomNav';
import { AppPreferencesProvider } from '../../contexts/AppPreferencesContext';
import { AuthProvider } from '../../contexts/AuthContext';
import { AdminRoute, isAdminPreviewAllowed } from '../components/AdminRoute';
import { listAuditLogs, logCsvExportAdmin } from './auditLog';
import { writeAuditLog } from './client';
import { deleteMediaFiles, listAvatarsMedia, uploadMediaFile } from './media';
import {
  bulkUpdateNeighborStatus,
  createNeighborAdmin,
  deleteNeighborsAdmin,
  listNeighbors,
  toggleNeighborStatusAdmin,
  updateNeighborAdmin,
  uploadAdminAvatar,
} from './neighbors';
import {
  fetchDashboardInsights,
  fetchDashboardStats,
  fetchLatestActivity,
  fetchPendingReportsPreview,
  fetchRetentionMetrics,
  fetchSignupsLast30Days,
} from './overview';
import {
  activateNeighborFromReport,
  bulkUpdateReportStatus,
  createSafetyReportAdmin,
  deleteNeighborFromReport,
  deleteSafetyReportsAdmin,
  fetchReportedNeighborById,
  listFlaggedReviewsAdmin,
  listSafetyReports,
  moderateReviewAdmin,
  pauseNeighborFromReport,
  updateSafetyReportStatus,
} from './reports';
import {
  bulkUpdateRequestStatus,
  createMeetupRequestAdmin,
  deleteMeetupRequestsAdmin,
  listMeetupRequests,
  updateMeetupRequestAdmin,
} from './requests';
import {
  bulkUpdateRsvpKind,
  createBlockedNeighborAdmin,
  createFavoriteAdmin,
  createTableRsvpAdmin,
  deleteBlockedNeighborsAdmin,
  deleteFavoritesAdmin,
  deleteTableRsvpsAdmin,
  listBlockedNeighbors,
  listFavorites,
  listTableRsvps,
} from './rsvps';
import {
  bulkUpdateTableStatus,
  createOpenTableAdmin,
  deleteOpenTablesAdmin,
  listOpenTables,
  updateOpenTableAdmin,
} from './tables';
import {
  grantAdminRole,
  invokeAdminUsersEdge,
  listUsersAdmin,
  revokeAdminRole,
} from './users';

beforeEach(() => {
  state.configured = true;
  state.hasSession = true;
  state.isAdmin = false;
  vi.clearAllMocks();
  window.scrollTo = vi.fn();
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  globalThis.IntersectionObserver = class IntersectionObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
});

afterEach(() => {
  cleanup();
  document.querySelector('meta[name="robots"]')?.remove();
});

describe('I3: Admin server-side permission checks & route protection', () => {
  it('rejects a signed-in non-admin on every admin API function before querying DB/storage/edge', async () => {
    const queryParams = { page: 1, pageSize: 10 };
    const dummyBlob = new Blob(['test'], { type: 'image/png' });

    const calls: Array<[string, () => Promise<unknown>]> = [
      ['writeAuditLog', () => writeAuditLog({ action: 'test', tableName: 't', rowId: '1' })],
      ['listAuditLogs', () => listAuditLogs(queryParams)],
      [
        'logCsvExportAdmin',
        () => logCsvExportAdmin({ resource: 'neighbors', filename: 'n.csv', rowCount: 1 }),
      ],
      ['fetchDashboardStats', () => fetchDashboardStats()],
      ['fetchDashboardInsights', () => fetchDashboardInsights()],
      ['fetchRetentionMetrics', () => fetchRetentionMetrics()],
      ['fetchSignupsLast30Days', () => fetchSignupsLast30Days()],
      ['fetchLatestActivity', () => fetchLatestActivity()],
      ['fetchPendingReportsPreview', () => fetchPendingReportsPreview()],
      ['listNeighbors', () => listNeighbors(queryParams)],
      [
        'createNeighborAdmin',
        () =>
          createNeighborAdmin({
            name: 'Test',
            neighborhood: 'Kilimani',
            distanceLabel: 'Nearby',
            status: 'active',
            statusLabel: 'Free today',
            freeToday: true,
            cardBio: 'Test bio',
            fullBio: 'Full bio',
            tags: [],
            detailInterests: [],
            topics: [],
            nextTime: 'Today',
            nextTimeIso: new Date().toISOString(),
            defaultSpot: 'Arbor',
            openTimes: [],
            favoriteSpots: [],
          }),
      ],
      [
        'updateNeighborAdmin',
        () =>
          updateNeighborAdmin('n-1', {
            name: 'Test',
            neighborhood: 'Kilimani',
            distanceLabel: 'Nearby',
            status: 'active',
            statusLabel: 'Free today',
            freeToday: true,
            cardBio: 'Test bio',
            fullBio: 'Full bio',
            tags: [],
            detailInterests: [],
            topics: [],
            nextTime: 'Today',
            nextTimeIso: new Date().toISOString(),
            defaultSpot: 'Arbor',
            openTimes: [],
            favoriteSpots: [],
          }),
      ],
      ['toggleNeighborStatusAdmin', () => toggleNeighborStatusAdmin('n-1', 'paused')],
      ['bulkUpdateNeighborStatus', () => bulkUpdateNeighborStatus(['n-1'], 'paused')],
      ['deleteNeighborsAdmin', () => deleteNeighborsAdmin(['n-1'])],
      ['uploadAdminAvatar', () => uploadAdminAvatar(dummyBlob)],
      ['listOpenTables', () => listOpenTables(queryParams)],
      [
        'createOpenTableAdmin',
        () =>
          createOpenTableAdmin({
            title: 'T',
            placeName: 'P',
            city: 'Nairobi',
            area: 'Kilimani',
            address: 'Addr',
            category: 'Cafes & Chai',
            locationAndTime: 'Loc',
            schedule: 'Today',
            goingCount: '0',
            goingNum: 0,
            description: 'Desc',
            whyVisit: 'Why',
            highlights: [],
            bestTime: 'Morning',
            entryInfo: 'Free',
            hostName: 'Host',
            status: 'open',
          }),
      ],
      [
        'updateOpenTableAdmin',
        () =>
          updateOpenTableAdmin('t-1', {
            title: 'T',
            placeName: 'P',
            city: 'Nairobi',
            area: 'Kilimani',
            address: 'Addr',
            category: 'Cafes & Chai',
            locationAndTime: 'Loc',
            schedule: 'Today',
            goingCount: '0',
            goingNum: 0,
            description: 'Desc',
            whyVisit: 'Why',
            highlights: [],
            bestTime: 'Morning',
            entryInfo: 'Free',
            hostName: 'Host',
            status: 'open',
          }),
      ],
      ['bulkUpdateTableStatus', () => bulkUpdateTableStatus(['t-1'], 'cancelled')],
      ['deleteOpenTablesAdmin', () => deleteOpenTablesAdmin(['t-1'])],
      ['listMeetupRequests', () => listMeetupRequests(queryParams)],
      [
        'createMeetupRequestAdmin',
        () =>
          createMeetupRequestAdmin({
            personId: 'p-1',
            personName: 'P',
            neighborhood: 'Kilimani',
            spot: 'Arbor',
            slotLabel: 'Sat',
            slotIso: new Date().toISOString(),
            note: 'Hello',
            status: 'pending',
          }),
      ],
      [
        'updateMeetupRequestAdmin',
        () =>
          updateMeetupRequestAdmin('r-1', {
            personId: 'p-1',
            personName: 'P',
            neighborhood: 'Kilimani',
            spot: 'Arbor',
            slotLabel: 'Sat',
            slotIso: new Date().toISOString(),
            note: 'Hello',
            status: 'pending',
          }),
      ],
      ['bulkUpdateRequestStatus', () => bulkUpdateRequestStatus(['r-1'], 'declined')],
      ['deleteMeetupRequestsAdmin', () => deleteMeetupRequestsAdmin(['r-1'])],
      ['listTableRsvps', () => listTableRsvps(queryParams)],
      ['createTableRsvpAdmin', () => createTableRsvpAdmin({ tableId: 't-1', kind: 'joined' })],
      ['bulkUpdateRsvpKind', () => bulkUpdateRsvpKind(['rsvp-1'], 'waitlist')],
      ['deleteTableRsvpsAdmin', () => deleteTableRsvpsAdmin(['rsvp-1'])],
      ['listFavorites', () => listFavorites(queryParams)],
      [
        'createFavoriteAdmin',
        () => createFavoriteAdmin({ targetType: 'table', targetId: 't-1' }),
      ],
      ['deleteFavoritesAdmin', () => deleteFavoritesAdmin(['fav-1'])],
      ['listBlockedNeighbors', () => listBlockedNeighbors(queryParams)],
      ['createBlockedNeighborAdmin', () => createBlockedNeighborAdmin({ personId: 'p-1' })],
      ['deleteBlockedNeighborsAdmin', () => deleteBlockedNeighborsAdmin(['u-1::p-1'])],
      ['listSafetyReports', () => listSafetyReports(queryParams)],
      [
        'createSafetyReportAdmin',
        () =>
          createSafetyReportAdmin({
            personId: 'p-1',
            personName: 'P',
            reason: 'Spam',
            note: 'Spam',
            status: 'submitted',
          }),
      ],
      ['updateSafetyReportStatus', () => updateSafetyReportStatus('rep-1', 'resolved')],
      ['bulkUpdateReportStatus', () => bulkUpdateReportStatus(['rep-1'], 'resolved')],
      ['deleteSafetyReportsAdmin', () => deleteSafetyReportsAdmin(['rep-1'])],
      ['fetchReportedNeighborById', () => fetchReportedNeighborById('p-1')],
      ['pauseNeighborFromReport', () => pauseNeighborFromReport('p-1')],
      ['activateNeighborFromReport', () => activateNeighborFromReport('p-1')],
      ['deleteNeighborFromReport', () => deleteNeighborFromReport('p-1')],
      ['listFlaggedReviewsAdmin', () => listFlaggedReviewsAdmin()],
      ['moderateReviewAdmin', () => moderateReviewAdmin('rev-1', 'hide')],
      ['listUsersAdmin', () => listUsersAdmin()],
      ['grantAdminRole', () => grantAdminRole('user-2')],
      ['revokeAdminRole', () => revokeAdminRole('user-2')],
      ['invokeAdminUsersEdge', () => invokeAdminUsersEdge('ban', 'user-2', '24h')],
      ['listAvatarsMedia', () => listAvatarsMedia()],
      ['uploadMediaFile', () => uploadMediaFile(dummyBlob)],
      ['deleteMediaFiles', () => deleteMediaFiles(['admin/a.png'])],
    ];

    for (const [name, fn] of calls) {
      await expect(fn(), `${name} must reject non-admin`).rejects.toThrow(
        /Forbidden: admin access required/i,
      );
    }

    expect(state.fromSpy).not.toHaveBeenCalled();
    expect(state.storageFromSpy).not.toHaveBeenCalled();
    expect(state.functionsInvokeSpy).not.toHaveBeenCalled();
  });

  it('denies demo-mode admin in production and shows 403 for non-admin sessions', async () => {
    expect(isAdminPreviewAllowed(false, true)).toBe(false);
    expect(isAdminPreviewAllowed(true, false)).toBe(false);
    expect(isAdminPreviewAllowed(true, true)).toBe(true);

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route
            path="/admin"
            element={
              <AdminRoute onNotify={vi.fn()}>
                <div>Admin Secret Panel</div>
              </AdminRoute>
            }
          />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/403 Forbidden/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Admin access required/i)).toBeInTheDocument();
    expect(screen.queryByText(/Admin Secret Panel/i)).not.toBeInTheDocument();
  });

  it('hides public Admin links for non-admins and shows Admin link only for confirmed admins', () => {
    const noop = vi.fn();
    const { rerender } = render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <Header
            isAdmin={false}
            onOpenCart={noop}
            onOpenSearch={noop}
            onNavigateHome={noop}
            onNavigateBrowse={noop}
            onNavigateActivityGuide={noop}
            onNavigateFreeToday={noop}
            onNavigateOpenTables={noop}
            onNavigateTableDetail={noop}
            onNavigateCities={noop}
            onNavigateCityDetail={noop}
            onNavigateMyDetails={noop}
            onNavigateActivity={noop}
            onClickPostYourDetails={noop}
          />
          <MobileBottomNav
            isAdmin={false}
            onOpenCart={noop}
            onOpenSearch={noop}
            onPostDetails={noop}
          />
          <Footer />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Open menu and preferences/i }));
    expect(screen.queryByText(/Admin Sign In/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Admin/i })).not.toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <AppPreferencesProvider>
          <Header
            isAdmin={true}
            onOpenCart={noop}
            onOpenSearch={noop}
            onNavigateHome={noop}
            onNavigateBrowse={noop}
            onNavigateActivityGuide={noop}
            onNavigateFreeToday={noop}
            onNavigateOpenTables={noop}
            onNavigateTableDetail={noop}
            onNavigateCities={noop}
            onNavigateCityDetail={noop}
            onNavigateMyDetails={noop}
            onNavigateActivity={noop}
            onClickPostYourDetails={noop}
          />
          <MobileBottomNav
            isAdmin={true}
            onOpenCart={noop}
            onOpenSearch={noop}
            onPostDetails={noop}
          />
          <Footer />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect(screen.getAllByRole('link', { name: /Admin/i }).length).toBeGreaterThan(0);
  });

  it('adds meta[name="robots"][content="noindex,nofollow"] on /admin routes', async () => {
    state.configured = false;
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AppPreferencesProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      const robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
      expect(robots).not.toBeNull();
      expect(robots?.getAttribute('content')).toBe('noindex,nofollow');
    });
  });
});
