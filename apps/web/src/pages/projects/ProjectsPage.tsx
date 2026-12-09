import FolderOffRoundedIcon from '@mui/icons-material/FolderOffRounded';
import { PROJECT_STATUS_LABELS, PROJECT_STATUSES } from '@duwoh/shared';
import { FormControlLabel, MenuItem, Switch } from '@mui/material';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listClients } from '../../api/clients';
import { listProjects } from '../../api/projects';
import { useSession } from '../../session/useSession';
import { useApiData } from '../../shared/hooks/useApiData';
import { useUrlFilters } from '../../shared/hooks/useUrlFilters';
import {
  EmptyState,
  FilterBar,
  FilterSelect,
  PageAlert,
  PageHeader,
  PageShell,
  RowList,
} from '../../shared/ui';
import { ProjectFormDialog } from './ProjectFormDialog';
import { ProjectRow } from './ProjectRow';

const FILTER_KEYS = ['status', 'clientId', 'archived'] as const;

export default function ProjectsPage() {
  const { user } = useSession();
  const isAdmin = user?.role === 'admin';
  const navigate = useNavigate();
  const { filters, setFilter, reset, active } = useUrlFilters(FILTER_KEYS);
  const [creating, setCreating] = useState(false);

  const query = {
    status: filters.status,
    clientId: filters.clientId,
    // Solo admin: la API le responde 403 a un member que pida archivados.
    archived: isAdmin && filters.archived === 'true' ? 'true' : '',
  };
  const projects = useApiData(() => listProjects(query), JSON.stringify(query));
  const clients = useApiData(() => listClients({}), 'clients');
  const clientRefs = useMemo(
    () => (clients.data ?? []).map((client) => ({ id: client.id, name: client.name })),
    [clients.data],
  );

  return (
    <PageShell loading={projects.loading && !projects.data}>
      <PageHeader
        title="Proyectos"
        description={
          isAdmin ? 'Todos los proyectos de Duwoh.' : 'Los proyectos en los que trabajás.'
        }
        {...(isAdmin ? { actionLabel: 'Nuevo proyecto', onAction: () => setCreating(true) } : {})}
      />
      <PageAlert message={projects.error?.message} />

      <FilterBar onReset={active ? reset : undefined}>
        <FilterSelect
          label="Estado"
          value={filters.status}
          onChange={(value) => setFilter('status', value)}
          minWidth={150}
        >
          <MenuItem value="">Todos</MenuItem>
          {PROJECT_STATUSES.map((status) => (
            <MenuItem key={status} value={status}>
              {PROJECT_STATUS_LABELS[status]}
            </MenuItem>
          ))}
        </FilterSelect>
        <FilterSelect
          label="Cliente"
          value={filters.clientId}
          onChange={(value) => setFilter('clientId', value)}
          minWidth={200}
        >
          <MenuItem value="">Todos</MenuItem>
          {clientRefs.map((client) => (
            <MenuItem key={client.id} value={client.id}>
              {client.name}
            </MenuItem>
          ))}
        </FilterSelect>
        {isAdmin && (
          <FormControlLabel
            sx={{ ml: 0.5 }}
            control={
              <Switch
                size="small"
                checked={filters.archived === 'true'}
                onChange={(e) => setFilter('archived', e.target.checked ? 'true' : '')}
              />
            }
            label="Mostrar archivados"
          />
        )}
      </FilterBar>

      {projects.data && projects.data.length === 0 ? (
        <EmptyState
          icon={<FolderOffRoundedIcon />}
          title={active ? 'Ningún proyecto coincide' : 'Todavía no hay proyectos'}
          text={
            active
              ? 'Probá con otros filtros'
              : isAdmin
                ? 'Creá el primero y sumale su equipo'
                : 'Cuando te sumen a un proyecto, aparece acá'
          }
        />
      ) : (
        <RowList label="Proyectos">
          {(projects.data ?? []).map((project) => (
            <ProjectRow key={project.id} project={project} />
          ))}
        </RowList>
      )}

      {creating && (
        <ProjectFormDialog
          isAdmin={isAdmin}
          clients={clientRefs}
          onClose={() => setCreating(false)}
          onSaved={(project) => void navigate(`/proyectos/${project.id}`)}
        />
      )}
    </PageShell>
  );
}
