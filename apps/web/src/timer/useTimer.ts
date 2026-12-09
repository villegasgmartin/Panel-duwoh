import type { TimeEntry } from '@duwoh/shared';
import { createContext, useContext, useEffect, useState } from 'react';

export interface TimerValue {
  /** El cronómetro que corre, o null. */
  entry: TimeEntry | null;
  /** Cambia cada vez que se registra tiempo o se completa una tarea: los tableros se recargan. */
  version: number;
  busy: boolean;
  start(task: { id: string }): void;
  pause(): void;
  /** Frena y pregunta si se completa la tarea. Con el cronómetro en pausa, solo pregunta. */
  stop(task: { id: string; title: string }): void;
}

const inert: TimerValue = {
  entry: null,
  version: 0,
  busy: false,
  start: () => {},
  pause: () => {},
  stop: () => {},
};

/** Sin provider (cliente o tests), el cronómetro no hace nada. */
export const TimerContext = createContext<TimerValue>(inert);

export const useTimer = () => useContext(TimerContext);

/** Segundos que lleva el registro, actualizado cada segundo mientras corre. */
export function useElapsed(entry: TimeEntry | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!entry) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [entry]);
  if (!entry) return 0;
  return Math.max(entry.seconds, Math.floor((now - Date.parse(entry.startedAt)) / 1000));
}

/** Más de 10 h corriendo: probablemente se lo olvidaron. */
export const FORGOTTEN_AFTER_SECONDS = 10 * 60 * 60;
