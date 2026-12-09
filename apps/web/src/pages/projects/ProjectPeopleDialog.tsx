import GroupRoundedIcon from '@mui/icons-material/GroupRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import type { AdminUser, Project } from '@duwoh/shared';
import { Autocomplete, TextField, Typography } from '@mui/material';
import { useMemo, useState, type FormEvent } from 'react';
import { ApiRequestError } from '../../api/client';
import { setProjectMembers, setProjectViewers } from '../../api/projects';
import { FormDialog } from '../../shared/ui';

export type PeopleMode = 'members' | 'viewers';

const COPY: Record<PeopleMode, { title: string; label: string; help: string; empty: string }> = {
  members: {
    title: 'Equipo del proyecto',
    label: 'Personas del equipo',
    help: 'Ven el proyecto, editan sus datos y trabajan en su tablero.',
    empty: 'No hay personas del equipo activas',
  },
  viewers: {
    title: 'Clientes invitados',
    label: 'Clientes',
    help: 'Siguen el avance en solo lectura: ven las tareas marcadas como visibles.',
    empty: 'No hay usuarios cliente activos. Invitalos desde Usuarios.',
  },
};

/** Elegir el equipo (admin y member) o los clientes que siguen el avance (client). */
export function ProjectPeopleDialog({
  mode,
  project,
  users,
  onClose,
  onSaved,
}: {
  mode: PeopleMode;
  project: Project;
  users: AdminUser[];
  onClose: () => void;
  onSaved: (project: Project) => void;
}) {
  const copy = COPY[mode];
  const options = useMemo(
    () =>
      users.filter((user) => user.isActive && (mode === 'viewers') === (user.role === 'client')),
    [users, mode],
  );
  const [selected, setSelected] = useState<string[]>(() =>
    (mode === 'members' ? project.members : project.viewers).map((ref) => ref.id),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const save = mode === 'members' ? setProjectMembers : setProjectViewers;
      onSaved(await save(project.id, selected));
      onClose();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'No se pudo guardar.');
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
      icon={mode === 'members' ? <GroupRoundedIcon /> : <VisibilityRoundedIcon />}
      title={copy.title}
      subtitle={project.name}
      submitLabel="Guardar"
    >
      <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{copy.help}</Typography>
      <Autocomplete
        multiple
        disableCloseOnSelect
        options={options}
        value={options.filter((user) => selected.includes(user.id))}
        onChange={(_, next) => setSelected(next.map((user) => user.id))}
        getOptionLabel={(user) => user.name}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        noOptionsText={copy.empty}
        disabled={saving}
        renderOption={({ key, ...props }, user) => (
          <li key={key} {...props}>
            <span>
              {user.name}
              <Typography
                component="span"
                sx={{ ml: 1, fontSize: '0.8125rem', color: 'text.secondary' }}
              >
                {user.email}
              </Typography>
            </span>
          </li>
        )}
        renderInput={(params) => <TextField {...params} label={copy.label} />}
      />
    </FormDialog>
  );
}
