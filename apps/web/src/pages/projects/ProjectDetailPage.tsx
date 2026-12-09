import FolderRoundedIcon from '@mui/icons-material/FolderRounded';
import { SectionPlaceholder } from '../SectionPlaceholder';

export default function ProjectDetailPage() {
  return (
    <SectionPlaceholder
      icon={<FolderRoundedIcon />}
      title="Proyecto"
      description="Equipo, tareas y avance del proyecto."
    />
  );
}
