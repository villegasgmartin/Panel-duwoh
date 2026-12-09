import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import GroupRoundedIcon from '@mui/icons-material/GroupRounded';
import SearchOffRoundedIcon from '@mui/icons-material/SearchOffRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import { PROJECT_STATUS_LABELS, RESOURCE_ERRORS, type Project } from '@duwoh/shared';
import { Box, Button, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { listClients } from '../../api/clients';
import { getProject } from '../../api/projects';
import { listProjectTasks } from '../../api/tasks';
import { listUsers } from '../../api/users';
import { useSession } from '../../session/useSession';
import { useApiData } from '../../shared/hooks/useApiData';
import {
  EmptyState,
  PageAlert,
  PageHeader,
  PageShell,
  ProjectAvatar,
  SoftButton,
  Stack,
  Toast,
  useToast,
} from '../../shared/ui';
import { TaskBoardView } from '../tasks/TaskBoardView';
import { ProjectFormDialog } from './ProjectFormDialog';
import { useTimer } from '../../timer/useTimer';
import { ProjectInfo } from './ProjectInfo';
import { ProjectTime } from './ProjectTime';
import { ProjectPeopleDialog, type PeopleMode } from './ProjectPeopleDialog';

export default function ProjectDetailPage() {
  const { id = '' } = useParams();
  const { user } = useSession();
  const isAdmin = user?.role === 'admin';
  const timer = useTimer();
  const project = useApiData(() => getProject(id), id);
  const data = project.data;
  const users = useApiData(() => (isAdmin ? listUsers() : Promise.resolve([])), `users:${isAdmin}`);
  const clients = useApiData(
    () => (isAdmin ? listClients({}) : Promise.resolve([])),
    `clients:${isAdmin}`,
  );
  const clientRefs = useMemo(
    () => (clients.data ?? []).map((client) => ({ id: client.id, name: client.name })),
    [clients.data],
  );
  const [editing, setEditing] = useState(false);
  const [people, setPeople] = useState<PeopleMode | null>(null);
  const { toast, showToast, closeToast } = useToast();
  const projects = useMemo(() => (data ? [data] : []), [data]);

  const isMember = Boolean(data?.members.some((member) => member.id === user?.id));
  const saved = (message: string) => (updated: Project) => {
    project.setData(() => updated);
    showToast(message);
  };

  const back = (
    <Button
      component={RouterLink}
      to="/proyectos"
      startIcon={<ArrowBackRoundedIcon />}
      sx={{ alignSelf: 'flex-start' }}
    >
      Proyectos
    </Button>
  );

  if (project.error?.code === RESOURCE_ERRORS.NOT_FOUND || project.error?.status === 404) {
    return (
      <PageShell>
        {back}
        <EmptyState
          icon={<SearchOffRoundedIcon />}
          title="Proyecto no encontrado"
          text="No existe o no estás en el proyecto"
        />
      </PageShell>
    );
  }

  return (
    <PageShell loading={!data}>
      {back}
      <PageAlert message={project.error?.message} />
      {data && (
        <>
          <Stack direction="row" alignItems="flex-end" spacing={2}>
            <ProjectAvatar project={data} size={48} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <PageHeader
                title={data.name}
                chips={[
                  PROJECT_STATUS_LABELS[data.status],
                  ...(data.archivedAt ? ['Archivado'] : []),
                ]}
                actions={
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    {isAdmin && (
                      <SoftButton
                        startIcon={<GroupRoundedIcon />}
                        onClick={() => setPeople('members')}
                      >
                        Equipo
                      </SoftButton>
                    )}
                    {isAdmin && (
                      <SoftButton
                        startIcon={<VisibilityRoundedIcon />}
                        onClick={() => setPeople('viewers')}
                      >
                        Clientes
                      </SoftButton>
                    )}
                    {(isAdmin || isMember) && (
                      <SoftButton startIcon={<EditRoundedIcon />} onClick={() => setEditing(true)}>
                        Editar
                      </SoftButton>
                    )}
                  </Stack>
                }
              />
            </Box>
          </Stack>
          <ProjectInfo project={data} />
          {isAdmin && <ProjectTime projectId={data.id} version={timer.version} />}
          <Stack
            direction="row"
            alignItems="baseline"
            justifyContent="space-between"
            sx={{ pt: 1 }}
          >
            <Typography component="h2" sx={{ fontSize: '1.0625rem', fontWeight: 500 }}>
              Tablero
            </Typography>
            <Button
              component={RouterLink}
              to={`/avance/${data.id}`}
              size="small"
              sx={{ color: 'text.secondary' }}
            >
              Ver como cliente
            </Button>
          </Stack>
          <TaskBoardView
            load={() => listProjectTasks(id)}
            loadKey={id}
            projects={projects}
            projectId={id}
            showProject={false}
          />
        </>
      )}
      {editing && data && (
        <ProjectFormDialog
          key={data.updatedAt}
          project={data}
          isAdmin={isAdmin}
          clients={clientRefs}
          onClose={() => setEditing(false)}
          onSaved={saved('Proyecto actualizado')}
        />
      )}
      {people && data && (
        <ProjectPeopleDialog
          mode={people}
          project={data}
          users={users.data ?? []}
          onClose={() => setPeople(null)}
          onSaved={saved(people === 'members' ? 'Equipo actualizado' : 'Clientes actualizados')}
        />
      )}
      <Toast toast={toast} onClose={closeToast} />
    </PageShell>
  );
}
