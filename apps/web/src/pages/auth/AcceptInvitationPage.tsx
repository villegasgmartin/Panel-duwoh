import { useParams } from 'react-router-dom';
import { acceptInvitation } from '../../api/auth';
import { NewPasswordForm } from './NewPasswordForm';

export default function AcceptInvitationPage() {
  const { token = '' } = useParams();
  return (
    <NewPasswordForm
      title="Activá tu cuenta"
      subtitle="Te invitaron al Panel Duwoh. Elegí tu contraseña para entrar."
      submitLabel="Activar cuenta"
      successTitle="Cuenta activada"
      successText="Tu cuenta ya está lista. Iniciá sesión con tu email y la contraseña que elegiste."
      onSave={(password) => acceptInvitation({ token, password })}
    />
  );
}
