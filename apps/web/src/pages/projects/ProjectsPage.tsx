import FolderRoundedIcon from '@mui/icons-material/FolderRounded';
import { SectionPlaceholder } from '../SectionPlaceholder';

export default function ProjectsPage() {
  return (
    <SectionPlaceholder
      icon={<FolderRoundedIcon />}
      title="Proyectos"
      description="Proyectos por cliente y por equipo."
    />
  );
}
