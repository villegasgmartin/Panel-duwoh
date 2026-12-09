import type { ClientStatus, ProjectStatus, TaskStatus } from '@duwoh/shared';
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

export const taskStatusColor = (theme: Theme, status: TaskStatus) =>
  ({
    en_progreso: theme.palette.app.info,
    pendiente: theme.palette.app.paused,
    pausada: theme.palette.app.warning,
    completada: theme.palette.app.success,
  })[status];
