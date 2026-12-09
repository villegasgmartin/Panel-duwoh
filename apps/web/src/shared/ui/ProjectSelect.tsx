import FolderOffRoundedIcon from '@mui/icons-material/FolderOffRounded';
import {
  Autocomplete,
  Box,
  Chip,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useId, type ReactNode } from 'react';
import { ProjectAvatar, type ProjectLike } from './ProjectAvatar';
import { Stack } from './Stack';
import { getMenuProps, getSoftBackground } from './styles';

type SelectableProject = ProjectLike & { id: string };

export function ProjectOption({ project, size = 24 }: { project: ProjectLike; size?: number }) {
  return (
    <Stack direction="row" alignItems="center" spacing={1.1} sx={{ minWidth: 0 }}>
      <ProjectAvatar project={project} size={size} sx={{ border: 'none' }} />
      <Typography
        component="span"
        noWrap
        sx={{ fontWeight: 500, fontSize: 'inherit', lineHeight: 1.2 }}
      >
        {project.name}
      </Typography>
    </Stack>
  );
}

export function IconOption({
  icon = <FolderOffRoundedIcon />,
  label,
  size = 24,
}: {
  icon?: ReactNode;
  label: string;
  size?: number;
}) {
  const theme = useTheme();
  return (
    <Stack direction="row" alignItems="center" spacing={1.1}>
      <Box
        sx={{
          width: size,
          height: size,
          flexShrink: 0,
          borderRadius: `${Math.round(size * 0.3)}px`,
          display: 'grid',
          placeItems: 'center',
          color: theme.palette.app.secondary,
          backgroundColor: getSoftBackground(theme),
          border: `1px solid ${theme.palette.app.borderSoft}`,
          '& svg': { fontSize: size * 0.62 },
        }}
      >
        {icon}
      </Box>
      <Typography component="span" sx={{ fontWeight: 500, fontSize: 'inherit', lineHeight: 1.2 }}>
        {label}
      </Typography>
    </Stack>
  );
}

interface ProjectSelectProps {
  projects: SelectableProject[];
  value: string;
  onChange: (id: string) => void;
  label?: string;
  /** Opción vacía ("Sin proyecto", "Todos"). Sin ella, hay que elegir uno. */
  emptyLabel?: string;
  disabled?: boolean;
  size?: 'small' | 'medium';
}

/** Selector de un proyecto, con su avatar. */
export function ProjectSelect({
  projects,
  value,
  onChange,
  label = 'Proyecto',
  emptyLabel,
  disabled = false,
  size = 'medium',
}: ProjectSelectProps) {
  const theme = useTheme();
  const labelId = useId();
  return (
    <FormControl fullWidth size={size} sx={{ minWidth: 0 }}>
      <InputLabel id={labelId}>{label}</InputLabel>
      <Select
        labelId={labelId}
        label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        MenuProps={getMenuProps(theme)}
        sx={{
          borderRadius: '12px',
          '& .MuiSelect-select': { display: 'flex', alignItems: 'center', minWidth: 0 },
        }}
      >
        {emptyLabel !== undefined && (
          <MenuItem value="">
            <IconOption label={emptyLabel} />
          </MenuItem>
        )}
        {projects.map((project) => (
          <MenuItem key={project.id} value={project.id}>
            <ProjectOption project={project} />
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

interface ProjectMultiSelectProps {
  projects: SelectableProject[];
  value: string[];
  onChange: (ids: string[]) => void;
  label?: string;
  disabled?: boolean;
  loading?: boolean;
}

/** Varios proyectos, con búsqueda (asignar proyectos a un usuario). */
export function ProjectMultiSelect({
  projects,
  value,
  onChange,
  label = 'Proyectos',
  disabled = false,
  loading = false,
}: ProjectMultiSelectProps) {
  const selected = projects.filter((project) => value.includes(project.id));
  return (
    <Autocomplete
      multiple
      disableCloseOnSelect
      options={projects}
      value={selected}
      loading={loading}
      disabled={disabled}
      onChange={(_, next) => onChange(next.map((project) => project.id))}
      getOptionLabel={(project) => project.name}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      noOptionsText="No hay proyectos"
      loadingText="Cargando…"
      renderOption={({ key, ...props }, project) => (
        <li key={key} {...props}>
          <ProjectOption project={project} />
        </li>
      )}
      renderValue={(items, getItemProps) =>
        items.map((project, index) => {
          const { key, ...itemProps } = getItemProps({ index });
          return (
            <Chip
              key={key}
              {...itemProps}
              size="small"
              label={project.name}
              icon={
                <ProjectAvatar
                  project={project}
                  size={18}
                  sx={{ border: 'none', ml: '4px !important' }}
                />
              }
            />
          );
        })
      }
      renderInput={(params) => <TextField {...params} label={label} />}
    />
  );
}
