import AssignmentRoundedIcon from '@mui/icons-material/AssignmentRounded';
import BusinessRoundedIcon from '@mui/icons-material/BusinessRounded';
import DashboardRoundedIcon from '@mui/icons-material/DashboardRounded';
import FolderRoundedIcon from '@mui/icons-material/FolderRounded';
import GroupRoundedIcon from '@mui/icons-material/GroupRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import type { Role } from '@duwoh/shared';
import type { ReactNode } from 'react';

export interface NavSection {
  path: string;
  title: string;
  icon: ReactNode;
  /** Roles que ven la sección en el menú. La API igual valida cada request. */
  roles: readonly Role[];
}

const STAFF: readonly Role[] = ['admin', 'member'];

/** Menú lateral del equipo. El cliente no tiene menú: solo su vista de avance. */
export const NAV_SECTIONS: readonly NavSection[] = [
  { path: '/', title: 'Inicio', icon: <DashboardRoundedIcon />, roles: STAFF },
  { path: '/clientes', title: 'Clientes', icon: <BusinessRoundedIcon />, roles: STAFF },
  { path: '/proyectos', title: 'Proyectos', icon: <FolderRoundedIcon />, roles: STAFF },
  { path: '/tareas', title: 'Tareas', icon: <AssignmentRoundedIcon />, roles: STAFF },
  { path: '/tiempo', title: 'Tiempo', icon: <ScheduleRoundedIcon />, roles: ['admin'] },
  { path: '/usuarios', title: 'Usuarios', icon: <GroupRoundedIcon />, roles: ['admin'] },
];

export const sectionsFor = (role: Role) =>
  NAV_SECTIONS.filter((section) => section.roles.includes(role));

/** `/` solo está activo en el inicio; el resto también en sus subrutas (`/clientes/:id`). */
export const isSectionActive = (sectionPath: string, pathname: string) =>
  sectionPath === '/'
    ? pathname === '/'
    : pathname === sectionPath || pathname.startsWith(`${sectionPath}/`);

/** A dónde va cada rol al entrar. */
export const homeFor = (role: Role) => (role === 'client' ? '/avance' : '/');
