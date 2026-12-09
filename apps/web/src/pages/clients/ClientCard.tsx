import { CLIENT_STATUS_LABELS, MAINTENANCE_TYPE_LABELS, type AnyClient } from '@duwoh/shared';
import { Box, ButtonBase, Typography } from '@mui/material';
import { useTheme, type Theme } from '@mui/material/styles';
import { Link as RouterLink } from 'react-router-dom';
import { RowAvatar, StatusDot, TintChip } from '../../shared/ui';
import { formatDate, initialsOf } from '../../shared/utils/format';
import { clientStatusColor } from '../../shared/utils/statusColors';
import { MONO_FONT } from '../../theme/palette';
import { isPaymentStale, primaryDomain } from './clientUtils';

/** Columnas de la fila completa (admin): nombre, estado, mantenimiento, responsable, pago. */
const FULL_COLUMNS = 'minmax(0, 1fr) 104px 150px 150px 132px';

/** Punto y texto del último pago: la firma de cada cliente. */
export function paymentStatus(
  theme: Theme,
  client: { status: string; lastPaymentDate: string | null },
) {
  const { app } = theme.palette;
  if (!client.lastPaymentDate)
    return { color: app.muted, label: 'Sin pago', title: 'Sin pago cargado' };
  const stale = client.status === 'activo' && isPaymentStale(client.lastPaymentDate);
  return {
    color: stale ? app.warning : app.success,
    label: formatDate(client.lastPaymentDate),
    title: stale ? 'Pago atrasado' : 'Pago al día',
  };
}

export function ClientCard({ client }: { client: AnyClient }) {
  const theme = useTheme();
  const { app } = theme.palette;
  const domain = primaryDomain(client);
  const full = client.view === 'full';
  const payment = full ? paymentStatus(theme, client) : null;

  return (
    <li>
      <ButtonBase
        component={RouterLink}
        to={`/clientes/${client.id}`}
        sx={{
          width: '100%',
          px: { xs: 2, md: 2.5 },
          py: 1.5,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: full ? FULL_COLUMNS : '1fr' },
          alignItems: 'center',
          columnGap: 2,
          rowGap: 1,
          textAlign: 'left',
          transition: 'background-color 140ms ease-out',
          '&:hover': { backgroundColor: app.surfaceSoft },
          '&.Mui-focusVisible': { backgroundColor: app.surfaceSoft },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
          <RowAvatar text={initialsOf(client.name)} />
          <Box sx={{ minWidth: 0 }}>
            <Typography noWrap sx={{ fontSize: '0.9375rem', fontWeight: 500, color: app.text }}>
              {client.name}
            </Typography>
            <Typography
              noWrap
              sx={{ fontFamily: MONO_FONT, fontSize: '0.75rem', color: app.muted, mt: 0.25 }}
            >
              {domain ?? 'sin dominio'}
              {client.domains.length > 1 && ` +${client.domains.length - 1}`}
            </Typography>
          </Box>
        </Box>

        {full && payment && (
          <>
            <Box>
              <TintChip
                label={CLIENT_STATUS_LABELS[client.status]}
                color={clientStatusColor(theme, client.status)}
              />
            </Box>
            <Typography noWrap sx={{ fontSize: '0.8125rem', color: app.secondary }}>
              {MAINTENANCE_TYPE_LABELS[client.maintenanceType]}
            </Typography>
            <Typography noWrap sx={{ fontSize: '0.8125rem', color: app.secondary }}>
              {client.responsible?.name ?? 'Sin responsable'}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <StatusDot color={payment.color} title={payment.title} />
              <Typography
                noWrap
                sx={{
                  fontFamily: MONO_FONT,
                  fontSize: '0.75rem',
                  color: payment.color === app.warning ? app.warning : app.secondary,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {payment.label}
              </Typography>
            </Box>
          </>
        )}
      </ButtonBase>
    </li>
  );
}
