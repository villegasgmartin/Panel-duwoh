import {
  createProjectRequestSchema,
  DEFAULT_PROJECT_COLOR,
  PROJECT_MEMBER_EDITABLE_FIELDS,
  updateProjectRequestSchema,
  type CreateProjectRequest,
  type Project,
  type ProjectStatus,
  type ProjectType,
  type UpdateProjectRequest,
} from '@duwoh/shared';

/** Colores para elegir: el violeta de Duwoh primero y un menta legible sobre blanco. */
export const PROJECT_COLORS = [
  DEFAULT_PROJECT_COLOR,
  '#7C5CC4',
  '#0F9D76',
  '#2F7FD8',
  '#D9822B',
  '#C2417A',
  '#4C9A2A',
  '#5B6B7F',
] as const;

export interface ProjectFormState {
  name: string;
  description: string;
  type: ProjectType;
  status: ProjectStatus;
  color: string;
  clientId: string;
  logoUrl: string;
  archived: boolean;
}

export const emptyProjectForm = (): ProjectFormState => ({
  name: '',
  description: '',
  type: 'web',
  status: 'activo',
  color: DEFAULT_PROJECT_COLOR,
  clientId: '',
  logoUrl: '',
  archived: false,
});

export const projectToForm = (project: Project): ProjectFormState => ({
  name: project.name,
  description: project.description ?? '',
  type: project.type,
  status: project.status,
  color: project.color.toUpperCase(),
  clientId: project.client?.id ?? '',
  logoUrl: project.logoUrl ?? '',
  archived: project.archivedAt !== null,
});

const FIELD_LABELS: Record<string, string> = {
  name: 'Nombre',
  description: 'Descripción',
  color: 'Color',
  logoUrl: 'Logo',
  clientId: 'Cliente',
};

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

function firstError(issues: { path: PropertyKey[]; message: string }[]): string {
  const issue = issues[0];
  if (!issue) return 'Revisá los datos.';
  const label = FIELD_LABELS[String(issue.path[0])];
  return label ? `${label}: ${issue.message}` : issue.message;
}

const orNull = (value: string) => (value.trim() === '' ? null : value.trim());

function toBody(form: ProjectFormState) {
  return {
    name: form.name,
    description: form.description,
    type: form.type,
    status: form.status,
    color: form.color,
    clientId: orNull(form.clientId),
    logoUrl: orNull(form.logoUrl),
  };
}

export function formToCreate(form: ProjectFormState): Result<CreateProjectRequest> {
  const parsed = createProjectRequestSchema.safeParse(toBody(form));
  return parsed.success
    ? { ok: true, data: parsed.data }
    : { ok: false, error: firstError(parsed.error.issues) };
}

/**
 * Solo los campos que cambiaron. Un member asignado manda únicamente los que puede editar
 * (`PROJECT_MEMBER_EDITABLE_FIELDS`); el resto ni se muestra.
 */
export function formToUpdate(
  form: ProjectFormState,
  initial: ProjectFormState,
  isAdmin: boolean,
): Result<UpdateProjectRequest> {
  const body: Record<string, unknown> = toBody(form);
  const before: Record<string, unknown> = toBody(initial);
  const allowed: readonly string[] = isAdmin ? Object.keys(body) : PROJECT_MEMBER_EDITABLE_FIELDS;
  const changes: Record<string, unknown> = {};
  for (const key of allowed) if (body[key] !== before[key]) changes[key] = body[key];
  if (isAdmin && form.archived !== initial.archived) changes.archived = form.archived;

  const parsed = updateProjectRequestSchema.safeParse(changes);
  return parsed.success
    ? { ok: true, data: parsed.data }
    : { ok: false, error: firstError(parsed.error.issues) };
}

/** Tareas abiertas (todas menos las completadas). */
export function openTaskCount(project: Pick<Project, 'taskCounts'>): number {
  return Object.entries(project.taskCounts).reduce(
    (sum, [status, count]) => (status === 'completada' ? sum : sum + count),
    0,
  );
}
