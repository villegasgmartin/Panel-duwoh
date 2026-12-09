import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import BusinessRoundedIcon from '@mui/icons-material/BusinessRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import SearchOffRoundedIcon from '@mui/icons-material/SearchOffRounded';
import { CLIENT_STATUS_LABELS, MAINTENANCE_TYPE_LABELS, RESOURCE_ERRORS } from '@duwoh/shared';
import { Button } from '@mui/material';
import { useMemo, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { getClient } from '../../api/clients';
import { listUsers } from '../../api/users';
import { useApiData } from '../../shared/hooks/useApiData';
import {
  EmptyState,
  PageAlert,
  PageHeader,
  PageShell,
  SoftButton,
  Toast,
  useToast,
} from '../../shared/ui';
import { ClientFormDialog } from './ClientFormDialog';
import { ClientInfo } from './ClientInfo';
import { responsibleOptions } from './clientUtils';

export default function ClientDetailPage() {
  const { id = '' } = useParams();
  const client = useApiData(() => getClient(id), id);
  const data = client.data;
  const isFull = data?.view === 'full';
  const users = useApiData(() => (isFull ? listUsers() : Promise.resolve([])), `users:${isFull}`);
  const admins = useMemo(() => responsibleOptions(users.data ?? []), [users.data]);
  const [editing, setEditing] = useState(false);
  const { toast, showToast, closeToast } = useToast();

  const back = (
    <Button
      component={RouterLink}
      to="/clientes"
      startIcon={<ArrowBackRoundedIcon />}
      sx={{ alignSelf: 'flex-start' }}
    >
      Clientes
    </Button>
  );

  if (client.error?.code === RESOURCE_ERRORS.NOT_FOUND || client.error?.status === 404) {
    return (
      <PageShell>
        {back}
        <EmptyState
          icon={<SearchOffRoundedIcon />}
          title="Cliente no encontrado"
          text="No existe o no está en tus proyectos."
        />
      </PageShell>
    );
  }

  return (
    <PageShell loading={!data}>
      {back}
      <PageAlert message={client.error?.message} />
      {data && (
        <>
          <PageHeader
            icon={<BusinessRoundedIcon />}
            title={data.name}
            chips={
              data.view === 'full'
                ? [CLIENT_STATUS_LABELS[data.status], MAINTENANCE_TYPE_LABELS[data.maintenanceType]]
                : []
            }
            actions={
              data.view === 'full' ? (
                <SoftButton startIcon={<EditRoundedIcon />} onClick={() => setEditing(true)}>
                  Editar
                </SoftButton>
              ) : undefined
            }
          />
          <ClientInfo
            client={data}
            onCopied={(ok) =>
              showToast(ok ? 'Copiado.' : 'No se pudo copiar.', {
                severity: ok ? 'success' : 'error',
              })
            }
          />
        </>
      )}
      {editing && data?.view === 'full' && (
        <ClientFormDialog
          key={data.updatedAt}
          client={data}
          admins={admins}
          onClose={() => setEditing(false)}
          onSaved={(updated) => {
            client.setData(() => updated);
            showToast('Cliente actualizado.');
          }}
        />
      )}
      <Toast toast={toast} onClose={closeToast} />
    </PageShell>
  );
}
