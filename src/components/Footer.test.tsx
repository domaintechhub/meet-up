// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { Footer } from './Footer';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderFooter() {
  return render(
    <MemoryRouter>
      <AppPreferencesProvider>
        <Footer />
      </AppPreferencesProvider>
    </MemoryRouter>,
  );
}

describe('Footer jungle overlay', () => {
  it('shows the non-blocking jungle effect by default and clears it on hover then restores on leave', () => {
    renderFooter();
    const footer = screen.getByRole('contentinfo');
    const overlay = screen.getByTestId('footer-jungle-overlay');

    expect(overlay).toHaveAttribute('data-jungle-active', 'true');
    expect(overlay).toHaveClass('pointer-events-none', 'opacity-100');

    fireEvent.mouseEnter(footer);
    expect(overlay).toHaveAttribute('data-jungle-active', 'false');
    expect(overlay).toHaveClass('opacity-0');

    fireEvent.mouseLeave(footer);
    expect(overlay).toHaveAttribute('data-jungle-active', 'true');
    expect(overlay).toHaveClass('opacity-100');
  });

  it('clears the jungle effect when clicked and brings it back when idle or clicked outside', () => {
    vi.useFakeTimers();
    renderFooter();
    const footer = screen.getByRole('contentinfo');
    const overlay = screen.getByTestId('footer-jungle-overlay');

    fireEvent.click(footer);
    expect(overlay).toHaveAttribute('data-jungle-active', 'false');

    act(() => {
      vi.advanceTimersByTime(3600);
    });
    expect(overlay).toHaveAttribute('data-jungle-active', 'true');

    fireEvent.click(footer);
    expect(overlay).toHaveAttribute('data-jungle-active', 'false');

    fireEvent.pointerDown(document.body);
    expect(overlay).toHaveAttribute('data-jungle-active', 'true');
  });

  it('renders the natural misty jungle artwork and wind-animated foliage layers', () => {
    renderFooter();
    const overlay = screen.getByTestId('footer-jungle-overlay');
    const backdropImg = overlay.querySelector('img');

    expect(backdropImg).toBeInTheDocument();
    expect(backdropImg).toHaveAttribute('src', '/assets/aistudio/Misty_Jungle_Animal_Parade_6de817ac.png');
    expect(backdropImg).toHaveClass('animate-jungle-canopy');
    expect(overlay.querySelector('.animate-jungle-vine')).toBeInTheDocument();
    expect(overlay.querySelector('.animate-jungle-leaf')).toBeInTheDocument();
    expect(overlay.querySelector('.animate-jungle-grass')).toBeInTheDocument();
  });

  it('discloses that scene and default profile imagery is AI-generated illustration', () => {
    renderFooter();
    expect(screen.getByTestId('ai-imagery-disclosure')).toHaveTextContent(
      /AI-generated illustrations, not photographs of real venues, people, or events/i,
    );
  });

  it('clears the jungle effect on mobile/tablet touch drag and positions bottom foliage above MobileBottomNav', () => {
    vi.useFakeTimers();
    renderFooter();
    const footer = screen.getByRole('contentinfo');
    const overlay = screen.getByTestId('footer-jungle-overlay');

    expect(overlay).toHaveAttribute('data-jungle-active', 'true');

    fireEvent.touchStart(footer);
    expect(overlay).toHaveAttribute('data-jungle-active', 'false');

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    // Swiping on mobile/tablet extends the temporary clear
    fireEvent.touchMove(footer);
    expect(overlay).toHaveAttribute('data-jungle-active', 'false');

    act(() => {
      vi.advanceTimersByTime(3600);
    });
    expect(overlay).toHaveAttribute('data-jungle-active', 'true');

    fireEvent.pointerMove(footer, { pointerType: 'touch' });
    expect(overlay).toHaveAttribute('data-jungle-active', 'false');

    // Bottom grass and fern SVGs clear the MobileBottomNav height on mobile viewports
    expect(overlay.innerHTML).toContain('bottom-[calc(4.5rem+env(safe-area-inset-bottom))]');
    expect(overlay.innerHTML).toContain('bottom-[calc(3.75rem+env(safe-area-inset-bottom))]');
  });
});
