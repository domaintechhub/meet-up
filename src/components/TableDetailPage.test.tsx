// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { AuthProvider } from '../contexts/AuthContext';
import type { OpenTable } from '../data/neighbors';
import { TableDetailPage } from './TableDetailPage';

const MOCK_PLACE: OpenTable = {
  id: 'nearby-osm-test-library',
  title: 'DRSRS library',
  placeName: 'DRSRS library',
  city: 'Nairobi',
  area: 'Popo Road',
  address: 'Popo Road, Popo Road, Nairobi',
  category: 'Culture & Heritage',
  locationAndTime: 'Popo Road, Nairobi',
  schedule: 'Drop-in',
  goingCount: '0 going',
  goingNum: 0,
  entryFeeKes: 0,
  imageUrl: '/assets/aistudio/placeholder-1.jpg',
  description: 'Suggested public place at DRSRS library (Popo Road, Nairobi) from OpenStreetMap.',
  whyVisit: 'Suggested public place at DRSRS library (Popo Road, Nairobi) from OpenStreetMap. This is not a hosted event.',
  highlights: ['Suggested public place', 'Local culture & heritage', 'Drop-in friendly'],
  bestTime: 'Confirm opening hours locally',
  entryInfo: 'Public venue',
  hostName: 'Suggested public place',
  createdAtIso: '2026-12-29T00:00:00.000Z',
  status: 'open',
  isOwnTable: false,
  placeSource: 'osm',
  priceTier: 'Cheap',
  contactMethod: 'In-person / no official contact; verify',
  kidsAllowed: 'Likely, but unsupervised public; verify',
  familyFriendly: 'Likely',
  safeEnvironment: 'Verify; public space',
};

describe('TableDetailPage unified single-page redesign', () => {
  it('renders one unified header with at most two pictures and all sections visible without extra tabs', () => {
    render(
      <MemoryRouter initialEntries={['/tables/nearby-osm-test-library']}>
        <AuthProvider>
          <AppPreferencesProvider>
            <Routes>
              <Route
                path="/tables/:id"
                element={
                  <TableDetailPage
                    tables={[MOCK_PLACE]}
                    joinedTableIds={[]}
                    waitlistTableIds={[]}
                    favoriteTableIds={[]}
                    neighbors={[]}
                    onToggleJoinTable={vi.fn()}
                    onToggleWaitlistTable={vi.fn()}
                    onToggleFavoriteTable={vi.fn()}
                    onNotify={vi.fn()}
                  />
                }
              />
            </Routes>
          </AppPreferencesProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    // Single primary heading, no duplicate card heading
    expect(screen.getAllByRole('heading', { name: 'DRSRS library' })).toHaveLength(1);

    // At most 2 images rendered on the page
    expect(screen.getAllByRole('img').length).toBeLessThanOrEqual(2);

    // No extra tab bar splitting sections into sub-pages
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();

    // All core sections visible in one cohesive page
    expect(screen.getByRole('heading', { name: 'What to expect' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Meetups, friendly & couples' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Contact & verification' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Neighbors nearby' })).toBeInTheDocument();

    // Address deduplicated cleanly
    expect(screen.getByText('Popo Road, Nairobi')).toBeInTheDocument();
    expect(screen.queryByText('Popo Road, Popo Road, Nairobi')).not.toBeInTheDocument();
  });
});
