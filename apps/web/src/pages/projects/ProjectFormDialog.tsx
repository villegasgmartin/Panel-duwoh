import FolderRoundedIcon from '@mui/icons-material/FolderRounded';
import {
  PROJECT_STATUS_LABELS,
  PROJECT_STATUSES,
  PROJECT_TYPE_LABELS,
  PROJECT_TYPES,
  type Project,
  type ProjectStatus,
  type ProjectType,
  type Ref,
} from '@duwoh/shared';
import { Box, FormControlLabel, MenuItem, Switch, TextField } from '@mui/material';
import { useState, type FormEvent } from 'react';
import { ApiRequestError } from '../../api/client';
import { createProject, updateProject } from '../../api/projects';
import { FormDialog } from '../../shared/ui';
import { ColorPicker } from './ColorPicker';
import {
  emptyProjectForm,
  formToCreate,
  formToUpdate,
  projectToForm,
  type ProjectFormState,
} from './projectForm';

interface ProjectFormDialogProps {
  /** Sin proyecto: alta (solo admin). Montar con `key` para arrancar con sus datos. */
  project?: Project | undefined;
  isAdmin: boolean;
  /** Clientes para elegir (solo admin). */
  clients: Ref[];
  onClose: () => void;
  onSaved: (project: Project) => void;
}

const grid = { display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } };

export function ProjectFormDialog({
  project,
  isAdmin,
  clients,
  onClose,
  onSaved,
}: ProjectFormDialogProps) {
  const [initial] = useState<ProjectFormState>(() =>
    project ? projectToForm(project) : emptyProjectForm(),
  );
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof ProjectFormState>(key: K, value: ProjectFormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    let save: () => Promise<Project>;
    if (project) {
      const result = formToUpdate(form, initial, isAdmin);
      if (!result.ok) return setError(result.error);
      save = () => updateProject(project.id, result.data);
    } else {
      const result = formToCreate(form);
      if (!result.ok) return setError(result.error);
      save = () => createProject(result.data);
    }
    setSaving(true);
    setError(null);
    try {
      onSaved(await save());
      onClose();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'No se pudo guardar el proyecto.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormDialog
      open
      onClose={onClose}
      onSubmit={(event) => void submit(event)}
      saving={saving}
      error={error}
      icon={<FolderRoundedIcon />}
      title={project ? 'Editar proyecto' : 'Nuevo proyecto'}
      subtitle={project?.name}
      submitLabel={project ? 'Guardar' : 'Crear proyecto'}
      maxWidth="sm"
    >
      <TextField
        label="Nombre"
        value={form.name}
        onChange={(e) => set('name', e.target.value)}
        disabled={saving}
        autoFocus={!project}
        required
        fullWidth
      />
      <Box sx={grid}>
        <TextField
          select
          label="Tipo"
          value={form.type}
          onChange={(e) => set('type', e.target.value as ProjectType)}
          disabled={saving}
          fullWidth
        >
          {PROJECT_TYPES.map((type) => (
            <MenuItem key={type} value={type}>
              {PROJECT_TYPE_LABELS[type]}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Estado"
          value={form.status}
          onChange={(e) => set('status', e.target.value as ProjectStatus)}
          disabled={saving}
          fullWidth
        >
          {PROJECT_STATUSES.map((status) => (
            <MenuItem key={status} value={status}>
              {PROJECT_STATUS_LABELS[status]}
            </MenuItem>
          ))}
        </TextField>
        {isAdmin && (
          <TextField
            select
            label="Cliente"
            value={form.clientId}
            onChange={(e) => set('clientId', e.target.value)}
            disabled={saving}
            fullWidth
          >
            <MenuItem value="">Sin cliente</MenuItem>
            {clients.map((client) => (
              <MenuItem key={client.id} value={client.id}>
                {client.name}
              </MenuItem>
            ))}
          </TextField>
        )}
        {isAdmin && (
          <TextField
            label="Logo (URL)"
            placeholder="https://…"
            value={form.logoUrl}
            onChange={(e) => set('logoUrl', e.target.value)}
            disabled={saving}
            fullWidth
          />
        )}
      </Box>
      <ColorPicker value={form.color} onChange={(color) => set('color', color)} disabled={saving} />
      <TextField
        label="Descripción"
        value={form.description}
        onChange={(e) => set('description', e.target.value)}
        disabled={saving}
        multiline
        minRows={3}
        fullWidth
      />
      {isAdmin && project && (
        <FormControlLabel
          control={
            <Switch
              checked={form.archived}
              onChange={(e) => set('archived', e.target.checked)}
              disabled={saving}
            />
          }
          label="Archivado (deja de aparecer para el equipo)"
        />
      )}
    </FormDialog>
  );
}
