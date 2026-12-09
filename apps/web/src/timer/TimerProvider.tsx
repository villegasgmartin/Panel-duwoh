import TaskAltRoundedIcon from '@mui/icons-material/TaskAltRounded';
import type { TimeEntry } from '@duwoh/shared';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiRequestError } from '../api/client';
import { updateTask } from '../api/tasks';
import { getTimer, pauseTimer, startTimer } from '../api/time';
import { ConfirmDialog, Toast, useToast } from '../shared/ui';
import { formatClock } from '../shared/utils/duration';
import { TimerContext, useElapsed, type TimerValue } from './useTimer';

const messageOf = (err: unknown, fallback: string) =>
  err instanceof ApiRequestError ? err.message : fallback;

/**
 * Cronómetro del equipo. El estado vive en la API (`GET /timer`): sobrevive a recargas y se vuelve
 * a leer al volver a la pestaña, por si se pausó desde otra.
 */
export function TimerProvider({ children }: { children: ReactNode }) {
  const [entry, setEntry] = useState<TimeEntry | null>(null);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [completing, setCompleting] = useState<{ id: string; title: string } | null>(null);
  const { toast, showToast, closeToast } = useToast();
  const elapsed = useElapsed(entry);

  const sync = useCallback(() => {
    getTimer().then(
      (current) =>
        setEntry((prev) => {
          if (prev?.id !== current?.id || prev?.endedAt !== current?.endedAt) {
            setVersion((v) => v + 1);
          }
          return current;
        }),
      () => {},
    );
  }, []);

  useEffect(() => {
    sync();
    const onVisible = () => document.visibilityState === 'visible' && sync();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [sync]);

  // Título de la pestaña: "▶ 00:42 · Tarea".
  useEffect(() => {
    if (!entry) return;
    const original = document.title;
    document.title = `▶ ${formatClock(elapsed)} · ${entry.task.title}`;
    return () => {
      document.title = original;
    };
  }, [entry, elapsed]);

  const run = useCallback(
    async (action: () => Promise<TimeEntry | null>, fallback: string) => {
      setBusy(true);
      try {
        setEntry(await action());
        setVersion((v) => v + 1);
        return true;
      } catch (err) {
        showToast(messageOf(err, fallback), { severity: 'error' });
        sync();
        return false;
      } finally {
        setBusy(false);
      }
    },
    [showToast, sync],
  );

  const value = useMemo<TimerValue>(
    () => ({
      entry,
      version,
      busy,
      start: (task) => void run(() => startTimer(task.id), 'No se pudo iniciar el cronómetro.'),
      pause: () =>
        void run(async () => {
          await pauseTimer();
          return null;
        }, 'No se pudo pausar el cronómetro.'),
      stop: (task) => {
        if (entry?.task.id !== task.id) return setCompleting(task);
        void run(async () => {
          await pauseTimer();
          return null;
        }, 'No se pudo frenar el cronómetro.').then((ok) => ok && setCompleting(task));
      },
    }),
    [entry, version, busy, run],
  );

  const complete = async () => {
    if (!completing) return;
    setBusy(true);
    try {
      await updateTask(completing.id, { status: 'completada' });
      setVersion((v) => v + 1);
      showToast('Tarea completada');
      setCompleting(null);
    } catch (err) {
      showToast(messageOf(err, 'No se pudo completar la tarea.'), { severity: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <TimerContext.Provider value={value}>
      {children}
      <ConfirmDialog
        open={completing !== null}
        title="¿Marcar la tarea como completada?"
        text="El cronómetro ya quedó frenado. Si la tarea no está terminada, dejala como está."
        icon={<TaskAltRoundedIcon />}
        confirmLabel="Completar"
        confirmIcon={<TaskAltRoundedIcon />}
        previewTitle={completing?.title}
        busy={busy}
        tone="neutral"
        onClose={() => setCompleting(null)}
        onConfirm={() => void complete()}
      />
      <Toast toast={toast} onClose={closeToast} />
    </TimerContext.Provider>
  );
}
