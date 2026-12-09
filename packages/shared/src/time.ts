import { z } from 'zod';
import { isoDateSchema, optionalText, refSchema, timestampSchema } from './common.js';

export const TIME_ENTRY_SOURCES = ['timer', 'manual'] as const;
export const timeEntrySourceSchema = z.enum(TIME_ENTRY_SOURCES);
export type TimeEntrySource = z.infer<typeof timeEntrySourceSchema>;

/** Un registro dura como máximo 16 h. */
export const MAX_TIME_ENTRY_SECONDS = 16 * 60 * 60;
/** Zona de las fechas del reporte. Argentina no tiene horario de verano: siempre UTC−3. */
export const REPORT_TIME_ZONE = 'America/Argentina/Buenos_Aires';

export const timeEntrySchema = z.object({
  id: z.uuid(),
  task: z.object({ id: z.uuid(), title: z.string() }),
  project: z.object({ id: z.uuid(), name: z.string(), color: z.string() }),
  user: refSchema,
  startedAt: timestampSchema,
  /** null mientras el cronómetro corre. */
  endedAt: timestampSchema.nullable(),
  source: timeEntrySourceSchema,
  note: z.string().nullable(),
  /** Duración en segundos (si corre, hasta ahora). */
  seconds: z.number(),
});
export type TimeEntry = z.infer<typeof timeEntrySchema>;

/** El cronómetro que tengo corriendo, o null. */
export const timerResponseSchema = z.object({ entry: timeEntrySchema.nullable() });
export type TimerResponse = z.infer<typeof timerResponseSchema>;

export const timeEntryResponseSchema = z.object({ entry: timeEntrySchema });
export type TimeEntryResponse = z.infer<typeof timeEntryResponseSchema>;

export const userSecondsSchema = z.object({ user: refSchema, seconds: z.number() });
export type UserSeconds = z.infer<typeof userSecondsSchema>;

/**
 * Tiempo de una tarea. `totalSeconds` es de todos. Admin: todos los registros y el desglose por
 * persona. El resto: solo sus registros y su línea del desglose.
 */
export const taskTimeResponseSchema = z.object({
  totalSeconds: z.number(),
  byUser: z.array(userSecondsSchema),
  entries: z.array(timeEntrySchema),
});
export type TaskTimeResponse = z.infer<typeof taskTimeResponseSchema>;

const instantSchema = z.iso.datetime({ offset: true, message: 'Fecha y hora inválidas.' });

const rangeIsValid = (value: { startedAt?: string | undefined; endedAt?: string | undefined }) =>
  !value.startedAt || !value.endedAt || Date.parse(value.endedAt) > Date.parse(value.startedAt);
const rangeMessage = { message: 'El final tiene que ser posterior al inicio.', path: ['endedAt'] };

export const createTimeEntryRequestSchema = z
  .object({
    startedAt: instantSchema,
    endedAt: instantSchema,
    note: optionalText(500).optional(),
  })
  .refine(rangeIsValid, rangeMessage);
export type CreateTimeEntryRequest = z.infer<typeof createTimeEntryRequestSchema>;

export const updateTimeEntryRequestSchema = z
  .object({
    startedAt: instantSchema.optional(),
    endedAt: instantSchema.optional(),
    note: optionalText(500).optional(),
  })
  .refine(rangeIsValid, rangeMessage);
export type UpdateTimeEntryRequest = z.infer<typeof updateTimeEntryRequestSchema>;

export const TIME_REPORT_GROUPS = ['project', 'user', 'task', 'day'] as const;
export const timeReportGroupSchema = z.enum(TIME_REPORT_GROUPS);
export type TimeReportGroup = z.infer<typeof timeReportGroupSchema>;

export const TIME_REPORT_PAGE_SIZE = 100;

export const timeReportQuerySchema = z
  .object({
    /** `YYYY-MM-DD` en hora de Argentina. Por defecto, los últimos 30 días. */
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
    projectId: z.uuid().optional(),
    userId: z.uuid().optional(),
    clientId: z.uuid().optional(),
    groupBy: timeReportGroupSchema.default('project'),
    page: z.coerce.number().int().min(1).max(10_000).default(1),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, {
    message: 'La fecha "desde" tiene que ser anterior a "hasta".',
    path: ['from'],
  });
export type TimeReportQuery = z.input<typeof timeReportQuerySchema>;

export const timeReportResponseSchema = z.object({
  from: isoDateSchema,
  to: isoDateSchema,
  totalSeconds: z.number(),
  groups: z.array(z.object({ key: z.string(), label: z.string(), seconds: z.number() })),
  /** Registros del rango, del más nuevo al más viejo, de a `TIME_REPORT_PAGE_SIZE`. */
  entries: z.array(timeEntrySchema),
  entryCount: z.number(),
  page: z.number(),
});
export type TimeReportResponse = z.infer<typeof timeReportResponseSchema>;
