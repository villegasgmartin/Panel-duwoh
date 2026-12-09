import BadgeRoundedIcon from '@mui/icons-material/BadgeRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import EventRoundedIcon from '@mui/icons-material/EventRounded';
import FolderRoundedIcon from '@mui/icons-material/FolderRounded';
import LanguageRoundedIcon from '@mui/icons-material/LanguageRounded';
import MailRoundedIcon from '@mui/icons-material/MailRounded';
import NotesRoundedIcon from '@mui/icons-material/NotesRounded';
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import PhoneRoundedIcon from '@mui/icons-material/PhoneRounded';
import PlaceRoundedIcon from '@mui/icons-material/PlaceRounded';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import SupervisorAccountRoundedIcon from '@mui/icons-material/SupervisorAccountRounded';
import type { AnyClient } from '@duwoh/shared';
import { Box, Card, Link, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import type { ReactNode } from 'react';
import {
  IconAction,
  InfoBox,
  SectionLabel,
  Stack,
  StatusDot,
  TintChip,
  getCardStyles,
} from '../../shared/ui';
import { Link as RouterLink } from 'react-router-dom';
import { MONO_FONT } from '../../theme/palette';
import { paymentStatus } from './ClientCard';
import { copyToClipboard, formatDate, normalizeUrl } from '../../shared/utils/format';

function Block({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <Card elevation={0} sx={{ ...getCardStyles(theme), p: { xs: 2, md: 2.5 } }}>
      <SectionLabel icon={icon} title={title} />
      <Box sx={{ mt: 2 }}>{children}</Box>
    </Card>
  );
}

const grid = {
  display: 'grid',
  columnGap: 3,
  rowGap: 1.5,
  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: '1fr 1fr 1fr' },
} as const;

export function ClientInfo({
  client,
  onCopied,
}: {
  client: AnyClient;
  onCopied: (ok: boolean) => void;
}) {
  const theme = useTheme();
  const copy = async (text: string) => onCopied(await copyToClipboard(text));
  const payment = client.view === 'full' ? paymentStatus(theme, client) : null;

  return (
    <Stack spacing={2}>
      {client.view === 'full' && payment && (
        <Block icon={<PersonRoundedIcon />} title="Datos">
          <Box sx={grid}>
            <InfoBox
              icon={<PersonRoundedIcon />}
              title={client.contactName ?? '—'}
              subtitle="Contacto"
            />
            <InfoBox icon={<PhoneRoundedIcon />} title={client.phone ?? '—'} subtitle="Teléfono" />
            <InfoBox icon={<MailRoundedIcon />} title={client.email ?? '—'} subtitle="Email" />
            <InfoBox icon={<PlaceRoundedIcon />} title={client.country ?? '—'} subtitle="País" />
            <InfoBox icon={<BadgeRoundedIcon />} title={client.taxId ?? '—'} subtitle="CUIT" />
            <InfoBox
              icon={<SupervisorAccountRoundedIcon />}
              title={client.responsible?.name ?? 'Sin responsable'}
              subtitle="Responsable"
            />
            <InfoBox icon={<EventRoundedIcon />} subtitle="Último pago">
              <Stack direction="row" alignItems="center" spacing={1} sx={{ mt: 0.5 }}>
                <StatusDot color={payment.color} title={payment.title} />
                <Typography
                  sx={{
                    fontFamily: MONO_FONT,
                    fontSize: '0.8125rem',
                    color: theme.palette.app.text,
                  }}
                >
                  {client.lastPaymentDate ? formatDate(client.lastPaymentDate) : 'Sin cargar'}
                </Typography>
              </Stack>
            </InfoBox>
          </Box>
        </Block>
      )}

      <Block icon={<LanguageRoundedIcon />} title="Dominios">
        {client.domains.length === 0 ? (
          <Typography sx={{ color: theme.palette.app.secondary }}>Sin dominios cargados</Typography>
        ) : (
          <Stack spacing={1}>
            {client.domains.map((domain) => (
              <InfoBox
                key={domain.id}
                icon={<LanguageRoundedIcon />}
                title={
                  <Link
                    href={normalizeUrl(domain.domain)}
                    target="_blank"
                    rel="noopener noreferrer"
                    underline="hover"
                    sx={{ fontFamily: MONO_FONT, fontSize: '0.8125rem', color: 'inherit' }}
                  >
                    {domain.domain}
                  </Link>
                }
              >
                <Stack direction="row" alignItems="center" spacing={1} sx={{ mt: 0.6 }}>
                  {domain.isPrimary && <TintChip label="Principal" height={20} />}
                  <IconAction
                    title={`Copiar ${domain.domain}`}
                    size={30}
                    onClick={() => void copy(domain.domain)}
                  >
                    <ContentCopyRoundedIcon sx={{ fontSize: 16 }} />
                  </IconAction>
                </Stack>
              </InfoBox>
            ))}
          </Stack>
        )}
      </Block>

      <Block icon={<StorefrontRoundedIcon />} title="Fichas de Google">
        {client.googleProfiles.length === 0 ? (
          <Typography sx={{ color: theme.palette.app.secondary }}>Sin fichas cargadas</Typography>
        ) : (
          <Box sx={grid}>
            {client.googleProfiles.map((profile) => (
              <InfoBox
                key={profile.id}
                icon={<StorefrontRoundedIcon />}
                title={
                  <Link
                    href={profile.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    underline="hover"
                  >
                    {profile.name}
                  </Link>
                }
              />
            ))}
          </Box>
        )}
      </Block>

      {client.view === 'full' && (
        <>
          <Block icon={<FolderRoundedIcon />} title="Proyectos">
            {client.projects.length === 0 ? (
              <Typography sx={{ color: theme.palette.app.secondary }}>Sin proyectos</Typography>
            ) : (
              <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ rowGap: 1 }}>
                {client.projects.map((project) => (
                  <Link
                    key={project.id}
                    component={RouterLink}
                    to={`/proyectos/${project.id}`}
                    underline="hover"
                    sx={{ fontSize: '0.875rem', color: theme.palette.app.text }}
                  >
                    {project.name}
                  </Link>
                ))}
              </Stack>
            )}
          </Block>
          {client.notes && (
            <Block icon={<NotesRoundedIcon />} title="Observaciones">
              <Typography
                sx={{ whiteSpace: 'pre-wrap', color: theme.palette.app.text, fontSize: '0.92rem' }}
              >
                {client.notes}
              </Typography>
            </Block>
          )}
        </>
      )}
    </Stack>
  );
}
