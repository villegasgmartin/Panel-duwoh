import KeyboardCapslockRoundedIcon from '@mui/icons-material/KeyboardCapslockRounded';
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import { IconButton, InputAdornment, TextField, type TextFieldProps } from '@mui/material';
import { useState, type KeyboardEvent } from 'react';
import { Stack } from '../ui/Stack';

type PasswordFieldProps = Omit<TextFieldProps, 'type' | 'onChange' | 'value'> & {
  value: string;
  onChange: (value: string) => void;
};

/** Campo de contraseña con botón para mostrarla y aviso de Bloq Mayús. */
export function PasswordField({
  value,
  onChange,
  helperText,
  disabled,
  slotProps,
  ...props
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const trackCapsLock = (event: KeyboardEvent) => setCapsLock(event.getModifierState('CapsLock'));

  const capsWarning = capsLock ? (
    <Stack
      component="span"
      direction="row"
      alignItems="center"
      spacing={0.5}
      sx={{ color: 'warning.main' }}
    >
      <KeyboardCapslockRoundedIcon sx={{ fontSize: 16 }} />
      <span>Bloq Mayús está activado</span>
    </Stack>
  ) : null;

  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={trackCapsLock}
      onKeyUp={trackCapsLock}
      onBlur={() => setCapsLock(false)}
      helperText={capsWarning ?? helperText}
      slotProps={{
        ...slotProps,
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <IconButton
                aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                onClick={() => setVisible((prev) => !prev)}
                disabled={disabled}
                edge="end"
                size="small"
              >
                {visible ? (
                  <VisibilityOffRoundedIcon fontSize="small" />
                ) : (
                  <VisibilityRoundedIcon fontSize="small" />
                )}
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  );
}
