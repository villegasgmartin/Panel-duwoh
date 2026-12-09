import EditRoundedIcon from '@mui/icons-material/EditRounded';
import PersonOffRoundedIcon from '@mui/icons-material/PersonOffRounded';
import { ROLE_LABELS, updateUserRequestSchema, type AdminUser, type Role } from '@duwoh/shared';
import { FormControlLabel, MenuItem, Switch, TextField } from '@mui/material';
import { useState, type FormEvent } from 'react';
import { ApiRequestError } from '../../api/client';
import { updateUser } from '../../api/users';
import { ConfirmDialog, FormDialog } from '../../shared/ui';
import { rolesFor } from './userUtils';

interface EditUserDialogProps {
  user: AdminUser;
  /** Es el usuario de la sesión: no puede cambiarse el rol ni desactivarse. */
  isSelf: boolean;
  onClose: () => void;
  onSaved: (user: AdminUser) => void;
}

/** Se monta con `key={user.id}`: el estado arranca con los datos del usuario. */
export function EditUserDialog({ user, isSelf, onClose, onSaved }: EditUserDialogProps) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [role, setRole] = useState<Role>(user.role);
  const [isActive, setIsActive] = useState(user.isActive);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const save = async () => {
    const changes = {
      ...(name !== user.name ? { name } : {}),
      ...(email !== user.email ? { email } : {}),
      ...(role !== user.role ? { role } : {}),
      ...(isActive !== user.isActive ? { isActive } : {}),
    };
    if (Object.keys(changes).length === 0) return onClose();
    const parsed = updateUserRequestSchema.safeParse(changes);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Revisá los datos.');
    setSaving(true);
    setError(null);
    try {
      onSaved(await updateUser(user.id, parsed.data));
      onClose();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'No se pudo guardar.');
    } finally {
      setSaving(false);
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (user.isActive && !isActive) setConfirmOpen(true);
    else void save();
  };

  return (
    <>
      <FormDialog
        open
        onClose={onClose}
        onSubmit={submit}
        saving={saving}
        error={error}
        icon={<EditRoundedIcon />}
        title="Editar usuario"
        subtitle={user.email}
        submitLabel="Guardar"
      >
        <TextField
          label="Nombre"
          value={name}
          onChange={(e) => setName(e.target.value)}
          fullWidth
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
          disabled={isSelf || user.role === 'client'}
          helperText={
            isSelf
              ? 'No podés cambiar tu propio rol.'
              : user.role === 'client'
                ? 'Un cliente no puede pasar al equipo: invitalo con otro usuario.'
                : undefined
          }
          fullWidth
        >
          {rolesFor(user.role).map((option) => (
            <MenuItem key={option} value={option}>
              {ROLE_LABELS[option]}
            </MenuItem>
          ))}
        </TextField>
        <FormControlLabel
          control={
            <Switch
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              disabled={isSelf}
            />
          }
          label={isSelf ? 'Activo (no podés desactivarte)' : 'Activo'}
        />
      </FormDialog>

      <ConfirmDialog
        open={confirmOpen}
        title="Desactivar usuario"
        text="No va a poder entrar y se cierran sus sesiones abiertas. Podés reactivarlo cuando quieras."
        icon={<PersonOffRoundedIcon />}
        confirmLabel="Desactivar"
        confirmIcon={<PersonOffRoundedIcon />}
        previewTitle={user.name}
        previewSubtitle={user.email}
        busy={saving}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          void save();
        }}
      />
    </>
  );
}
