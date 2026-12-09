import { Stack as MuiStack, type StackProps as MuiStackProps } from '@mui/material';
import type { CSSProperties } from 'react';
import type { ResponsiveStyleValue } from '@mui/system';

export type StackProps = MuiStackProps & {
  alignItems?: ResponsiveStyleValue<CSSProperties['alignItems']>;
  justifyContent?: ResponsiveStyleValue<CSSProperties['justifyContent']>;
  flexWrap?: ResponsiveStyleValue<CSSProperties['flexWrap']>;
};

/** Stack de MUI con `alignItems`, `justifyContent` y `flexWrap` como props (MUI ya no las acepta). */
export function Stack({ alignItems, justifyContent, flexWrap, sx, ...props }: StackProps) {
  return (
    <MuiStack
      {...props}
      sx={[{ alignItems, justifyContent, flexWrap }, ...(Array.isArray(sx) ? sx : [sx])]}
    />
  );
}
