import MoreHorizRoundedIcon from '@mui/icons-material/MoreHorizRounded';
import type { TimeEntry } from '@duwoh/shared';
import { Box, IconButton, Menu, MenuItem, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useState } from 'react';
import { ApiRequestError } from '../../api/client';
import { deleteTimeEntry } from '../../api/time';
import { ConfirmDialog, StatusDot } from '../../shared/ui';
import { formatHourMinute, formatHours } from '../../shared/utils/duration';
import { formatDate } from '../../shared/utils/format';
import { MONO_FONT } from '../../theme/palette';

interface TimeEntryListProps {
  entries: TimeEntry[];
  showUser: boolean;
  showTask: boolean;
  /** Sin esto, no se ofrece corregir (proyecto archivado). */
  onEdit?: ((entry: TimeEntry) => void) | undefined;
  onDeleted: () => void;
  onError?: (message: string) => void;
}

/** Registros: día, horario, duración y, según dónde se muestre, la persona y la tarea. */
export function TimeEntryList({
  entries,
  showUser,
  showTask,
  onEdit,
  onDeleted,
  onError,
}: TimeEntryListProps) {
  const theme = useTheme();
  const { app } = theme.palette;
  const [menu, setMenu] = useState<{ anchor: HTMLElement; entry: TimeEntry } | null>(null);
  const [deleting, setDeleting] = useState<TimeEntry | null>(null);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteTimeEntry(deleting.id);
      setDeleting(null);
      onDeleted();
    } catch (err) {
      onError?.(err instanceof ApiRequestError ? err.message : 'No se pudo borrar el registro.');
    } finally {
      setBusy(false);
    }
  };

  const mono = { fontFamily: MONO_FONT, fontSize: '0.75rem', fontVariantNumeric: 'tabular-nums' };

  return (
    <>
      <Box component="ul" aria-label="Registros de tiempo" sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {entries.map((entry) => (
          <Box
            component="li"
            key={entry.id}
            sx={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr) auto 32px',
              alignItems: 'center',
              columnGap: 1.5,
              py: 0.75,
              borderTop: `1px solid ${app.borderSoft}`,
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              {showTask && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
                  <StatusDot color={entry.project.color} />
                  <Typography noWrap sx={{ fontSize: '0.8125rem', color: app.text }}>
                    {entry.task.title}
                    <Box component="span" sx={{ color: app.muted }}>
                      {' '}
                      · {entry.project.name}
                    </Box>
                  </Typography>
                </Box>
              )}
              <Typography noWrap sx={{ ...mono, color: app.secondary }}>
                {formatDate(entry.startedAt)} · {formatHourMinute(entry.startedAt)}–
                {entry.endedAt ? formatHourMinute(entry.endedAt) : 'ahora'}
                {showUser && (
                  <Box component="span" sx={{ fontFamily: 'inherit' }}>
                    {' '}
                    · {entry.user.name}
                  </Box>
                )}
                {entry.source === 'manual' && ' · a mano'}
              </Typography>
              {entry.note && (
                <Typography noWrap sx={{ fontSize: '0.75rem', color: app.muted }}>
                  {entry.note}
                </Typography>
              )}
            </Box>
            <Typography sx={{ ...mono, color: entry.endedAt ? app.text : app.accent }}>
              {formatHours(entry.seconds)}
            </Typography>
            {onEdit ? (
              <IconButton
                aria-label="Opciones del registro"
                size="small"
                onClick={(e) => setMenu({ anchor: e.currentTarget, entry })}
                sx={{ color: app.muted }}
              >
                <MoreHorizRoundedIcon fontSize="small" />
              </IconButton>
            ) : (
              <span />
            )}
          </Box>
        ))}
      </Box>
      <Menu anchorEl={menu?.anchor} open={menu !== null} onClose={() => setMenu(null)}>
        <MenuItem
          disabled={!menu?.entry.endedAt}
          onClick={() => {
            if (menu) onEdit?.(menu.entry);
            setMenu(null);
          }}
        >
          {menu?.entry.endedAt ? 'Corregir' : 'Pausalo para corregirlo'}
        </MenuItem>
        <MenuItem
          onClick={() => {
            setDeleting(menu?.entry ?? null);
            setMenu(null);
          }}
          sx={{ color: 'error.main' }}
        >
          Borrar
        </MenuItem>
      </Menu>
      <ConfirmDialog
        open={deleting !== null}
        title="Borrar registro de tiempo"
        confirmLabel="Borrar"
        irreversible
        previewTitle={deleting ? formatHours(deleting.seconds) : undefined}
        previewSubtitle={deleting ? `${deleting.task.title} · ${deleting.user.name}` : undefined}
        busy={busy}
        onClose={() => setDeleting(null)}
        onConfirm={() => void remove()}
      />
    </>
  );
}
