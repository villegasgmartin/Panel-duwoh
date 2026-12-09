import { alpha } from '@mui/material/styles';
import type { CSSProperties } from 'react';

/** Colores fijos de las pantallas de acceso: siempre oscuras, sobre violeta Duwoh. */
export const AUTH = {
  mint: '#33FFBB',
  violet: '#2E1941',
  onMint: '#1A0F24',
  text: '#F7F3FC',
  soft: 'rgba(235, 225, 248, 0.76)',
  muted: 'rgba(200, 186, 222, 0.78)',
  line: 'rgba(200, 180, 230, 0.16)',
  glass: 'rgba(26, 16, 37, 0.62)',
} as const;

export const vClamp = (min: number, vh: number, max: number) =>
  `clamp(${min}px, ${vh}vh, ${max}px)`;

/** Animación de entrada escalonada. */
export const rise = (delay: number): { className: string; style: CSSProperties } => ({
  className: 'auth-rise',
  style: { animationDelay: `${delay}ms` },
});

export const authFieldSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: '14px',
    backgroundColor: 'rgba(13, 6, 20, 0.55)',
    '& fieldset': { borderColor: AUTH.line },
    '&:hover fieldset': { borderColor: alpha(AUTH.mint, 0.4) },
    '&.Mui-focused fieldset': { borderColor: AUTH.mint },
  },
} as const;

export const authSubmitSx = {
  height: vClamp(46, 6.4, 52),
  borderRadius: '16px',
  fontSize: '1rem',
  fontWeight: 800,
  color: AUTH.onMint,
  background: `linear-gradient(135deg, ${AUTH.mint} 0%, #2BE0A4 100%)`,
  boxShadow: `0 14px 34px ${alpha(AUTH.mint, 0.25)}, inset 0 1px 0 rgba(255,255,255,0.3)`,
  transition: 'transform 180ms ease, box-shadow 180ms ease, filter 180ms ease',
  '& .MuiButton-endIcon': { transition: 'transform 180ms ease' },
  '&:hover': {
    transform: 'translateY(-1px)',
    filter: 'brightness(1.05)',
    boxShadow: `0 18px 40px ${alpha(AUTH.mint, 0.35)}, inset 0 1px 0 rgba(255,255,255,0.3)`,
    '& .MuiButton-endIcon': { transform: 'translateX(3px)' },
  },
  '&.Mui-disabled': { color: AUTH.onMint, opacity: 0.7 },
} as const;

export const authLinkSx = {
  color: AUTH.mint,
  fontWeight: 700,
  textDecoration: 'none',
  '&:hover': { textDecoration: 'underline' },
} as const;
