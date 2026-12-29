// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SignInPage } from './SignInPage';
import { formatSignUpError, SignUpPage } from './SignUpPage';
import { supabase } from '../supabaseClient';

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

describe('SignUpPage date of birth and errors', () => {
  it('maps database trigger and auth errors to friendly messages', () => {
    expect(formatSignUpError('birth_date is required')).toMatch(/date of birth/i);
    expect(formatSignUpError('User must be 18 or older')).toMatch(/18 or older/i);
    expect(formatSignUpError('Database error saving new user')).toMatch(/date of birth/i);
    expect(formatSignUpError('User already registered')).toMatch(/already exists/i);
    expect(formatSignUpError('Email rate limit exceeded')).toMatch(/too many/i);
  });

  it('rejects underage DOB and sends birth_date metadata when 18+', async () => {
    const signUpMock = vi.mocked(supabase!.auth.signUp);
    signUpMock.mockReset();
    signUpMock.mockResolvedValue({
      data: { user: { id: 'u1', identities: [{}] }, session: null },
      error: null,
    } as never);

    render(
      <MemoryRouter initialEntries={['/signup']}>
        <SignUpPage />
      </MemoryRouter>,
    );

    const dobInput = screen.getByLabelText(/^Date of birth$/i);
    expect(dobInput).toHaveAttribute('type', 'date');
    expect(dobInput).toHaveAttribute('required');

    fireEvent.change(screen.getByLabelText(/^Name$/i), { target: { value: 'Wanjiku' } });
    fireEvent.change(screen.getByLabelText(/^E-mail$/i), { target: { value: 'wanjiku@example.com' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'StrongPass123!' } });
    fireEvent.change(screen.getByLabelText(/^Confirm password$/i), { target: { value: 'StrongPass123!' } });
    fireEvent.click(screen.getByLabelText(/I confirm that I am 18 years of age or older/i));
    fireEvent.click(screen.getByLabelText(/I accept the/i));

    const recentYear = new Date().getUTCFullYear() - 12;
    fireEvent.change(dobInput, { target: { value: `${recentYear}-06-15` } });
    fireEvent.click(screen.getByRole('button', { name: /^Create$/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/18 or older/i);
    expect(signUpMock).not.toHaveBeenCalled();

    fireEvent.change(dobInput, { target: { value: '1995-04-20' } });
    fireEvent.click(screen.getByRole('button', { name: /^Create$/i }));

    await vi.waitFor(() => expect(signUpMock).toHaveBeenCalledTimes(1));
    expect(signUpMock).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          data: expect.objectContaining({
            full_name: 'Wanjiku',
            birth_date: '1995-04-20',
          }),
        }),
      }),
    );
  });

  it('reports unchecked terms checkbox error concurrently even when password is invalid', async () => {
    render(
      <MemoryRouter initialEntries={['/signup']}>
        <SignUpPage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/^Name$/i), { target: { value: 'Wanjiku' } });
    fireEvent.change(screen.getByLabelText(/^E-mail$/i), { target: { value: 'wanjiku@example.com' } });
    fireEvent.change(screen.getByLabelText(/^Date of birth$/i), { target: { value: '1995-04-20' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'short' } });
    fireEvent.change(screen.getByLabelText(/^Confirm password$/i), { target: { value: 'short' } });
    fireEvent.click(screen.getByLabelText(/I confirm that I am 18 years of age or older/i));
    // Intentionally leave Terms unchecked

    fireEvent.click(screen.getByRole('button', { name: /^Create$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/at least 10 characters/i);
    expect(screen.getByRole('alert')).toHaveTextContent(/Terms & Conditions/i);
    expect(screen.getByLabelText(/^Password$/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/I accept the/i)).toHaveAttribute('aria-invalid', 'true');
  });
});

