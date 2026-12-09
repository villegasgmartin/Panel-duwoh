import { Box, ButtonBase, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { PROJECT_COLORS } from './projectForm';

/** Muestras de color del proyecto. */
export function ColorPicker({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (color: string) => void;
  disabled?: boolean;
}) {
  const theme = useTheme();
  const { app } = theme.palette;
  return (
    <Box>
      <Typography sx={{ mb: 1, fontSize: '0.8125rem', color: app.secondary }}>Color</Typography>
      <Box role="radiogroup" aria-label="Color" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {PROJECT_COLORS.map((color) => {
          const selected = value.toUpperCase() === color;
          return (
            <ButtonBase
              key={color}
              role="radio"
              aria-checked={selected}
              aria-label={color}
              disabled={disabled}
              onClick={() => onChange(color)}
              sx={{
                width: 28,
                height: 28,
                borderRadius: '8px',
                bgcolor: color,
                outline: selected ? `2px solid ${app.text}` : 'none',
                outlineOffset: 2,
                transition: 'outline-color 140ms ease-out',
              }}
            />
          );
        })}
      </Box>
    </Box>
  );
}
