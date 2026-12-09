import DashboardRoundedIcon from '@mui/icons-material/DashboardRounded';
import { SectionPlaceholder } from '../SectionPlaceholder';

export default function HomePage() {
  return (
    <SectionPlaceholder
      icon={<DashboardRoundedIcon />}
      title="Inicio"
      description="Tu resumen del día: tareas, vencimientos y proyectos."
    />
  );
}
