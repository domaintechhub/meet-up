// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { SEED_NEIGHBORS, SEED_OPEN_TABLES } from '../data/neighbors';
import { CityDetailPage } from './CityDetailPage';

afterEach(() => {
  cleanup();
});

describe('CityDetailPage mobile areas minimization', () => {
  it('keeps the 30-area list collapsed behind an Areas toggle on mobile and toggles open on tap', () => {
    render(
      <AppPreferencesProvider>
        <MemoryRouter initialEntries={['/cities/lavington']}>
          <Routes>
            <Route
              path="/cities/:slug"
              element={
                <CityDetailPage
                  neighbors={SEED_NEIGHBORS}
                  tables={SEED_OPEN_TABLES}
                  userCoords={null}
                  joinedTableIds={[]}
                  waitlistTableIds={[]}
                  favoritePersonIds={[]}
                  favoriteTableIds={[]}
                  onSelectNeighbor={vi.fn()}
                  onSendRequest={vi.fn()}
                  onToggleFavoritePerson={vi.fn()}
                  onToggleJoinTable={vi.fn()}
                  onToggleWaitlistTable={vi.fn()}
                  onToggleFavoriteTable={vi.fn()}
                />
              }
            />
          </Routes>
        </MemoryRouter>
      </AppPreferencesProvider>,
    );

    const toggle = screen.getByRole('button', { name: /Areas/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('navigation', { name: /Neighborhood chapters \(mobile\)/i })).not.toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const mobileNav = screen.getByRole('navigation', { name: /Neighborhood chapters \(mobile\)/i });
    expect(mobileNav).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('link', { name: 'Nairobi · Kilimani' })[0]);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('navigation', { name: /Neighborhood chapters \(mobile\)/i })).not.toBeInTheDocument();
  });
});
