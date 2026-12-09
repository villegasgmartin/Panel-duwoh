import GroupRoundedIcon from '@mui/icons-material/GroupRounded';
import PersonSearchRoundedIcon from '@mui/icons-material/PersonSearchRounded';
import { ROLE_LABELS, ROLES, type AdminUser } from '@duwoh/shared';
import { MenuItem } from '@mui/material';
import { useMemo, useState } from 'react';
import { ApiRequestError } from '../../api/client';
import { listProjects } from '../../api/projects';
import { listUsers, resendInvitation } from '../../api/users';
import { useSession } from '../../session/useSession';
import { useApiData } from '../../shared/hooks/useApiData';
import { useUrlFilters } from '../../shared/hooks/useUrlFilters';
import {
  EmptyState,
  RowList,
  FilterBar,
  FilterSelect,
  PageAlert,
  PageHeader,
  PageShell,
  SearchField,
  Toast,
  useToast,
} from '../../shared/ui';
import { EditUserDialog } from './EditUserDialog';
import { InviteUserDialog } from './InviteUserDialog';
import { UserCard } from './UserCard';
import { UserProjectsDialog } from './UserProjectsDialog';
import { USER_STATE_LABELS, filterUsers, type UserState } from './userUtils';

const FILTER_KEYS = ['role', 'state', 'q'] as const;
const STATES = Object.keys(USER_STATE_LABELS) as UserState[];

export default function UsersPage() {
  const { user: me } = useSession();
  const users = useApiData(listUsers, 'users');
  const projects = useApiData(() => listProjects(), 'projects');
  const { filters, setFilter, reset, active } = useUrlFilters(FILTER_KEYS);
  const { toast, showToast, closeToast } = useToast();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [assigning, setAssigning] = useState<AdminUser | null>(null);

  const visible = useMemo(() => filterUsers(users.data ?? [], filters), [users.data, filters]);
  const replace = (updated: AdminUser) =>
    users.setData((prev) => prev?.map((item) => (item.id === updated.id ? updated : item)));

  const resend = async (user: AdminUser) => {
    try {
      await resendInvitation(user.id);
      showToast(`Invitación reenviada a ${user.email}.`);
    } catch (err) {
      showToast(err instanceof ApiRequestError ? err.message : 'No se pudo reenviar.', {
        severity: 'error',
      });
    }
  };

  return (
    <PageShell loading={users.loading && !users.data}>
      <PageHeader
        icon={<GroupRoundedIcon />}
        title="Usuarios"
        description="Invitaciones, roles y proyectos del equipo y de los clientes."
        actionLabel="Invitar usuario"
        onAction={() => setInviteOpen(true)}
      />
      <PageAlert message={users.error?.message} />

      <FilterBar onReset={active ? reset : undefined}>
        <SearchField
          value={filters.q}
          onChange={(value) => setFilter('q', value)}
          placeholder="Buscar por nombre o email"
        />
        <FilterSelect
          label="Rol"
          value={filters.role}
          onChange={(value) => setFilter('role', value)}
          minWidth={160}
        >
          <MenuItem value="">Todos</MenuItem>
          {ROLES.map((role) => (
            <MenuItem key={role} value={role}>
              {ROLE_LABELS[role]}
            </MenuItem>
          ))}
        </FilterSelect>
        <FilterSelect
          label="Estado"
          value={filters.state}
          onChange={(value) => setFilter('state', value)}
          minWidth={200}
        >
          <MenuItem value="">Todos</MenuItem>
          {STATES.map((state) => (
            <MenuItem key={state} value={state}>
              {USER_STATE_LABELS[state]}
            </MenuItem>
          ))}
        </FilterSelect>
      </FilterBar>

      {users.data && visible.length === 0 ? (
        <EmptyState
          icon={<PersonSearchRoundedIcon />}
          title={active ? 'Ningún usuario coincide' : 'Todavía no hay usuarios'}
          text={active ? 'Probá con otros filtros.' : 'Invitá a alguien del equipo o a un cliente.'}
        />
      ) : (
        <RowList label="Usuarios">
          {visible.map((user) => (
            <UserCard
              key={user.id}
              user={user}
              isSelf={user.id === me?.id}
              onEdit={() => setEditing(user)}
              onProjects={() => setAssigning(user)}
              onResend={() => void resend(user)}
            />
          ))}
        </RowList>
      )}

      <InviteUserDialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onInvited={(user) => {
          users.setData((prev) =>
            [...(prev ?? []), user].sort((a, b) => a.name.localeCompare(b.name)),
          );
          showToast(`Invitación enviada a ${user.email}.`);
        }}
      />
      {editing && (
        <EditUserDialog
          key={editing.id}
          user={editing}
          isSelf={editing.id === me?.id}
          onClose={() => setEditing(null)}
          onSaved={(user) => {
            replace(user);
            showToast('Usuario actualizado.');
          }}
        />
      )}
      {assigning && (
        <UserProjectsDialog
          key={assigning.id}
          user={assigning}
          projects={projects.data ?? []}
          loadingProjects={projects.loading}
          onClose={() => setAssigning(null)}
          onSaved={(user) => {
            replace(user);
            showToast('Proyectos actualizados.');
          }}
        />
      )}
      <Toast toast={toast} onClose={closeToast} />
    </PageShell>
  );
}
