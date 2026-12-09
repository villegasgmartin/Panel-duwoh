import FilterAltOffRoundedIcon from '@mui/icons-material/FilterAltOffRounded';
import FilterListRoundedIcon from '@mui/icons-material/FilterListRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import {
  Button,
  Card,
  FormControl,
  InputAdornment,
  InputLabel,
  Select,
  TextField,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useId, type ReactNode } from 'react';
import { SectionLabel } from './SectionLabel';
import { Stack } from './Stack';
import { getCardStyles, getMenuProps, getSoftBackground } from './styles';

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
          borderRadius: '12px',
          backgroundColor: getSoftBackground(theme),
          '& .MuiSelect-select': { display: 'flex', alignItems: 'center', fontSize: '0.9rem' },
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
  placeholder = 'Buscar…',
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
          borderRadius: '12px',
          backgroundColor: getSoftBackground(theme),
          fontSize: '0.9rem',
        },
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
  title?: string;
  subtitle?: ReactNode;
  onReset?: () => void;
  children: ReactNode;
}

export function FilterBar({ title = 'Filtros', subtitle, onReset, children }: FilterBarProps) {
  const theme = useTheme();
  return (
    <Card elevation={0} sx={{ ...getCardStyles(theme, '20px'), p: { xs: 1.5, md: 1.75 } }}>
      <Stack
        direction={{ xs: 'column', lg: 'row' }}
        spacing={1.5}
        alignItems={{ xs: 'stretch', lg: 'center' }}
        justifyContent="space-between"
      >
        <SectionLabel icon={<FilterListRoundedIcon />} title={title} subtitle={subtitle} />
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1.2}
          alignItems={{ xs: 'stretch', md: 'center' }}
          justifyContent="flex-end"
          sx={{ flex: 1 }}
        >
          {children}
          {onReset && (
            <Button
              variant="outlined"
              startIcon={<FilterAltOffRoundedIcon />}
              onClick={onReset}
              sx={{ height: 40, borderRadius: '12px', fontWeight: 800, whiteSpace: 'nowrap' }}
            >
              Limpiar
            </Button>
          )}
        </Stack>
      </Stack>
    </Card>
  );
}
