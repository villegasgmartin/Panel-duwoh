import { MenuItem } from '@mui/material';
import { listClients } from '../../api/clients';
import { listProjects } from '../../api/projects';
import { listUsers } from '../../api/users';
import { useApiData } from '../../shared/hooks/useApiData';
import { FilterBar, FilterSelect } from '../../shared/ui';
import { DateField } from '../../shared/ui/DateField';
import { RANGE_LABELS, RANGE_PRESETS, type RangePreset } from './timeReport';

export const TIME_FILTER_KEYS = [
  'rango',
  'desde',
  'hasta',
  'projectId',
  'clientId',
  'userId',
  'groupBy',
  'page',
] as const;
export type TimeFilterKey = (typeof TIME_FILTER_KEYS)[number];

interface TimeFiltersProps {
  filters: Record<TimeFilterKey, string>;
  preset: RangePreset;
  setFilter: (key: TimeFilterKey, value: string) => void;
  onReset: (() => void) | undefined;
}

/** Rango, proyecto (también archivados), cliente y persona (también desactivadas). */
export function TimeFilters({ filters, preset, setFilter, onReset }: TimeFiltersProps) {
  const projects = useApiData(() => listProjects({ archived: 'true' }), 'time:projects');
  const clients = useApiData(() => listClients({}), 'time:clients');
  const users = useApiData(listUsers, 'time:users');
  // Cambiar un filtro vuelve a la primera página.
  const change = (key: TimeFilterKey, value: string) => {
    setFilter(key, value);
    if (filters.page) setFilter('page', '');
  };

  return (
    <FilterBar onReset={onReset}>
      <FilterSelect label="Rango" value={preset} onChange={(value) => change('rango', value)}>
        {RANGE_PRESETS.map((value) => (
          <MenuItem key={value} value={value}>
            {RANGE_LABELS[value]}
          </MenuItem>
        ))}
      </FilterSelect>
      {preset === 'personalizado' && (
        <>
          <DateField
            label="Desde"
            size="small"
            value={filters.desde}
            onChange={(value) => change('desde', value)}
          />
          <DateField
            label="Hasta"
            size="small"
            value={filters.hasta}
            onChange={(value) => change('hasta', value)}
          />
        </>
      )}
      <FilterSelect
        label="Proyecto"
        value={filters.projectId}
        onChange={(value) => change('projectId', value)}
      >
        <MenuItem value="">Todos</MenuItem>
        {(projects.data ?? []).map((project) => (
          <MenuItem key={project.id} value={project.id}>
            {project.name}
            {project.archivedAt ? ' (archivado)' : ''}
          </MenuItem>
        ))}
      </FilterSelect>
      <FilterSelect
        label="Cliente"
        value={filters.clientId}
        onChange={(value) => change('clientId', value)}
      >
        <MenuItem value="">Todos</MenuItem>
        {(clients.data ?? []).map((client) => (
          <MenuItem key={client.id} value={client.id}>
            {client.name}
          </MenuItem>
        ))}
      </FilterSelect>
      <FilterSelect
        label="Persona"
        value={filters.userId}
        onChange={(value) => change('userId', value)}
      >
        <MenuItem value="">Todas</MenuItem>
        {(users.data ?? [])
          .filter((user) => user.role !== 'client')
          .map((user) => (
            <MenuItem key={user.id} value={user.id}>
              {user.name}
              {user.isActive ? '' : ' (desactivada)'}
            </MenuItem>
          ))}
      </FilterSelect>
    </FilterBar>
  );
}
