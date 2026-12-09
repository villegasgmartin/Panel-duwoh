import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import type { Project, Task } from '@duwoh/shared';
import { Skeleton } from '@mui/material';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ApiRequestError } from '../../api/client';
import { deleteTask } from '../../api/tasks';
import { listTeam } from '../../api/users';
import { useSession } from '../../session/useSession';
import { useApiData } from '../../shared/hooks/useApiData';
import { ConfirmDialog, PageAlert, Toast, useToast } from '../../shared/ui';
import { TaskBoard } from './board/TaskBoard';
import type { TaskCardActions } from './board/TaskCard';
import { useTaskBoard } from './board/useTaskBoard';
import { formatHours } from '../../shared/utils/duration';
import { useTimer } from '../../timer/useTimer';
import { TaskDialog, type TaskDialogTarget } from './TaskDialog';
import { TaskPanel } from './panel/TaskPanel';

interface TaskBoardViewProps {
  load: () => Promise<Task[]>;
  /** Identifica el pedido (filtros): si cambia, se vuelve a cargar. */
  loadKey: string;
  /** Proyectos a su alcance: definen dónde puede crear, borrar y marcar visibilidad. */
  projects: Project[];
  /** Tablero de un proyecto: las tareas nuevas van ahí. */
  projectId?: string;
  showProject: boolean;
}

/** Tablero con todo lo que lo rodea: diálogo de tarea, confirmación de borrado y avisos. */
export function TaskBoardView({
  load,
  loadKey,
  projects,
  projectId,
  showProject,
}: TaskBoardViewProps) {
  const { user } = useSession();
  const isAdmin = user?.role === 'admin';
  const { toast, showToast, closeToast } = useToast();
  const timer = useTimer();
  // Con cada play, pausa o tarea completada desde el cronómetro, el tablero se actualiza.
  const board = useTaskBoard(load, `${loadKey}#${timer.version}`, (message) =>
    showToast(message, { severity: 'error' }),
  );
  const [params, setParams] = useSearchParams();
  const openId = params.get('tarea');
  const openTask = board.data?.find((task) => task.id === openId);
  const [panelChanged, setPanelChanged] = useState(false);
  const setOpen = (id: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (id) next.set('tarea', id);
        else next.delete('tarea');
        return next;
      },
      { replace: id === null },
    );
  const closePanel = () => {
    setOpen(null);
    // Comentarios, imágenes o tiempo nuevos: se actualizan los contadores de las tarjetas.
    if (panelChanged) board.reload();
    setPanelChanged(false);
  };
  const archived = (task: Task) =>
    projects.find((project) => project.id === task.project.id)?.archivedAt != null;
  const team = useApiData(listTeam, 'team');
  const [dialog, setDialog] = useState<TaskDialogTarget | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [busy, setBusy] = useState(false);

  /** Admin, o miembro del proyecto (al responsable externo la API no lo deja borrar ni crear). */
  const memberOf = useMemo(
    () =>
      new Set(
        projects
          .filter((project) => isAdmin || project.members.some((member) => member.id === user?.id))
          .map((project) => project.id),
      ),
    [projects, isAdmin, user?.id],
  );
  const creatable = useMemo(
    () => projects.filter((project) => memberOf.has(project.id) && project.archivedAt === null),
    [projects, memberOf],
  );
  const canCreate = projectId
    ? creatable.some((project) => project.id === projectId)
    : creatable.length > 0;

  const actions: TaskCardActions = {
    onOpen: (task) => setOpen(task.id),
    onMoveTo: board.moveToColumn,
    onToggleItem: board.toggleItem,
    onDelete: setDeleting,
    canDelete: (task) => memberOf.has(task.project.id),
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteTask(deleting.id);
      board.remove(deleting.id);
      showToast('Tarea borrada');
      setDeleting(null);
    } catch (err) {
      showToast(err instanceof ApiRequestError ? err.message : 'No se pudo borrar la tarea.', {
        severity: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageAlert message={board.error?.message} />
      {board.data ? (
        <TaskBoard
          tasks={board.data}
          showProject={showProject}
          actions={actions}
          onMove={board.move}
          onCreate={
            canCreate
              ? (status) => setDialog({ status, ...(projectId ? { projectId } : {}) })
              : undefined
          }
        />
      ) : (
        !board.error && <Skeleton variant="rounded" height={320} sx={{ borderRadius: '14px' }} />
      )}

      {dialog && (
        <TaskDialog
          target={dialog}
          projects={creatable}
          team={team.data ?? []}
          canSetVisibility={(id) => memberOf.has(id)}
          onClose={() => setDialog(null)}
          onSaved={(task) => {
            board.upsert(task);
            showToast(dialog.task ? 'Tarea guardada' : 'Tarea creada');
          }}
        />
      )}
      {openTask && (
        <TaskPanel
          key={openTask.id}
          task={openTask}
          team={team.data ?? []}
          canSetVisibility={memberOf.has(openTask.project.id)}
          canWrite={!archived(openTask)}
          onClose={closePanel}
          onSaved={(task) => {
            board.upsert(task);
            showToast('Tarea guardada');
          }}
          onChanged={() => setPanelChanged(true)}
          onError={(message) => showToast(message, { severity: 'error' })}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        title="Borrar tarea"
        text={
          deleting && deleting.trackedSeconds > 0
            ? `Se borra con su checklist, comentarios, imágenes y ${formatHours(deleting.trackedSeconds)} de tiempo registrado.`
            : 'Se borra con su checklist, comentarios e imágenes.'
        }
        icon={<DeleteRoundedIcon />}
        confirmLabel="Borrar"
        previewTitle={deleting?.title}
        previewSubtitle={deleting?.project.name}
        irreversible
        busy={busy}
        onClose={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
      <Toast toast={toast} onClose={closeToast} />
    </>
  );
}
