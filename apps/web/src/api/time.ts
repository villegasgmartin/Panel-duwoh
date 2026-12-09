import {
  taskTimeResponseSchema,
  timeEntryResponseSchema,
  timeReportResponseSchema,
  timerResponseSchema,
  type CreateTimeEntryRequest,
  type TaskTimeResponse,
  type TimeEntry,
  type TimeReportQuery,
  type TimeReportResponse,
  type UpdateTimeEntryRequest,
} from '@duwoh/shared';
import { api } from './client';
import { toQuery } from './query';

/** El cronómetro que tengo corriendo, o null. */
export async function getTimer(): Promise<TimeEntry | null> {
  const { entry } = await api.request('/timer', { schema: timerResponseSchema });
  return entry;
}

export async function startTimer(taskId: string): Promise<TimeEntry> {
  const { entry } = await api.request(`/tasks/${taskId}/timer/start`, {
    method: 'POST',
    schema: timeEntryResponseSchema,
  });
  return entry;
}

/** Pausa y stop cortan el tramo igual; la diferencia ("¿completar?") es del front. */
export async function pauseTimer(): Promise<TimeEntry> {
  const { entry } = await api.request('/timer/pause', {
    method: 'POST',
    schema: timeEntryResponseSchema,
  });
  return entry;
}

export function getTaskTime(taskId: string): Promise<TaskTimeResponse> {
  return api.request(`/tasks/${taskId}/time-entries`, { schema: taskTimeResponseSchema });
}

export async function createTimeEntry(
  taskId: string,
  body: CreateTimeEntryRequest,
): Promise<TimeEntry> {
  const { entry } = await api.request(`/tasks/${taskId}/time-entries`, {
    method: 'POST',
    body,
    schema: timeEntryResponseSchema,
  });
  return entry;
}

export async function updateTimeEntry(
  id: string,
  body: UpdateTimeEntryRequest,
): Promise<TimeEntry> {
  const { entry } = await api.request(`/time-entries/${id}`, {
    method: 'PATCH',
    body,
    schema: timeEntryResponseSchema,
  });
  return entry;
}

export function deleteTimeEntry(id: string): Promise<void> {
  return api.request(`/time-entries/${id}`, { method: 'DELETE' });
}

export function getTimeReport(
  query: Partial<Record<keyof TimeReportQuery, string>>,
): Promise<TimeReportResponse> {
  return api.request(`/time-report${toQuery(query)}`, { schema: timeReportResponseSchema });
}
