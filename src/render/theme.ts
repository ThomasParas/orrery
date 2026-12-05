import { NIGHT, PARCHMENT, type Palette } from './palette';

export type Theme = 'parchment' | 'night';

/** The key thomasparas.com uses; the orrery shares it so both stay in step. */
export const THEME_KEY = 'theme';

type ThemeStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function readTheme(storage: ThemeStorage): Theme {
  try {
    return storage.getItem(THEME_KEY) === 'light' ? 'parchment' : 'night';
  } catch {
    return 'night';
  }
}

export function writeTheme(storage: ThemeStorage, theme: Theme): void {
  try {
    storage.setItem(THEME_KEY, theme === 'parchment' ? 'light' : 'dark');
  } catch {
    // Storage full or blocked: the toggle still works for this visit.
  }
}

export function toggled(theme: Theme): Theme {
  return theme === 'night' ? 'parchment' : 'night';
}

/** The button names where it goes, as the site's toggle does. */
export function toggleLabel(theme: Theme): string {
  return theme === 'night' ? 'Praise the Sun' : 'Hail the Moon';
}

export function paletteFor(theme: Theme): Palette {
  return theme === 'parchment' ? PARCHMENT : NIGHT;
}
