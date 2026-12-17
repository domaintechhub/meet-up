// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from './contexts/AppPreferencesContext';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';

const originalUA = navigator.userAgent;

afterEach(() => {
  cleanup();
  Object.defineProperty(navigator, 'userAgent', {
    value: originalUA,
    configurable: true,
  });
  Object.defineProperty(navigator, 'onLine', {
    value: true,
    configurable: true,
  });
  Object.defineProperty(navigator, 'standalone', {
    value: undefined,
    configurable: true,
  });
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
});

describe('PWA assets & head metadata', () => {
  it('defines a compliant manifest.json with Third Place Coffee metadata and 192/512 PNG icons', () => {
    const manifest = JSON.parse(
      readFileSync(resolve(process.cwd(), 'public/manifest.json'), 'utf8'),
    ) as {
      name: string;
      short_name: string;
      start_url: string;
      display: string;
      background_color: string;
      theme_color: string;
      icons: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
    };

    expect(manifest.name).toBe('Third Place Coffee');
    expect(manifest.short_name).toBe('ThirdPlace');
    expect(manifest.start_url).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color).toBe('#1B4D26');
    expect(manifest.background_color).toBe('#F7F6F2');

    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }),
        expect.objectContaining({ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }),
      ]),
    );
    for (const icon of manifest.icons) {
      expect(existsSync(resolve(process.cwd(), 'public', icon.src.replace(/^\//, '')))).toBe(true);
    }
  });

  it('links manifest, theme-color, apple-touch-icon, and mobile web app meta tags in index.html', () => {
    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
    expect(html).toContain('<link rel="manifest" href="/manifest.json" />');
    expect(html).toContain('<meta name="theme-color" content="#1B4D26" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="/icons/icon-192.png" />');
    expect(html).toContain('<meta name="apple-mobile-web-app-capable" content="yes" />');
  });

  it('provides a service worker with a fetch handler and registers /sw.js in src/main.tsx', () => {
    const sw = readFileSync(resolve(process.cwd(), 'public/sw.js'), 'utf8');
    const main = readFileSync(resolve(process.cwd(), 'src/main.tsx'), 'utf8');
    expect(sw).toContain("addEventListener('fetch'");
    expect(main).toContain("navigator.serviceWorker.register('/sw.js')");
  });
});

describe('PWAInstallButton & OfflineIndicator', () => {
  it('triggers beforeinstallprompt when Install App is clicked and hides after acceptance', async () => {
    const promptSpy = vi.fn().mockResolvedValue(undefined);
    const onAfterAction = vi.fn();

    render(
      <AppPreferencesProvider>
        <PWAInstallButton variant="dropdown" onAfterAction={onAfterAction} />
      </AppPreferencesProvider>,
    );

    const installEvent = new Event('beforeinstallprompt') as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
    };
    installEvent.prompt = promptSpy;
    installEvent.userChoice = Promise.resolve({ outcome: 'accepted', platform: 'web' });

    act(() => {
      window.dispatchEvent(installEvent);
    });

    const btn = screen.getByRole('button', { name: /Install App/i });
    expect(btn).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(btn);
    });

    expect(promptSpy).toHaveBeenCalledTimes(1);
    expect(onAfterAction).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /Install App/i })).not.toBeInTheDocument();
  });

  it('shows iOS Safari Add to Home Screen instructions modal on iOS', () => {
    Object.defineProperty(navigator, 'userAgent', {
      value:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      configurable: true,
    });

    render(
      <AppPreferencesProvider>
        <PWAInstallButton variant="mobile-tile" />
      </AppPreferencesProvider>,
    );

    const btn = screen.getByRole('button', { name: /Add to Home Screen/i });
    fireEvent.click(btn);

    expect(
      screen.getByRole('dialog', { name: /Install Third Place Coffee on iPhone or iPad/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Add to Home Screen/i, { selector: 'strong' })).toBeInTheDocument();
  });

  it('hides install button when running in standalone mode', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query === '(display-mode: standalone)',
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    const { container } = render(
      <AppPreferencesProvider>
        <PWAInstallButton />
      </AppPreferencesProvider>,
    );
    expect(container.firstChild).toBeNull();
  });

  it('shows OfflineIndicator when browser goes offline and hides when back online', () => {
    Object.defineProperty(navigator, 'onLine', {
      value: false,
      configurable: true,
    });

    render(<OfflineIndicator />);
    expect(screen.getByRole('status')).toHaveTextContent(/Offline mode/i);

    act(() => {
      Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
      window.dispatchEvent(new Event('online'));
    });

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
