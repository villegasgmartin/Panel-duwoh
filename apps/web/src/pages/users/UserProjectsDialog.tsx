import FolderSharedRoundedIcon from '@mui/icons-material/FolderSharedRounded';
import type { AdminUser, Project } from '@duwoh/shared';
import { Typography } from '@mui/material';
import { useState, type FormEvent } from 'react';
import { ApiRequestError } from '../../api/client';
import { setUserProjects } from '../../api/users';
import { FormDialog, ProjectMultiSelect } from '../../shared/ui';

interface UserProjectsDialogProps {
  user: AdminUser;
  projects: Project[];
  loadingProjects: boolean;
  onClose: () => void;
  onSaved: (user: AdminUser) => void;
}

/** Se monta con `key={user.id}`. */
export function UserProjectsDialog({
  user,
  projects,
  loadingProjects,
  onClose,
  onSaved,
}: UserProjectsDialogProps) {
  const [ids, setIds] = useState(() => user.projects.map((project) => project.id));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const isClient = user.role === 'client';

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      onSaved(await setUserProjects(user.id, ids));
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : 'No se pudieron guardar los proyectos.',
      );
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
      icon={<FolderSharedRoundedIcon />}
      title={isClient ? 'Proyectos que puede seguir' : 'Proyectos asignados'}
      subtitle={user.name}
      submitLabel="Guardar"
    >
      <Typography sx={{ fontSize: '0.86rem', color: 'text.secondary' }}>
        {isClient
          ? 'Va a ver el avance de estos proyectos y solo las tareas marcadas como visibles para el cliente.'
          : 'Va a ver estos proyectos, sus clientes y sus tareas.'}
      </Typography>
      <ProjectMultiSelect
        projects={projects}
        value={ids}
        onChange={setIds}
        loading={loadingProjects}
      />
    </FormDialog>
  );
}
