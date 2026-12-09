import TimelineRoundedIcon from '@mui/icons-material/TimelineRounded';
import { SectionPlaceholder } from '../SectionPlaceholder';

export default function ProgressPage() {
  return (
    <SectionPlaceholder
      icon={<TimelineRoundedIcon />}
      title="Avance"
      description="El estado de tus proyectos con Duwoh."
    />
  );
}
