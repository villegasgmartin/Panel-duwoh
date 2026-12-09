import TaskAltRoundedIcon from '@mui/icons-material/TaskAltRounded';
import type { Project, Ref, Task, TaskStatus } from '@duwoh/shared';
import { useState, type FormEvent } from 'react';
import { ApiRequestError } from '../../api/client';
import { createTask, updateTask } from '../../api/tasks';
import { FormDialog, ProjectSelect } from '../../shared/ui';
import { TaskFields } from './TaskFields';
import {
  emptyTaskForm,
  formToCreate,
  formToUpdate,
  taskToForm,
  type TaskFormState,
} from './taskForm';

export interface TaskDialogTarget {
  /** Tarea a editar; sin ella es un alta. */
  task?: Task | undefined;
  /** Columna donde se crea. */
  status?: TaskStatus;
  /** Proyecto fijo (tablero de un proyecto). */
  projectId?: string;
}

interface TaskDialogProps {
  target: TaskDialogTarget;
  /** Proyectos donde puede crear (admin o miembro). */
  projects: Project[];
  team: Ref[];
  /** Si puede tocar "Visible para el cliente" en ese proyecto. */
  canSetVisibility: (projectId: string) => boolean;
  onClose: () => void;
  onSaved: (task: Task) => void;
}

export function TaskDialog({
  target,
  projects,
  team,
  canSetVisibility,
  onClose,
  onSaved,
}: TaskDialogProps) {
  const { task } = target;
  const [initial] = useState<TaskFormState>(() =>
    task
      ? taskToForm(task)
      : emptyTaskForm(
          target.status ?? 'en_progreso',
          target.projectId ?? (projects.length === 1 ? (projects[0]?.id ?? '') : ''),
        ),
  );
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof TaskFormState>(key: K, value: TaskFormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));
  const visibility = form.projectId !== '' && canSetVisibility(form.projectId);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    let save: () => Promise<Task>;
    if (task) {
      const result = formToUpdate(form, initial, visibility);
      if (!result.ok) return setError(result.error);
      save = () => updateTask(task.id, result.data);
    } else {
      if (!form.projectId) return setError('Elegí el proyecto.');
      const result = formToCreate(form, visibility);
      if (!result.ok) return setError(result.error);
      save = () => createTask(form.projectId, result.data);
    }
    setSaving(true);
    setError(null);
    try {
      onSaved(await save());
      onClose();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'No se pudo guardar la tarea.');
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
      icon={<TaskAltRoundedIcon />}
      title={task ? 'Editar tarea' : 'Nueva tarea'}
      subtitle={task?.project.name}
      submitLabel={task ? 'Guardar' : 'Crear tarea'}
      maxWidth="sm"
    >
      {!task && !target.projectId && (
        <ProjectSelect
          projects={projects}
          value={form.projectId}
          onChange={(id) => set('projectId', id)}
          disabled={saving}
        />
      )}
      <TaskFields
        form={form}
        set={set}
        team={team}
        disabled={saving}
        autoFocus={!task}
        withVisibility={visibility}
      />
    </FormDialog>
  );
}
