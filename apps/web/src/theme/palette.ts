/**
 * Colores de Duwoh: violeta `#2E1941` y menta `#33FFBB` (de los logos).
 * Las superficies son grafito casi neutro (apenas teñido de violeta): el color lo llevan el
 * contenido y el acento, no el chrome.
 * - Claro: violeta como principal (botón, selección); menta solo en fondos suaves (sobre blanco
 *   no tiene contraste para texto).
 * - Oscuro: menta como principal, con texto grafito oscuro encima.
 */
export const BRAND = { violet: '#2E1941', mint: '#33FFBB' } as const;

/** Fuente mono para dominios, cifras y metadatos (la del sistema, sin descargas). */
export const MONO_FONT = 'ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace';

export interface AppColors {
  primary: string;
  primarySoft: string;
  /** Texto sobre `primary`. */
  onPrimary: string;
  accent: string;
  accentSoft: string;
  text: string;
  secondary: string;
  muted: string;
  background: string;
  surface: string;
  surfaceSoft: string;
  outline: string;
  borderSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  paused: string;
  pausedSoft: string;
}

export const lightColors: AppColors = {
  primary: BRAND.violet,
  primarySoft: 'rgba(46, 25, 65, 0.06)',
  onPrimary: '#FFFFFF',
  accent: BRAND.mint,
  accentSoft: 'rgba(51, 255, 187, 0.18)',

  text: '#18161C',
  secondary: '#55525C',
  muted: '#74717A',

  background: '#FAFAFA',
  surface: '#FFFFFF',
  surfaceSoft: '#F4F4F5',

  outline: '#E6E5E9',
  borderSoft: 'rgba(24, 22, 28, 0.08)',

  success: '#16A34A',
  successSoft: 'rgba(22, 163, 74, 0.10)',
  warning: '#B45309',
  warningSoft: 'rgba(180, 83, 9, 0.10)',
  danger: '#DC2626',
  dangerSoft: 'rgba(220, 38, 38, 0.08)',
  info: '#5B3FA0',
  infoSoft: 'rgba(91, 63, 160, 0.08)',
  paused: '#6B6873',
  pausedSoft: 'rgba(107, 104, 115, 0.10)',
};

export const darkColors: AppColors = {
  primary: BRAND.mint,
  primarySoft: 'rgba(51, 255, 187, 0.10)',
  onPrimary: '#0F0F11',
  accent: BRAND.mint,
  accentSoft: 'rgba(51, 255, 187, 0.12)',

  text: '#EDEDEF',
  secondary: '#A3A1A9',
  muted: '#86848C',

  background: '#141316',
  surface: '#1A191D',
  surfaceSoft: '#232226',

  outline: '#2C2B30',
  borderSoft: 'rgba(237, 237, 239, 0.08)',

  success: '#4CC38A',
  successSoft: 'rgba(76, 195, 138, 0.14)',
  warning: '#E5A84B',
  warningSoft: 'rgba(229, 168, 75, 0.14)',
  danger: '#E5484D',
  dangerSoft: 'rgba(229, 72, 77, 0.14)',
  info: '#B4A3E0',
  infoSoft: 'rgba(180, 163, 224, 0.12)',
  paused: '#9A98A0',
  pausedSoft: 'rgba(154, 152, 160, 0.12)',
};
