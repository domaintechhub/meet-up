// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SignInPage } from './SignInPage';
import { SignUpPage } from './SignUpPage';

vi.mock('../supabaseClient', () => ({
  supabase: {
    auth: {
      signUp: vi.fn(),
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn().mockReturnValue({
        data: { subscription: { unsubscribe: vi.fn() } },
      }),
    },
  },
}));

afterEach(() => {
  cleanup();
});

describe('Auth password accessibility', () => {
  it('gives SignUpPage password inputs clean accessible names without toggle button text', () => {
    render(
      <MemoryRouter initialEntries={['/signup']}>
        <SignUpPage />
      </MemoryRouter>,
    );

    const passwordInput = screen.getByLabelText(/^Password$/i);
    const confirmInput = screen.getByLabelText(/^Confirm password$/i);

    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(confirmInput).toHaveAttribute('type', 'password');
    expect(passwordInput.closest('label')).toBeNull();
    expect(confirmInput.closest('label')).toBeNull();

    const togglePasswordBtn = screen.getByRole('button', { name: 'Show password' });
    const toggleConfirmBtn = screen.getByRole('button', { name: 'Show confirm password' });
    expect(togglePasswordBtn).toHaveAttribute('aria-pressed', 'false');
    expect(togglePasswordBtn).toHaveAttribute('aria-controls', 'signup-password');
    expect(toggleConfirmBtn).toHaveAttribute('aria-pressed', 'false');
    expect(toggleConfirmBtn).toHaveAttribute('aria-controls', 'signup-confirm-password');

    fireEvent.click(togglePasswordBtn);
    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('gives SignInPage signin and recovery password inputs clean accessible names', () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/login']}>
        <SignInPage />
      </MemoryRouter>,
    );

    const signInPassword = screen.getByLabelText(/^Password$/i);
    expect(signInPassword).toHaveAttribute('type', 'password');
    expect(signInPassword.closest('label')).toBeNull();

    const signInToggle = screen.getByRole('button', { name: 'Show password' });
    expect(signInToggle).toHaveAttribute('aria-controls', 'signin-password');
    expect(signInToggle).toHaveAttribute('aria-pressed', 'false');
    unmount();

    render(
      <MemoryRouter initialEntries={['/reset-password']}>
        <SignInPage />
      </MemoryRouter>,
    );

    const newPw = screen.getByLabelText(/^New password$/i);
    const confirmNewPw = screen.getByLabelText(/^Confirm new password$/i);
    expect(newPw).toHaveAttribute('type', 'password');
    expect(confirmNewPw).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: 'Show new password' })).toHaveAttribute(
      'aria-controls',
      'recovery-new-password',
    );
    expect(screen.getByRole('button', { name: 'Show confirm new password' })).toHaveAttribute(
      'aria-controls',
      'recovery-confirm-password',
    );
  });
});
