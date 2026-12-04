import { useState } from 'react';
import { loadTheme, saveTheme, type ThemeChoice } from '../lib/storage';

const NEXT: Record<ThemeChoice, ThemeChoice> = { system: 'light', light: 'dark', dark: 'system' };
const LABEL: Record<ThemeChoice, string> = { system: '◐ Auto', light: '☀ Jasny', dark: '☾ Ciemny' };

export function applyTheme(theme: ThemeChoice): void {
  const root = document.documentElement;
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<ThemeChoice>(loadTheme);
  const change = () => {
    const next = NEXT[theme];
    setTheme(next);
    saveTheme(next);
    applyTheme(next);
  };
  return (
    <button type="button" className="chip" onClick={change} title="Motyw: automatyczny / jasny / ciemny">
      {LABEL[theme]}
    </button>
  );
}
