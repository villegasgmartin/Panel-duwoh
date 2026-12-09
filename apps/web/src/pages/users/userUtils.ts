import type { AdminUser, Role } from '@duwoh/shared';

export type UserState = 'active' | 'pending' | 'inactive';

export const USER_STATE_LABELS: Record<UserState, string> = {
  active: 'Activo',
  pending: 'Invitación pendiente',
  inactive: 'Desactivado',
};

export const userState = (user: AdminUser): UserState =>
  !user.isActive ? 'inactive' : user.invitationPending ? 'pending' : 'active';

/** Roles a los que puede pasar: entre el equipo y `client` no se cambia (la API responde 409). */
export const rolesFor = (current: Role): Role[] =>
  current === 'client' ? ['client'] : ['admin', 'member'];

export interface UserFilters {
  role: string;
  state: string;
  q: string;
}

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** El listado de usuarios es chico: se filtra en el front. */
export function filterUsers(users: AdminUser[], { role, state, q }: UserFilters): AdminUser[] {
  const query = normalize(q.trim());
  return users.filter(
    (user) =>
      (!role || user.role === role) &&
      (!state || userState(user) === state) &&
      (!query || normalize(`${user.name} ${user.email}`).includes(query)),
  );
}
