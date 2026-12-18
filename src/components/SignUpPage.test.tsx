// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkPasswordBreached } from '../lib/passwordBreach';
import { supabase } from '../supabaseClient';
import { SignInPage } from './SignInPage';
import { SignUpPage } from './SignUpPage';

vi.mock('../lib/passwordBreach', () => ({
  checkPasswordBreached: vi.fn().mockResolvedValue({ status: 'safe', count: 0 }),
}));

vi.mock('../supabaseClient', () => ({
  supabase: {
    auth: {
      signUp: vi.fn(),
      updateUser: vi.fn(),
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn().mockReturnValue({
        data: { subscription: { unsubscribe: vi.fn() } },
      }),
    },
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function fillSignupForm({ birthDate }: { birthDate: string }) {
  fireEvent.change(screen.getByLabelText(/^Name$/i), { target: { value: 'Mary Ann' } });
  fireEvent.change(screen.getByLabelText(/^E-mail$/i), {
    target: { value: 'mary@example.com' },
  });
  fireEvent.change(screen.getByLabelText(/Date of birth/i), {
    target: { value: birthDate },
  });
  fireEvent.change(screen.getByLabelText(/^Password$/i), {
    target: { value: 'Longenoughpassword1' },
  });
  fireEvent.change(screen.getByLabelText(/^Confirm password$/i), {
    target: { value: 'Longenoughpassword1' },
  });
  fireEvent.click(screen.getByLabelText(/I accept the/i));
}

describe('SignUpPage age check', () => {
  it('rejects under-18 signups before calling Supabase', async () => {
    render(
      <MemoryRouter initialEntries={['/signup']}>
        <SignUpPage />
      </MemoryRouter>,
    );

    fillSignupForm({ birthDate: '2015-01-01' });
    fireEvent.click(screen.getByRole('button', { name: /^Create$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You must be 18 or older to create a ThirdPlace account.',
    );
    expect(screen.getByLabelText(/Date of birth/i)).toHaveAttribute('max');
  });

  it('sends adult birth-date attestation in signup metadata', async () => {
    const signUpMock = vi.mocked(supabase!.auth.signUp);
    signUpMock.mockResolvedValue({
      data: { user: { identities: [{ id: 'identity-1' }] }, session: null },
      error: null,
    } as never);

    render(
      <MemoryRouter initialEntries={['/signup']}>
        <SignUpPage />
      </MemoryRouter>,
    );

    fillSignupForm({ birthDate: '1990-05-10' });
    fireEvent.click(screen.getByRole('button', { name: /^Create$/i }));

    await waitFor(() => expect(signUpMock).toHaveBeenCalledTimes(1));
    expect(signUpMock).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'mary@example.com',
        options: expect.objectContaining({
          data: expect.objectContaining({
            full_name: 'Mary Ann',
            birth_date: '1990-05-10',
            age_18_plus: true,
          }),
        }),
      }),
    );
  });
});

describe('SignUpPage password security', () => {
  it('rejects weak passwords before calling Supabase and shows the policy hint', async () => {
    const signUpMock = vi.mocked(supabase!.auth.signUp);

    render(
      <MemoryRouter initialEntries={['/signup']}>
        <SignUpPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByText(/At least 10 characters, including uppercase, lowercase, and a number/i),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^Name$/i), { target: { value: 'Mary Ann' } });
    fireEvent.change(screen.getByLabelText(/^E-mail$/i), {
      target: { value: 'mary@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/Date of birth/i), {
      target: { value: '1990-05-10' },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: 'weakpassword' },
    });
    fireEvent.change(screen.getByLabelText(/^Confirm password$/i), {
      target: { value: 'weakpassword' },
    });
    fireEvent.click(screen.getByLabelText(/I accept the/i));
    fireEvent.click(screen.getByRole('button', { name: /^Create$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Password must include at least one lowercase letter, one uppercase letter, and one number.',
    );
    expect(signUpMock).not.toHaveBeenCalled();
  });

  it('rejects a password found in a known breach before calling Supabase', async () => {
    const signUpMock = vi.mocked(supabase!.auth.signUp);
    vi.mocked(checkPasswordBreached).mockResolvedValueOnce({ status: 'breached', count: 12 });

    render(
      <MemoryRouter initialEntries={['/signup']}>
        <SignUpPage />
      </MemoryRouter>,
    );

    fillSignupForm({ birthDate: '1990-05-10' });
    fireEvent.click(screen.getByRole('button', { name: /^Create$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This password has appeared in a known data breach. Please choose a different password.',
    );
    expect(signUpMock).not.toHaveBeenCalled();
  });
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

  it('enforces the password policy on reset-password before calling Supabase', async () => {
    const updateUserMock = vi.mocked(supabase!.auth.updateUser);

    render(
      <MemoryRouter initialEntries={['/reset-password']}>
        <SignInPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByText(/At least 10 characters, including uppercase, lowercase, and a number/i),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^New password$/i), {
      target: { value: 'short1A' },
    });
    fireEvent.change(screen.getByLabelText(/^Confirm new password$/i), {
      target: { value: 'short1A' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Update password/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Password must be at least 10 characters.',
    );
    expect(updateUserMock).not.toHaveBeenCalled();
  });
});
