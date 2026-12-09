import BusinessRoundedIcon from '@mui/icons-material/BusinessRounded';
import ManageSearchRoundedIcon from '@mui/icons-material/ManageSearchRounded';
import {
  CLIENT_STATUS_LABELS,
  CLIENT_STATUSES,
  MAINTENANCE_TYPE_LABELS,
  MAINTENANCE_TYPES,
  type AnyClient,
  type ClientStatus,
  type MaintenanceType,
} from '@duwoh/shared';
import { MenuItem } from '@mui/material';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listClients } from '../../api/clients';
import { listUsers } from '../../api/users';
import { useSession } from '../../session/useSession';
import { useApiData } from '../../shared/hooks/useApiData';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import { useUrlFilters } from '../../shared/hooks/useUrlFilters';
import {
  EmptyState,
  RowList,
  FilterBar,
  FilterSelect,
  PageAlert,
  PageHeader,
  PageShell,
  SearchField,
} from '../../shared/ui';
import { ClientCard } from './ClientCard';
import { ClientFormDialog } from './ClientFormDialog';
import { responsibleOptions } from './clientUtils';

const FILTER_KEYS = ['q', 'status', 'maintenanceType', 'responsibleId'] as const;

const asStatus = (value: string) =>
  (CLIENT_STATUSES as readonly string[]).includes(value) ? (value as ClientStatus) : undefined;
const asMaintenance = (value: string) =>
  (MAINTENANCE_TYPES as readonly string[]).includes(value) ? (value as MaintenanceType) : undefined;

export default function ClientsPage() {
  const navigate = useNavigate();
  const { user } = useSession();
  const isAdmin = user?.role === 'admin';
  const { filters, setFilter, reset, active } = useUrlFilters(FILTER_KEYS);
  const q = useDebouncedValue(filters.q.trim());
  const [creating, setCreating] = useState(false);

  // Los filtros de admin no se mandan si sos member: la API los rechaza con 403.
  const query = {
    ...(q ? { q } : {}),
    ...(isAdmin && asStatus(filters.status) ? { status: asStatus(filters.status) } : {}),
    ...(isAdmin && asMaintenance(filters.maintenanceType)
      ? { maintenanceType: asMaintenance(filters.maintenanceType) }
      : {}),
    ...(isAdmin && filters.responsibleId ? { responsibleId: filters.responsibleId } : {}),
  };
  const queryKey = JSON.stringify(query);
  const clients = useApiData(() => listClients(query), queryKey);
  const users = useApiData(() => (isAdmin ? listUsers() : Promise.resolve([])), `users:${isAdmin}`);
  const admins = useMemo(() => responsibleOptions(users.data ?? []), [users.data]);

  return (
    <PageShell loading={clients.loading && !clients.data}>
      <PageHeader
        icon={<BusinessRoundedIcon />}
        title="Clientes"
        description={
          isAdmin
            ? 'Clientes de Duwoh, sus dominios, mantenimiento y pagos.'
            : 'Los clientes de tus proyectos.'
        }
        {...(isAdmin ? { actionLabel: 'Nuevo cliente', onAction: () => setCreating(true) } : {})}
      />
      <PageAlert message={clients.error?.message} />

      <FilterBar onReset={active ? reset : undefined}>
        <SearchField
          value={filters.q}
          onChange={(value) => setFilter('q', value)}
          placeholder="Buscar por nombre o dominio"
        />
        {isAdmin && (
          <>
            <FilterSelect
              label="Estado"
              value={filters.status}
              onChange={(value) => setFilter('status', value)}
              minWidth={150}
            >
              <MenuItem value="">Todos</MenuItem>
              {CLIENT_STATUSES.map((status) => (
                <MenuItem key={status} value={status}>
                  {CLIENT_STATUS_LABELS[status]}
                </MenuItem>
              ))}
            </FilterSelect>
            <FilterSelect
              label="Mantenimiento"
              value={filters.maintenanceType}
              onChange={(value) => setFilter('maintenanceType', value)}
              minWidth={180}
            >
              <MenuItem value="">Todos</MenuItem>
              {MAINTENANCE_TYPES.map((type) => (
                <MenuItem key={type} value={type}>
                  {MAINTENANCE_TYPE_LABELS[type]}
                </MenuItem>
              ))}
            </FilterSelect>
            <FilterSelect
              label="Responsable"
              value={filters.responsibleId}
              onChange={(value) => setFilter('responsibleId', value)}
              minWidth={170}
            >
              <MenuItem value="">Todos</MenuItem>
              {admins.map((admin) => (
                <MenuItem key={admin.id} value={admin.id}>
                  {admin.name}
                </MenuItem>
              ))}
            </FilterSelect>
          </>
        )}
      </FilterBar>

      {clients.data && clients.data.length === 0 ? (
        <EmptyState
          icon={<ManageSearchRoundedIcon />}
          title={active ? 'Ningún cliente coincide' : 'Todavía no hay clientes'}
          text={
            active
              ? 'Probá con otros filtros.'
              : isAdmin
                ? 'Cargá el primer cliente con sus dominios.'
                : 'Cuando tengas proyectos con cliente, aparecen acá.'
          }
        />
      ) : (
        <RowList label="Clientes">
          {(clients.data ?? []).map((client: AnyClient) => (
            <ClientCard key={client.id} client={client} />
          ))}
        </RowList>
      )}

      {creating && (
        <ClientFormDialog
          admins={admins}
          onClose={() => setCreating(false)}
          onSaved={(client) => navigate(`/clientes/${client.id}`)}
        />
      )}
    </PageShell>
  );
}
