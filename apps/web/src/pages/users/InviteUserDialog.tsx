import PersonAddAlt1RoundedIcon from '@mui/icons-material/PersonAddAlt1Rounded';
import {
  createUserRequestSchema,
  ROLE_LABELS,
  ROLES,
  type AdminUser,
  type Role,
} from '@duwoh/shared';
import { MenuItem, TextField, Typography } from '@mui/material';
import { useState, type FormEvent } from 'react';
import { ApiRequestError } from '../../api/client';
import { inviteUser } from '../../api/users';
import { FormDialog } from '../../shared/ui';

const ROLE_HELP: Record<Role, string> = {
  admin: 'Ve y edita todo, incluidos usuarios y clientes.',
  member: 'Ve y trabaja en los proyectos que tenga asignados.',
  client: 'Solo ve el avance de los proyectos que le asignes.',
};

interface InviteUserDialogProps {
  open: boolean;
  onClose: () => void;
  onInvited: (user: AdminUser) => void;
}

export function InviteUserDialog({ open, onClose, onInvited }: InviteUserDialogProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('member');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const close = () => {
    setName('');
    setEmail('');
    setRole('member');
    setError(null);
    onClose();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = createUserRequestSchema.safeParse({ name, email, role });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Revisá los datos.');
    setSaving(true);
    setError(null);
    try {
      const user = await inviteUser(parsed.data);
      close();
      onInvited(user);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'No se pudo enviar la invitación.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormDialog
      open={open}
      onClose={close}
      onSubmit={(event) => void submit(event)}
      saving={saving}
      error={error}
      icon={<PersonAddAlt1RoundedIcon />}
      title="Invitar usuario"
      subtitle="Le llega un email para elegir su contraseña (vence en 48 h)."
      submitLabel="Enviar invitación"
    >
      <TextField
        label="Nombre"
        value={name}
        onChange={(e) => setName(e.target.value)}
        fullWidth
        autoFocus
      />
      <TextField
        label="Email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        fullWidth
      />
      <TextField
        select
        label="Rol"
        value={role}
        onChange={(e) => setRole(e.target.value as Role)}
        fullWidth
      >
        {ROLES.map((option) => (
          <MenuItem key={option} value={option}>
            {ROLE_LABELS[option]}
          </MenuItem>
        ))}
      </TextField>
      <Typography sx={{ fontSize: '0.82rem', color: 'text.secondary', mt: -1 }}>
        {ROLE_HELP[role]}
      </Typography>
    </FormDialog>
  );
}
