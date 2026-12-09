import FileDownloadRoundedIcon from '@mui/icons-material/FileDownloadRounded';
import {
  TIME_REPORT_GROUPS,
  TIME_REPORT_PAGE_SIZE,
  timeReportGroupSchema,
  type TimeEntry,
  type TimeReportGroup,
} from '@duwoh/shared';
import { Box, Button, Card, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useState } from 'react';
import { ApiRequestError } from '../../api/client';
import { getTimeReport } from '../../api/time';
import { useApiData } from '../../shared/hooks/useApiData';
import { useUrlFilters } from '../../shared/hooks/useUrlFilters';
import {
  OptionToggle,
  PageAlert,
  PageHeader,
  PageShell,
  SoftButton,
  Toast,
  getCardStyles,
  useToast,
} from '../../shared/ui';
import { downloadText } from '../../shared/utils/download';
import { formatHours } from '../../shared/utils/duration';
import { MONO_FONT } from '../../theme/palette';
import { TimeBreakdown } from './TimeBreakdown';
import { TimeEntryDialog } from './TimeEntryDialog';
import { TimeEntryList } from './TimeEntryList';
import { TIME_FILTER_KEYS, TimeFilters } from './TimeFilters';
import { entriesToCsv, isRangePreset, presetRange } from './timeReport';

const GROUP_LABELS: Record<TimeReportGroup, string> = {
  project: 'Por proyecto',
  user: 'Por persona',
  task: 'Por tarea',
  day: 'Por día',
};

/** Sección Tiempo (solo admin): cuánto se dedicó, filtrado y agrupado, con exportación a CSV. */
export default function TimePage() {
  const theme = useTheme();
  const { app } = theme.palette;
  const { filters, setFilter, reset, active } = useUrlFilters(TIME_FILTER_KEYS);
  const { toast, showToast, closeToast } = useToast();
  const [today] = useState(() => new Date());
  const [editing, setEditing] = useState<TimeEntry | null>(null);
  const [exporting, setExporting] = useState(false);

  const preset = isRangePreset(filters.rango) ? filters.rango : 'mes';
  const range = presetRange(preset, today, { from: filters.desde, to: filters.hasta });
  const groupBy = timeReportGroupSchema.catch('project').parse(filters.groupBy);
  const page = Math.max(1, Number(filters.page) || 1);
  const query = {
    from: range.from,
    to: range.to,
    projectId: filters.projectId,
    clientId: filters.clientId,
    userId: filters.userId,
    groupBy,
  };
  const report = useApiData(
    () => getTimeReport({ ...query, page: String(page) }),
    JSON.stringify({ ...query, page }),
  );
  const data = report.data;
  const pages = data ? Math.max(1, Math.ceil(data.entryCount / TIME_REPORT_PAGE_SIZE)) : 1;

  const exportCsv = async () => {
    setExporting(true);
    try {
      const all: TimeEntry[] = [];
      for (let p = 1; p <= pages; p++) {
        all.push(...(await getTimeReport({ ...query, page: String(p) })).entries);
      }
      downloadText(`tiempo-${range.from}-a-${range.to}.csv`, entriesToCsv(all), 'text/csv');
    } catch (err) {
      showToast(err instanceof ApiRequestError ? err.message : 'No se pudo exportar.', {
        severity: 'error',
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <PageShell loading={!data && !report.error}>
      <PageHeader
        title="Tiempo"
        description="Cuánto se dedicó a cada proyecto, persona y tarea."
        actions={
          <SoftButton
            startIcon={<FileDownloadRoundedIcon />}
            onClick={() => void exportCsv()}
            disabled={exporting || !data?.entryCount}
          >
            {exporting ? 'Exportando…' : 'Exportar CSV'}
          </SoftButton>
        }
      />
      <TimeFilters
        filters={filters}
        preset={preset}
        setFilter={setFilter}
        onReset={active ? reset : undefined}
      />
      <PageAlert message={report.error?.message} />
      {data && (
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 2fr) minmax(0, 3fr)' },
            alignItems: 'start',
          }}
        >
          <Card elevation={0} sx={{ ...getCardStyles(theme), p: { xs: 2, md: 2.5 } }}>
            <Typography sx={{ fontSize: '0.8125rem', color: app.secondary }}>
              Total del {range.from.split('-').reverse().join('/')} al{' '}
              {range.to.split('-').reverse().join('/')}
            </Typography>
            <Typography
              sx={{
                mt: 0.5,
                mb: 2.5,
                fontFamily: MONO_FONT,
                fontSize: { xs: '2.25rem', md: '2.75rem' },
                lineHeight: 1,
                color: app.text,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {formatHours(data.totalSeconds)}
            </Typography>
            <OptionToggle
              label="Agrupar"
              value={groupBy}
              onChange={(value) => setFilter('groupBy', value === 'project' ? '' : value)}
              options={TIME_REPORT_GROUPS.map((value) => ({ value, label: GROUP_LABELS[value] }))}
            />
            <Box sx={{ mt: 2.5 }}>
              <TimeBreakdown groups={data.groups} byDay={groupBy === 'day'} />
            </Box>
          </Card>
          <Card elevation={0} sx={{ ...getCardStyles(theme), p: { xs: 2, md: 2.5 } }}>
            <Typography sx={{ fontSize: '0.875rem', fontWeight: 500, color: app.text, mb: 1 }}>
              Registros{' '}
              <Box component="span" sx={{ fontFamily: MONO_FONT, color: app.muted }}>
                {data.entryCount}
              </Box>
            </Typography>
            {data.entries.length === 0 ? (
              <Typography sx={{ fontSize: '0.875rem', color: app.muted }}>
                Sin registros en este rango
              </Typography>
            ) : (
              <TimeEntryList
                entries={data.entries}
                showUser
                showTask
                onEdit={setEditing}
                onDeleted={report.reload}
                onError={(message) => showToast(message, { severity: 'error' })}
              />
            )}
            {pages > 1 && (
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  mt: 1.5,
                }}
              >
                <Button
                  disabled={page <= 1}
                  onClick={() => setFilter('page', page - 1 > 1 ? String(page - 1) : '')}
                >
                  Anterior
                </Button>
                <Typography sx={{ fontFamily: MONO_FONT, fontSize: '0.75rem', color: app.muted }}>
                  {page} / {pages}
                </Typography>
                <Button
                  disabled={page >= pages}
                  onClick={() => setFilter('page', String(page + 1))}
                >
                  Siguiente
                </Button>
              </Box>
            )}
          </Card>
        </Box>
      )}
      {editing && (
        <TimeEntryDialog
          entry={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            report.reload();
            showToast('Registro corregido');
          }}
        />
      )}
      <Toast toast={toast} onClose={closeToast} />
    </PageShell>
  );
}
