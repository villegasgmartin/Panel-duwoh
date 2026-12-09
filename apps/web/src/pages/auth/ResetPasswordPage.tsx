import { useParams } from 'react-router-dom';
import { resetPassword } from '../../api/auth';
import { NewPasswordForm } from './NewPasswordForm';

export default function ResetPasswordPage() {
  const { token = '' } = useParams();
  return (
    <NewPasswordForm
      title="Elegí una contraseña nueva"
      subtitle="Al guardarla se cierran tus sesiones abiertas."
      submitLabel="Guardar contraseña"
      successTitle="Contraseña actualizada"
      successText="Listo. Ya podés iniciar sesión con tu contraseña nueva."
      onSave={(password) => resetPassword({ token, password })}
    />
  );
}
