import AddRoundedIcon from '@mui/icons-material/AddRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import StarOutlineRoundedIcon from '@mui/icons-material/StarOutlineRounded';
import { Box, Button, IconButton, TextField, Tooltip, Typography } from '@mui/material';
import { Stack } from '../../shared/ui';
import type { DomainRow, ProfileRow } from './clientForm';

interface DomainsEditorProps {
  rows: DomainRow[];
  onChange: (rows: DomainRow[]) => void;
  /** Dominio que la API rechazó por ser de otro cliente. */
  takenDomain: string | null;
  disabled: boolean;
}

export function DomainsEditor({ rows, onChange, takenDomain, disabled }: DomainsEditorProps) {
  const update = (index: number, patch: Partial<DomainRow>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const setPrimary = (index: number) =>
    onChange(rows.map((row, i) => ({ ...row, isPrimary: i === index })));

  return (
    <Box>
      <Typography sx={{ fontWeight: 500, mb: 1 }}>Dominios</Typography>
      <Stack spacing={1}>
        {rows.map((row, index) => {
          const taken = takenDomain !== null && row.domain === takenDomain;
          return (
            <Stack key={index} direction="row" spacing={1} alignItems="flex-start">
              <TextField
                size="small"
                fullWidth
                label={`Dominio ${index + 1}`}
                placeholder="cliente.com.ar"
                value={row.domain}
                disabled={disabled}
                onChange={(e) => update(index, { domain: e.target.value })}
                error={taken}
                helperText={taken ? 'Este dominio ya es de otro cliente.' : undefined}
              />
              <Tooltip title={row.isPrimary ? 'Dominio principal' : 'Marcar como principal'}>
                <span>
                  <IconButton
                    aria-label={
                      row.isPrimary
                        ? `Dominio ${index + 1} es el principal`
                        : `Marcar dominio ${index + 1} como principal`
                    }
                    aria-pressed={row.isPrimary}
                    onClick={() => setPrimary(index)}
                    disabled={disabled}
                    color={row.isPrimary ? 'warning' : 'default'}
                  >
                    {row.isPrimary ? <StarRoundedIcon /> : <StarOutlineRoundedIcon />}
                  </IconButton>
                </span>
              </Tooltip>
              <IconButton
                aria-label={`Quitar dominio ${index + 1}`}
                onClick={() => onChange(rows.filter((_, i) => i !== index))}
                disabled={disabled}
              >
                <DeleteOutlineRoundedIcon />
              </IconButton>
            </Stack>
          );
        })}
      </Stack>
      <Button
        size="small"
        startIcon={<AddRoundedIcon />}
        disabled={disabled}
        onClick={() => onChange([...rows, { domain: '', isPrimary: rows.length === 0 }])}
        sx={{ mt: 1 }}
      >
        Agregar dominio
      </Button>
    </Box>
  );
}

interface ProfilesEditorProps {
  rows: ProfileRow[];
  onChange: (rows: ProfileRow[]) => void;
  disabled: boolean;
}

export function GoogleProfilesEditor({ rows, onChange, disabled }: ProfilesEditorProps) {
  const update = (index: number, patch: Partial<ProfileRow>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  return (
    <Box>
      <Typography sx={{ fontWeight: 500, mb: 1 }}>Fichas de Google</Typography>
      <Stack spacing={1}>
        {rows.map((row, index) => (
          <Stack
            key={index}
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            alignItems={{ xs: 'stretch', sm: 'flex-start' }}
          >
            <TextField
              size="small"
              label="Nombre"
              value={row.name}
              disabled={disabled}
              onChange={(e) => update(index, { name: e.target.value })}
              sx={{ flex: 1 }}
            />
            <TextField
              size="small"
              label="URL"
              placeholder="https://maps.app.goo.gl/…"
              value={row.url}
              disabled={disabled}
              onChange={(e) => update(index, { url: e.target.value })}
              sx={{ flex: 2 }}
            />
            <IconButton
              aria-label={`Quitar ficha ${index + 1}`}
              onClick={() => onChange(rows.filter((_, i) => i !== index))}
              disabled={disabled}
            >
              <DeleteOutlineRoundedIcon />
            </IconButton>
          </Stack>
        ))}
      </Stack>
      <Button
        size="small"
        startIcon={<AddRoundedIcon />}
        disabled={disabled}
        onClick={() => onChange([...rows, { name: '', url: '' }])}
        sx={{ mt: 1 }}
      >
        Agregar ficha
      </Button>
    </Box>
  );
}
