import { createTheme, type Theme } from '@mui/material/styles';
import { darkColors, lightColors, MONO_FONT, type AppColors } from './palette';

export type ThemeMode = 'light' | 'dark';

declare module '@mui/material/styles' {
  interface Palette {
    /** Colores propios del panel (misma estructura que CodeDesk). */
    app: AppColors;
  }
  interface PaletteOptions {
    app?: AppColors;
  }
}

export function getAppTheme(mode: ThemeMode): Theme {
  const isDark = mode === 'dark';
  const c = isDark ? darkColors : lightColors;

  return createTheme({
    palette: {
      mode,
      primary: { main: c.primary, contrastText: c.onPrimary },
      success: { main: c.success },
      warning: { main: c.warning },
      error: { main: c.danger },
      info: { main: c.info },
      background: { default: c.background, paper: c.surface },
      text: { primary: c.text, secondary: c.secondary },
      divider: c.borderSoft,
      app: c,
    },
    typography: {
      fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
      button: { textTransform: 'none', fontWeight: 500 },
      fontWeightBold: 500,
    },
    shape: { borderRadius: 10 },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          '*': { boxSizing: 'border-box' },
          html: { width: '100%', minHeight: '100%', margin: 0, padding: 0 },
          body: {
            width: '100%',
            minHeight: '100%',
            margin: 0,
            padding: 0,
            backgroundColor: c.background,
            color: c.text,
            overscrollBehavior: 'none',
            fontFeatureSettings: '"cv11"',
          },
          'code, kbd, samp': { fontFamily: MONO_FONT },
          ':focus-visible': {
            outline: `2px solid ${c.primary}`,
            outlineOffset: 2,
          },
          '#root': { width: '100%', minHeight: '100vh' },
          '::-webkit-scrollbar': { width: '8px', height: '8px' },
          '::-webkit-scrollbar-track': { background: c.background },
          '::-webkit-scrollbar-thumb': {
            background: isDark ? '#323136' : '#D9D8DD',
            borderRadius: '999px',
          },
        },
      },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: '10px',
            boxShadow: 'none',
            transition:
              'background-color 160ms ease-out, border-color 160ms ease-out, color 160ms ease-out, transform 120ms ease-out',
            '&:active': { transform: 'scale(0.98)' },
          },
        },
      },
      MuiChip: { styleOverrides: { root: { fontWeight: 500, borderRadius: '6px' } } },
    },
  });
}
