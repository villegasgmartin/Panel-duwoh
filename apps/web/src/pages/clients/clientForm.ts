import {
  createClientRequestSchema,
  type Client,
  type ClientStatus,
  type CreateClientRequest,
  type MaintenanceType,
} from '@duwoh/shared';

export interface DomainRow {
  domain: string;
  isPrimary: boolean;
}

export interface ProfileRow {
  name: string;
  url: string;
}

/** Estado del formulario: todo texto, vacío = sin dato. */
export interface ClientFormState {
  name: string;
  contactName: string;
  phone: string;
  email: string;
  country: string;
  taxId: string;
  maintenanceType: MaintenanceType;
  status: ClientStatus;
  responsibleId: string;
  lastPaymentDate: string;
  notes: string;
  domains: DomainRow[];
  googleProfiles: ProfileRow[];
}

export const emptyClientForm = (): ClientFormState => ({
  name: '',
  contactName: '',
  phone: '',
  email: '',
  country: 'Argentina',
  taxId: '',
  maintenanceType: 'ninguno',
  status: 'activo',
  responsibleId: '',
  lastPaymentDate: '',
  notes: '',
  domains: [{ domain: '', isPrimary: true }],
  googleProfiles: [],
});

export const clientToForm = (client: Client): ClientFormState => ({
  name: client.name,
  contactName: client.contactName ?? '',
  phone: client.phone ?? '',
  email: client.email ?? '',
  country: client.country ?? '',
  taxId: client.taxId ?? '',
  maintenanceType: client.maintenanceType,
  status: client.status,
  responsibleId: client.responsible?.id ?? '',
  lastPaymentDate: client.lastPaymentDate ?? '',
  notes: client.notes ?? '',
  domains: client.domains.map(({ domain, isPrimary }) => ({ domain, isPrimary })),
  googleProfiles: client.googleProfiles.map(({ name, url }) => ({ name, url })),
});

const orNull = (value: string) => (value.trim() === '' ? null : value);

/** Si hay dominios y ninguno quedó como principal, el primero pasa a serlo. */
export function normalizeDomains(rows: DomainRow[]): DomainRow[] {
  const filled = rows.filter((row) => row.domain.trim() !== '');
  if (filled.length === 0 || filled.some((row) => row.isPrimary)) return filled;
  return filled.map((row, index) => ({ ...row, isPrimary: index === 0 }));
}

/** Pasa el formulario al request y lo valida con el schema de `shared`. */
export function formToRequest(
  form: ClientFormState,
): { ok: true; data: CreateClientRequest } | { ok: false; error: string } {
  const parsed = createClientRequestSchema.safeParse({
    name: form.name,
    contactName: form.contactName,
    phone: form.phone,
    email: orNull(form.email),
    country: form.country,
    taxId: orNull(form.taxId),
    maintenanceType: form.maintenanceType,
    status: form.status,
    responsibleId: orNull(form.responsibleId),
    lastPaymentDate: orNull(form.lastPaymentDate),
    notes: form.notes,
    domains: normalizeDomains(form.domains),
    googleProfiles: form.googleProfiles.filter(
      (row) => row.name.trim() !== '' || row.url.trim() !== '',
    ),
  });
  if (parsed.success) return { ok: true, data: parsed.data };
  const issue = parsed.error.issues[0];
  const field = issue ? FIELD_LABELS[String(issue.path[0])] : undefined;
  return {
    ok: false,
    error: `${field ? `${field}: ` : ''}${issue?.message ?? 'Revisá los datos.'}`,
  };
}

const FIELD_LABELS: Record<string, string> = {
  name: 'Nombre',
  contactName: 'Contacto',
  phone: 'Teléfono',
  email: 'Email',
  country: 'País',
  taxId: 'CUIT',
  lastPaymentDate: 'Último pago',
  notes: 'Observaciones',
  domains: 'Dominios',
  googleProfiles: 'Fichas de Google',
};

/** El dominio que nombra un error `DOMAIN_TAKEN` ("El dominio x.com ya es de otro cliente."). */
export function takenDomain(message: string, rows: DomainRow[]): string | null {
  const lower = message.toLowerCase();
  return (
    rows.find((row) => row.domain.trim() && lower.includes(row.domain.trim().toLowerCase()))
      ?.domain ?? null
  );
}
