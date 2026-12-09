import FolderRoundedIcon from '@mui/icons-material/FolderRounded';
import { Box, Typography, type SxProps, type Theme } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useState } from 'react';
import { isDark } from './styles';

/** Lo mínimo para dibujar un proyecto: sirve tanto `Project` como una referencia con color. */
export interface ProjectLike {
  name: string;
  color?: string | null;
  logoUrl?: string | null;
}

interface ProjectAvatarProps {
  project: ProjectLike;
  size?: number;
  shadow?: boolean;
  sx?: SxProps<Theme>;
}

/** Logo del proyecto o, si no tiene (o no carga), su inicial sobre el color del proyecto. */
export function ProjectAvatar({ project, size = 52, shadow = false, sx }: ProjectAvatarProps) {
  const theme = useTheme();
  const color = project.color ?? theme.palette.primary.main;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showLogo = Boolean(project.logoUrl) && failedUrl !== project.logoUrl;
  const letter = project.name.trim().charAt(0).toUpperCase();
  const dark = isDark(theme);

  return (
    <Box
      sx={[
        {
          width: size,
          height: size,
          flexShrink: 0,
          borderRadius: `${size < 32 ? Math.round(size * 0.3) : Math.max(14, Math.round(size / 3.3))}px`,
          border: `1px solid ${alpha(color, dark ? 0.38 : 0.18)}`,
          backgroundColor: dark ? alpha('#F7F3FC', 0.94) : alpha(color, 0.1),
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          boxShadow: shadow
            ? dark
              ? '0 12px 24px rgba(0,0,0,0.24)'
              : `0 12px 24px ${alpha(color, 0.13)}`
            : 'none',
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {showLogo && project.logoUrl ? (
        <Box
          component="img"
          src={project.logoUrl}
          alt=""
          onError={() => setFailedUrl(project.logoUrl ?? null)}
          sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      ) : letter ? (
        <Typography
          aria-hidden
          sx={{ color, fontSize: size * 0.4, fontWeight: 500, lineHeight: 1 }}
        >
          {letter}
        </Typography>
      ) : (
        <FolderRoundedIcon sx={{ color, fontSize: size * 0.5 }} />
      )}
    </Box>
  );
}
