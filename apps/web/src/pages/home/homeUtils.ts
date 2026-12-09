import type { Task } from '@duwoh/shared';
import { addDays } from '../../shared/utils/dates';

const byDue = (a: Task, b: Task) => (a.dueDate ?? '').localeCompare(b.dueDate ?? '');

/** Resumen de Inicio a partir de las tareas a su alcance (las de sus proyectos y las asignadas). */
export function summarize(tasks: Task[], userId: string, today: string) {
  const weekEnd = addDays(today, 7);
  const open = tasks.filter((task) => task.status !== 'completada');
  const mine = open.filter((task) => task.assignee?.id === userId);
  const due = (task: Task): task is Task & { dueDate: string } => task.dueDate !== null;

  return {
    inProgress: mine.filter((task) => task.status === 'en_progreso').length,
    overdue: mine.filter((task) => due(task) && task.dueDate < today).length,
    dueThisWeek: mine.filter(
      (task) => due(task) && task.dueDate >= today && task.dueDate <= weekEnd,
    ).length,
    /** Mías que vencen hoy o ya vencieron. */
    forToday: mine.filter((task) => due(task) && task.dueDate <= today).sort(byDue),
    /** De sus proyectos, las que vencen en los próximos 7 días (sin contar hoy). */
    upcoming: open
      .filter((task) => due(task) && task.dueDate > today && task.dueDate <= weekEnd)
      .sort(byDue)
      .slice(0, 8),
  };
}
