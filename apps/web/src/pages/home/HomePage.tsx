import { Box } from '@mui/material';
import { useMemo, useState } from 'react';
import { listClients } from '../../api/clients';
import { listProjects } from '../../api/projects';
import { listTasks } from '../../api/tasks';
import { useSession } from '../../session/useSession';
import { useApiData } from '../../shared/hooks/useApiData';
import { PageAlert, PageHeader, PageShell, RowList, StatsGrid } from '../../shared/ui';
import { toIsoDate } from '../../shared/utils/dates';
import { formatLongDay } from '../../shared/utils/format';
import { ClientCard } from '../clients/ClientCard';
import { isPaymentStale } from '../clients/clientUtils';
import { summarize } from './homeUtils';
import { TaskDueList } from './TaskDueList';

export default function HomePage() {
  const { user } = useSession();
  const isAdmin = user?.role === 'admin';
  const [now] = useState(() => new Date());
  const today = toIsoDate(now);
  const tasks = useApiData(() => listTasks(), 'home:tasks');
  const projects = useApiData(() => listProjects({ status: 'activo' }), 'home:projects');
  const clients = useApiData(
    () => (isAdmin ? listClients({ status: 'activo' }) : Promise.resolve([])),
    `home:clients:${isAdmin}`,
  );

  const summary = useMemo(
    () => summarize(tasks.data ?? [], user?.id ?? '', today),
    [tasks.data, user?.id, today],
  );
  const stale = useMemo(
    () =>
      (clients.data ?? []).filter(
        (client) => client.view === 'full' && isPaymentStale(client.lastPaymentDate, now),
      ),
    [clients.data, now],
  );

  return (
    <PageShell loading={!tasks.data && !tasks.error}>
      <PageHeader title="Inicio" description={formatLongDay(now)} />
      <PageAlert message={tasks.error?.message ?? projects.error?.message} />
      <StatsGrid
        items={[
          { label: 'Mis tareas en progreso', value: summary.inProgress },
          { label: 'Mis tareas vencidas', value: summary.overdue },
          {
            label: 'Vencen esta semana',
            value: summary.dueThisWeek,
            helper: 'Asignadas a vos, de hoy a 7 días',
          },
          { label: 'Proyectos activos', value: projects.data?.length ?? '—' },
        ]}
      />
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', lg: '3fr 2fr' },
          alignItems: 'start',
        }}
      >
        <TaskDueList
          title="Mis tareas para hoy"
          tasks={summary.forToday}
          today={today}
          empty="Nada vence hoy ni hay tareas atrasadas"
        />
        <TaskDueList
          title="Próximos vencimientos"
          tasks={summary.upcoming}
          today={today}
          empty="Nada vence en los próximos 7 días"
        />
      </Box>
      {isAdmin && stale.length > 0 && (
        <>
          <Box component="h2" sx={{ m: 0, pt: 1, fontSize: '1.0625rem', fontWeight: 500 }}>
            Clientes sin pago reciente
          </Box>
          <RowList label="Clientes sin pago reciente">
            {stale.map((client) => (
              <ClientCard key={client.id} client={client} />
            ))}
          </RowList>
        </>
      )}
    </PageShell>
  );
}
