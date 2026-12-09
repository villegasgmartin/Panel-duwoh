import GroupRoundedIcon from '@mui/icons-material/GroupRounded';
import { SectionPlaceholder } from '../SectionPlaceholder';

export default function UsersPage() {
  return (
    <SectionPlaceholder
      icon={<GroupRoundedIcon />}
      title="Usuarios"
      description="Invitaciones, roles y accesos del equipo y de los clientes."
    />
  );
}
