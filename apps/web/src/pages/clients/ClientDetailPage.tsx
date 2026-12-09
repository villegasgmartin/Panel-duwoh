import BusinessRoundedIcon from '@mui/icons-material/BusinessRounded';
import { SectionPlaceholder } from '../SectionPlaceholder';

export default function ClientDetailPage() {
  return (
    <SectionPlaceholder
      icon={<BusinessRoundedIcon />}
      title="Cliente"
      description="Datos, dominios y proyectos del cliente."
    />
  );
}
