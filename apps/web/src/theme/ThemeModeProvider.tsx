import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/inter/900.css';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { readStorage, writeStorage } from '../shared/utils/storage';
import { getAppTheme, type ThemeMode } from './theme';
import { ThemeModeContext } from './useThemeMode';

const STORAGE_KEY = 'duwoh_theme_mode';

const initialMode = (): ThemeMode => (readStorage(STORAGE_KEY) === 'light' ? 'light' : 'dark');

/** Tema claro/oscuro (oscuro por defecto). La preferencia queda en localStorage. */
export function ThemeModeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>(initialMode);
  const theme = useMemo(() => getAppTheme(mode), [mode]);

  useEffect(() => {
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme.palette.app.background);
  }, [theme]);

  const setThemeMode = useCallback((next: ThemeMode) => {
    writeStorage(STORAGE_KEY, next);
    setMode(next);
  }, []);

  const value = useMemo(
    () => ({
      mode,
      isDark: mode === 'dark',
      setThemeMode,
      toggleThemeMode: () => setThemeMode(mode === 'dark' ? 'light' : 'dark'),
    }),
    [mode, setThemeMode],
  );

  return (
    <ThemeModeContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ThemeModeContext.Provider>
  );
}
