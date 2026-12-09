import type { ClientStatus, ProjectStatus } from '@duwoh/shared';
import type { Theme } from '@mui/material/styles';

export const clientStatusColor = (theme: Theme, status: ClientStatus) =>
  ({
    activo: theme.palette.app.success,
    pausado: theme.palette.app.warning,
    baja: theme.palette.app.paused,
  })[status];

export const projectStatusColor = (theme: Theme, status: ProjectStatus) =>
  ({
    activo: theme.palette.app.success,
    pausado: theme.palette.app.warning,
    finalizado: theme.palette.app.info,
  })[status];
