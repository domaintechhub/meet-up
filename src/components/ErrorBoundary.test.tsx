// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import React, { useEffect } from 'react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { subscribeAdminRealtime } from '../admin/api/realtime';
import { ErrorBoundary } from './ErrorBoundary';

let consoleSpy: MockInstance;

beforeEach(() => {
  consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  consoleSpy.mockRestore();
});

describe('ErrorBoundary', () => {
  it('renders children normally when no child throws', () => {
    render(
      <MemoryRouter>
        <ErrorBoundary name="app">
          <div>Healthy content</div>
        </ErrorBoundary>
      </MemoryRouter>,
    );

    expect(screen.getByText('Healthy content')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(consoleSpy).not.toHaveBeenCalled();
  });

  it('renders a safe fallback instead of a blank tree when a child throws', () => {
    function ThrowOnRender(): React.JSX.Element {
      throw new Error('render exploded');
    }

    render(
      <MemoryRouter>
        <ErrorBoundary name="app">
          <ThrowOnRender />
        </ErrorBoundary>
      </MemoryRouter>,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back home' })).toHaveAttribute('href', '/');
    expect(screen.queryByText('render exploded')).toBeInTheDocument(); // DEV-only error.message
    expect(screen.queryByText(/at ThrowOnRender/i)).not.toBeInTheDocument(); // never render stack

    expect(
      consoleSpy.mock.calls.some(
        (call) => call[0] === '[ErrorBoundary:app]' && String(call[1]?.message ?? call[1]).includes('render exploded'),
      ),
    ).toBe(true);
  });

  it('resets when the route changes', async () => {
    let navigate!: ReturnType<typeof useNavigate>;

    function CaptureNavigate(): null {
      navigate = useNavigate();
      return null;
    }

    function ThrowOnAdminRoute(): React.JSX.Element {
      const location = useLocation();
      if (location.pathname.startsWith('/admin')) throw new Error('admin render failed');
      return <div>Safe non-admin route</div>;
    }

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <ErrorBoundary name="admin">
          <ThrowOnAdminRoute />
        </ErrorBoundary>
        <CaptureNavigate />
      </MemoryRouter>,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();

    await act(async () => {
      navigate('/safe');
    });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('Safe non-admin route')).toBeInTheDocument();
  });

  it('a child calling subscribeAdminRealtime twice does not blank or fall back the tree', () => {
    function RealtimeDoubleConsumer(): React.JSX.Element {
      useEffect(() => {
        const stopOne = subscribeAdminRealtime({ onDirectoryChange: () => {} });
        const stopTwo = subscribeAdminRealtime({ onDirectoryChange: () => {} });
        return () => {
          stopOne();
          stopTwo();
        };
      }, []);
      return <p>Realtime tree intact</p>;
    }

    render(
      <MemoryRouter>
        <ErrorBoundary name="admin">
          <RealtimeDoubleConsumer />
        </ErrorBoundary>
      </MemoryRouter>,
    );

    expect(screen.getByText('Realtime tree intact')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      consoleSpy.mock.calls.some((call) => String(call[0]).startsWith('[ErrorBoundary:')),
    ).toBe(false);
  });
});
