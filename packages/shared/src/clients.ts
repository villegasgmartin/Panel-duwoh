import { z } from 'zod';
import {
  httpsUrlSchema,
  isoDateSchema,
  optionalText,
  refSchema,
  requiredText,
  searchQuerySchema,
  timestampSchema,
} from './common.js';
import { emailSchema } from './users.js';

export const MAINTENANCE_TYPES = [
  'ninguno',
  'trabajo_unico',
  'tecnico',
  'seo_local',
  'seo_web',
  'completo',
] as const;
export const maintenanceTypeSchema = z.enum(MAINTENANCE_TYPES);
export type MaintenanceType = z.infer<typeof maintenanceTypeSchema>;
export const MAINTENANCE_TYPE_LABELS: Record<MaintenanceType, string> = {
  ninguno: 'Sin mantenimiento',
  trabajo_unico: 'Trabajo único',
  tecnico: 'Técnico',
  seo_local: 'SEO local',
  seo_web: 'SEO web',
  completo: 'Completo',
};

export const CLIENT_STATUSES = ['activo', 'pausado', 'baja'] as const;
export const clientStatusSchema = z.enum(CLIENT_STATUSES);
export type ClientStatus = z.infer<typeof clientStatusSchema>;
export const CLIENT_STATUS_LABELS: Record<ClientStatus, string> = {
  activo: 'Activo',
  pausado: 'Pausado',
  baja: 'Baja',
};

const DOMAIN_RE =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/;

/** Dominio normalizado: minúsculas, sin protocolo ni barra final. */
export const domainSchema = z
  .string()
  .trim()
  .toLowerCase()
  .transform((value) => value.replace(/^https?:\/\//, '').replace(/\/+$/, ''))
  .pipe(z.string().regex(DOMAIN_RE, 'Dominio inválido (por ejemplo, cliente.com.ar).'));

/** CUIT/CUIL: 11 dígitos con dígito verificador válido. Acepta guiones y espacios, y los saca. */
export const taxIdSchema = z
  .string()
  .transform((value) => value.replace(/[\s-]/g, ''))
  .pipe(z.string().regex(/^\d{11}$/, 'El CUIT tiene que tener 11 dígitos.'))
  .refine(isValidCuit, 'El CUIT no es válido (dígito verificador).');

function isValidCuit(cuit: string): boolean {
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const digits = [...cuit].map(Number);
  const sum = weights.reduce((acc, weight, i) => acc + weight * (digits[i] ?? 0), 0);
  const mod = 11 - (sum % 11);
  const check = mod === 11 ? 0 : mod;
  return check !== 10 && check === digits[10];
}

export const clientDomainInputSchema = z.object({
  domain: domainSchema,
  isPrimary: z.boolean().optional(),
});

export const googleProfileInputSchema = z.object({
  name: requiredText(200),
  url: httpsUrlSchema,
});

const domainList = z
  .array(clientDomainInputSchema)
  .max(50)
  .refine(
    (items) => new Set(items.map((item) => item.domain)).size === items.length,
    'Hay dominios repetidos.',
  )
  .refine(
    (items) => items.filter((item) => item.isPrimary).length <= 1,
    'Solo un dominio puede ser el principal.',
  );

const clientFields = {
  name: requiredText(200),
  contactName: optionalText(200).optional(),
  phone: optionalText(50).optional(),
  email: emailSchema.nullable().optional(),
  country: optionalText(100).optional(),
  taxId: taxIdSchema.nullable().optional(),
  maintenanceType: maintenanceTypeSchema.optional(),
  status: clientStatusSchema.optional(),
  responsibleId: z.uuid().nullable().optional(),
  lastPaymentDate: isoDateSchema.nullable().optional(),
  notes: optionalText(5000).optional(),
  domains: domainList.optional(),
  googleProfiles: z.array(googleProfileInputSchema).max(50).optional(),
};

export const createClientRequestSchema = z.object(clientFields);
export type CreateClientRequest = z.infer<typeof createClientRequestSchema>;

/** Si llegan `domains` o `googleProfiles`, reemplazan la lista completa. */
export const updateClientRequestSchema = z.object({
  ...clientFields,
  name: clientFields.name.optional(),
});
export type UpdateClientRequest = z.infer<typeof updateClientRequestSchema>;

export const listClientsQuerySchema = z.object({
  status: clientStatusSchema.optional(),
  maintenanceType: maintenanceTypeSchema.optional(),
  responsibleId: z.uuid().optional(),
  q: searchQuerySchema.optional(),
});
export type ListClientsQuery = z.infer<typeof listClientsQuerySchema>;

export const clientDomainSchema = z.object({
  id: z.uuid(),
  domain: z.string(),
  isPrimary: z.boolean(),
});
export const googleProfileSchema = z.object({ id: z.uuid(), name: z.string(), url: z.string() });

/** Ficha completa (admin). */
export const clientSchema = z.object({
  view: z.literal('full'),
  id: z.uuid(),
  name: z.string(),
  contactName: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  country: z.string().nullable(),
  taxId: z.string().nullable(),
  maintenanceType: maintenanceTypeSchema,
  status: clientStatusSchema,
  responsible: refSchema.nullable(),
  lastPaymentDate: z.string().nullable(),
  notes: z.string().nullable(),
  domains: z.array(clientDomainSchema),
  googleProfiles: z.array(googleProfileSchema),
  projects: z.array(refSchema),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type Client = z.infer<typeof clientSchema>;

/** Lo que ve un member: nombre, dominios y fichas de Google. */
export const clientLimitedSchema = z.object({
  view: z.literal('limited'),
  id: z.uuid(),
  name: z.string(),
  domains: z.array(clientDomainSchema),
  googleProfiles: z.array(googleProfileSchema),
});
export type ClientLimited = z.infer<typeof clientLimitedSchema>;

export const anyClientSchema = z.discriminatedUnion('view', [clientSchema, clientLimitedSchema]);
export type AnyClient = z.infer<typeof anyClientSchema>;

export const clientListResponseSchema = z.object({ clients: z.array(anyClientSchema) });
export type ClientListResponse = z.infer<typeof clientListResponseSchema>;

export const clientResponseSchema = z.object({ client: anyClientSchema });
export type ClientResponse = z.infer<typeof clientResponseSchema>;
