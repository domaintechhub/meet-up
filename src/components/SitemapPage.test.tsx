// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { ACTIVITY_GUIDES, CITY_GUIDES } from '../data/menuPages';
import { SitemapPage } from './SitemapPage';

afterEach(() => {
  cleanup();
});

describe('SitemapPage', () => {
  it('renders explore links, activity guides, all 30 city chapters, and an XML sitemap link', () => {
    render(
      <MemoryRouter>
        <SitemapPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /ThirdPlace Kenya Sitemap/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /XML Sitemap/i })).toHaveAttribute('href', '/sitemap.xml');

    for (const guide of ACTIVITY_GUIDES) {
      expect(screen.getByRole('link', { name: new RegExp(guide.title, 'i') })).toHaveAttribute(
        'href',
        `/activities/${guide.slug}`,
      );
    }

    for (const city of CITY_GUIDES) {
      expect(screen.getByRole('link', { name: new RegExp(city.menuLabel, 'i') })).toHaveAttribute(
        'href',
        `/cities/${city.slug}`,
      );
    }
  });

  it('filters links live by city or page keyword and resets cleanly', () => {
    render(
      <MemoryRouter>
        <SitemapPage />
      </MemoryRouter>,
    );

    const search = screen.getByRole('searchbox', { name: /Filter sitemap links/i });
    fireEvent.change(search, { target: { value: 'Diani' } });

    expect(screen.getByRole('link', { name: /Kwale · Diani Beach/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Nairobi · Kilimani/i })).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'zzzz-missing' } });
    expect(screen.getByText(/No matching pages/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Show all pages/i }));
    expect(screen.getByRole('link', { name: /Nairobi · Kilimani/i })).toBeInTheDocument();
  });
});
