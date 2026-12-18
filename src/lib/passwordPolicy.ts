export const PASSWORD_MIN_LENGTH = 10;

/**
 * Mirrors the Supabase Auth password policy configured for the project:
 * minimum 10 characters with at least one lowercase letter, one uppercase
 * letter, and one number.
 */
export function validatePasswordPolicy(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include at least one lowercase letter, one uppercase letter, and one number.';
  }
  return null;
}

export const PASSWORD_POLICY_HINT =
  'At least 10 characters, including uppercase, lowercase, and a number.';
