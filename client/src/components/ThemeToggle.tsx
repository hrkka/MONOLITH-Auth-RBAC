import { Moon, Sun } from 'lucide-react';
import type { ResolvedScheme } from '../hooks/useColorScheme';

interface ThemeToggleProps {
  scheme: ResolvedScheme;
  onToggle: () => void;
  variant?: 'default' | 'on-dark';
}

export function ThemeToggle({ scheme, onToggle, variant = 'default' }: ThemeToggleProps) {
  const isDark = scheme === 'dark';

  return (
    <button
      type="button"
      className={`theme-toggle-btn ${variant === 'on-dark' ? 'on-dark' : ''}`}
      onClick={onToggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {isDark ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
      <span>{isDark ? 'White Mode' : 'Black Mode'}</span>
    </button>
  );
}
