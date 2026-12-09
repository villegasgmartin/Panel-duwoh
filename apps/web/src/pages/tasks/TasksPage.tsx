import { FormControlLabel, MenuItem, Switch } from '@mui/material';
import { listProjects } from '../../api/projects';
import { listTasks } from '../../api/tasks';
import { listTeam } from '../../api/users';
import { useApiData } from '../../shared/hooks/useApiData';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import { useUrlFilters } from '../../shared/hooks/useUrlFilters';
import { FilterBar, FilterSelect, PageHeader, PageShell, SearchField } from '../../shared/ui';
import { TaskBoardView } from './TaskBoardView';

const FILTER_KEYS = ['projectId', 'assigneeId', 'mine', 'q'] as const;

export default function TasksPage() {
  const { filters, setFilter, reset, active } = useUrlFilters(FILTER_KEYS);
  const q = useDebouncedValue(filters.q.trim());
  const projects = useApiData(() => listProjects(), 'projects');
  const team = useApiData(listTeam, 'team');
  const query = {
    projectId: filters.projectId,
    assigneeId: filters.mine === 'true' ? '' : filters.assigneeId,
    mine: filters.mine === 'true' ? 'true' : '',
    q,
  };

  return (
    <PageShell loading={!projects.data && !projects.error}>
      <PageHeader
        title="Tareas"
        description="El tablero de todos tus proyectos. Arrastrá las tarjetas para cambiarlas de columna."
      />
      <FilterBar onReset={active ? reset : undefined}>
        <SearchField
          value={filters.q}
          onChange={(value) => setFilter('q', value)}
          placeholder="Buscar tareas"
        />
        <FilterSelect
          label="Proyecto"
          value={filters.projectId}
          onChange={(value) => setFilter('projectId', value)}
        >
          <MenuItem value="">Todos</MenuItem>
          {(projects.data ?? []).map((project) => (
            <MenuItem key={project.id} value={project.id}>
              {project.name}
            </MenuItem>
          ))}
        </FilterSelect>
        <FilterSelect
          label="Responsable"
          value={filters.mine === 'true' ? '' : filters.assigneeId}
          onChange={(value) => setFilter('assigneeId', value)}
          minWidth={180}
        >
          <MenuItem value="">Todos</MenuItem>
          {(team.data ?? []).map((person) => (
            <MenuItem key={person.id} value={person.id}>
              {person.name}
            </MenuItem>
          ))}
        </FilterSelect>
        <FormControlLabel
          sx={{ ml: 0.5 }}
          control={
            <Switch
              size="small"
              checked={filters.mine === 'true'}
              onChange={(e) => setFilter('mine', e.target.checked ? 'true' : '')}
            />
          }
          label="Solo mías"
        />
      </FilterBar>
      <TaskBoardView
        load={() => listTasks(query)}
        loadKey={JSON.stringify(query)}
        projects={projects.data ?? []}
        showProject
      />
    </PageShell>
  );
}
