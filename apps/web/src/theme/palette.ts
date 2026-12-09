/**
 * Colores de Duwoh: violeta `#2E1941` y menta `#33FFBB` (de los logos).
 * - Claro: violeta como principal; menta solo en acentos y fondos suaves (sobre blanco no tiene
 *   contraste para texto).
 * - Oscuro: superficies violetas derivadas de `#2E1941` y menta como principal, con texto violeta
 *   oscuro encima.
 * Misma estructura que `palette.app` de CodeDesk; cambian los valores.
 */
export const BRAND = { violet: '#2E1941', mint: '#33FFBB' } as const;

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
  primarySoft: 'rgba(46, 25, 65, 0.07)',
  onPrimary: '#FFFFFF',
  accent: BRAND.mint,
  accentSoft: 'rgba(51, 255, 187, 0.18)',

  text: '#1A1026',
  secondary: '#5E5470',
  muted: '#8E86A0',

  background: '#F6F4FA',
  surface: '#FFFFFF',
  surfaceSoft: '#EFEBF6',

  outline: '#E4DEEE',
  borderSoft: 'rgba(46, 25, 65, 0.10)',

  success: '#0F8A5F',
  successSoft: 'rgba(15, 138, 95, 0.10)',
  warning: '#B45309',
  warningSoft: 'rgba(180, 83, 9, 0.10)',
  danger: '#DC2626',
  dangerSoft: 'rgba(220, 38, 38, 0.08)',
  info: '#5B3FA0',
  infoSoft: 'rgba(91, 63, 160, 0.10)',
  paused: '#6B6480',
  pausedSoft: 'rgba(107, 100, 128, 0.10)',
};

export const darkColors: AppColors = {
  primary: BRAND.mint,
  primarySoft: 'rgba(51, 255, 187, 0.12)',
  onPrimary: '#1A0F24',
  accent: BRAND.mint,
  accentSoft: 'rgba(51, 255, 187, 0.14)',

  text: '#F3EEFA',
  secondary: '#B7A9CC',
  muted: '#7D6F92',

  background: '#110919',
  surface: '#1A1025',
  surfaceSoft: '#241634',

  outline: '#33224A',
  borderSoft: 'rgba(200, 180, 230, 0.12)',

  success: '#34D399',
  successSoft: 'rgba(52, 211, 153, 0.15)',
  warning: '#FBBF24',
  warningSoft: 'rgba(251, 191, 36, 0.15)',
  danger: '#F87171',
  dangerSoft: 'rgba(248, 113, 113, 0.15)',
  info: '#B69CFF',
  infoSoft: 'rgba(182, 156, 255, 0.15)',
  paused: '#A39BB5',
  pausedSoft: 'rgba(163, 155, 181, 0.14)',
};
