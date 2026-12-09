import FilterAltOffRoundedIcon from '@mui/icons-material/FilterAltOffRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import { Button, FormControl, InputAdornment, InputLabel, Select, TextField } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useId, type ReactNode } from 'react';
import { Stack } from './Stack';
import { getMenuProps } from './styles';

interface FilterSelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  minWidth?: number;
  children: ReactNode;
}

export function FilterSelect({
  label,
  value,
  onChange,
  minWidth = 200,
  children,
}: FilterSelectProps) {
  const theme = useTheme();
  const labelId = useId();
  return (
    <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: minWidth } }}>
      <InputLabel id={labelId}>{label}</InputLabel>
      <Select
        labelId={labelId}
        label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        MenuProps={getMenuProps(theme)}
        sx={{
          borderRadius: '10px',
          backgroundColor: theme.palette.app.surface,
          '& .MuiSelect-select': { display: 'flex', alignItems: 'center', fontSize: '0.875rem' },
        }}
      >
        {children}
      </Select>
    </FormControl>
  );
}

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  width?: number;
}

export function SearchField({
  value,
  onChange,
  placeholder = 'Buscar',
  width = 300,
}: SearchFieldProps) {
  const theme = useTheme();
  return (
    <TextField
      placeholder={placeholder}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      size="small"
      sx={{
        width: { xs: '100%', md: width },
        '& .MuiOutlinedInput-root': {
          borderRadius: '10px',
          backgroundColor: theme.palette.app.surface,
          fontSize: '0.875rem',
        },
        '& .MuiInputAdornment-root svg': { fontSize: 18, color: theme.palette.app.muted },
      }}
      slotProps={{
        htmlInput: { 'aria-label': placeholder },
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <SearchRoundedIcon />
            </InputAdornment>
          ),
        },
      }}
    />
  );
}

interface FilterBarProps {
  /** Nombre accesible del grupo de filtros. */
  title?: string;
  onReset?: (() => void) | undefined;
  children: ReactNode;
}

/** Fila de filtros sin tarjeta: búsqueda primero, selects a continuación y "Limpiar" al final. */
export function FilterBar({ title = 'Filtros', onReset, children }: FilterBarProps) {
  const theme = useTheme();
  return (
    <Stack
      role="group"
      aria-label={title}
      direction={{ xs: 'column', md: 'row' }}
      spacing={1}
      alignItems={{ xs: 'stretch', md: 'center' }}
      flexWrap="wrap"
      useFlexGap
    >
      {children}
      {onReset && (
        <Button
          variant="text"
          startIcon={<FilterAltOffRoundedIcon />}
          onClick={onReset}
          sx={{
            height: 40,
            px: 1.5,
            borderRadius: '10px',
            color: theme.palette.app.secondary,
            whiteSpace: 'nowrap',
            '& svg': { fontSize: 18 },
            '&:hover': {
              backgroundColor: theme.palette.app.surfaceSoft,
              color: theme.palette.app.text,
            },
          }}
        >
          Limpiar
        </Button>
      )}
    </Stack>
  );
}
