export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too weak' | 'Weak' | 'Fair' | 'Strong' | 'Very strong';
  feedback: string[];
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const feedback: string[] = [];
  if (!password) {
    return { score: 0, label: 'Too weak', feedback: ['Enter a password of at least 8 characters.'] };
  }

  let points = 0;
  if (password.length >= 8) points += 1;
  else feedback.push('Use at least 8 characters.');

  if (password.length >= 12) points += 1;

  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) points += 1;
  else feedback.push('Mix uppercase and lowercase letters.');

  if (/\d/.test(password)) points += 1;
  else feedback.push('Add at least one number.');

  if (/[^A-Za-z0-9]/.test(password)) points += 1;
  else feedback.push('Include a symbol (for example !, @, or #).');

  const score = Math.min(4, Math.max(0, points - (password.length < 8 ? 1 : 0))) as 0 | 1 | 2 | 3 | 4;
  const labels: PasswordStrengthResult['label'][] = [
    'Too weak',
    'Weak',
    'Fair',
    'Strong',
    'Very strong',
  ];

  return {
    score,
    label: labels[score],
    feedback,
  };
}
