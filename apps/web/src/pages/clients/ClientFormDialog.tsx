import BusinessRoundedIcon from '@mui/icons-material/BusinessRounded';
import {
  CLIENT_STATUS_LABELS,
  CLIENT_STATUSES,
  MAINTENANCE_TYPE_LABELS,
  MAINTENANCE_TYPES,
  RESOURCE_ERRORS,
  type AnyClient,
  type Client,
  type ClientStatus,
  type MaintenanceType,
  type Ref,
} from '@duwoh/shared';
import { Box, MenuItem, TextField } from '@mui/material';
import { useState, type FormEvent } from 'react';
import { createClient, updateClient } from '../../api/clients';
import { ApiRequestError } from '../../api/client';
import { DateField } from '../../shared/ui/DateField';
import { FormDialog } from '../../shared/ui';
import {
  clientToForm,
  emptyClientForm,
  formToRequest,
  takenDomain,
  type ClientFormState,
} from './clientForm';
import { DomainsEditor, GoogleProfilesEditor } from './DomainsEditor';

interface ClientFormDialogProps {
  /** Sin cliente: alta. Se monta con `key` para arrancar con sus datos. */
  client?: Client | undefined;
  /** Admins activos (posibles responsables). */
  admins: Ref[];
  onClose: () => void;
  onSaved: (client: AnyClient) => void;
}

const grid = {
  display: 'grid',
  gap: 2,
  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
} as const;

export function ClientFormDialog({ client, admins, onClose, onSaved }: ClientFormDialogProps) {
  const [form, setForm] = useState<ClientFormState>(() =>
    client ? clientToForm(client) : emptyClientForm(),
  );
  const [error, setError] = useState<string | null>(null);
  const [taken, setTaken] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof ClientFormState>(key: K, value: ClientFormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));
  const text = (
    key: 'name' | 'contactName' | 'phone' | 'email' | 'country' | 'taxId' | 'notes',
  ) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => set(key, e.target.value),
    disabled: saving,
    fullWidth: true,
  });

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = formToRequest(form);
    if (!result.ok) return setError(result.error);
    setSaving(true);
    setError(null);
    setTaken(null);
    try {
      onSaved(
        client ? await updateClient(client.id, result.data) : await createClient(result.data),
      );
      onClose();
    } catch (err) {
      const message =
        err instanceof ApiRequestError ? err.message : 'No se pudo guardar el cliente.';
      setError(message);
      if (err instanceof ApiRequestError && err.code === RESOURCE_ERRORS.DOMAIN_TAKEN)
        setTaken(takenDomain(message, form.domains));
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormDialog
      open
      onClose={onClose}
      onSubmit={(event) => void submit(event)}
      saving={saving}
      error={error}
      icon={<BusinessRoundedIcon />}
      title={client ? 'Editar cliente' : 'Nuevo cliente'}
      subtitle={client?.name}
      submitLabel={client ? 'Guardar' : 'Crear cliente'}
      maxWidth="md"
    >
      <TextField label="Nombre" {...text('name')} autoFocus={!client} required />
      <Box sx={grid}>
        <TextField label="Contacto" {...text('contactName')} />
        <TextField label="Teléfono" {...text('phone')} />
        <TextField label="Email" type="email" {...text('email')} />
        <TextField label="País" {...text('country')} />
        <TextField label="CUIT" {...text('taxId')} helperText="11 dígitos, con o sin guiones." />
        <DateField
          label="Último pago"
          value={form.lastPaymentDate}
          onChange={(value) => set('lastPaymentDate', value)}
          disabled={saving}
        />
        <TextField
          select
          label="Mantenimiento"
          value={form.maintenanceType}
          onChange={(e) => set('maintenanceType', e.target.value as MaintenanceType)}
          disabled={saving}
          fullWidth
        >
          {MAINTENANCE_TYPES.map((type) => (
            <MenuItem key={type} value={type}>
              {MAINTENANCE_TYPE_LABELS[type]}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Estado"
          value={form.status}
          onChange={(e) => set('status', e.target.value as ClientStatus)}
          disabled={saving}
          fullWidth
        >
          {CLIENT_STATUSES.map((status) => (
            <MenuItem key={status} value={status}>
              {CLIENT_STATUS_LABELS[status]}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Responsable"
          value={form.responsibleId}
          onChange={(e) => set('responsibleId', e.target.value)}
          disabled={saving}
          fullWidth
        >
          <MenuItem value="">Sin responsable</MenuItem>
          {admins.map((admin) => (
            <MenuItem key={admin.id} value={admin.id}>
              {admin.name}
            </MenuItem>
          ))}
        </TextField>
      </Box>
      <DomainsEditor
        rows={form.domains}
        onChange={(rows) => set('domains', rows)}
        takenDomain={taken}
        disabled={saving}
      />
      <GoogleProfilesEditor
        rows={form.googleProfiles}
        onChange={(rows) => set('googleProfiles', rows)}
        disabled={saving}
      />
      <TextField label="Observaciones" {...text('notes')} multiline minRows={3} />
    </FormDialog>
  );
}
