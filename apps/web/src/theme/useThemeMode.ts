import { createContext, useContext } from 'react';
import type { ThemeMode } from './theme';

export interface ThemeModeValue {
  mode: ThemeMode;
  isDark: boolean;
  setThemeMode: (mode: ThemeMode) => void;
  toggleThemeMode: () => void;
}

export const ThemeModeContext = createContext<ThemeModeValue | null>(null);

export function useThemeMode(): ThemeModeValue {
  const value = useContext(ThemeModeContext);
  if (!value) throw new Error('useThemeMode debe usarse dentro de ThemeModeProvider');
  return value;
}
