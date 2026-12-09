import AssignmentRoundedIcon from '@mui/icons-material/AssignmentRounded';
import { SectionPlaceholder } from '../SectionPlaceholder';

export default function TasksPage() {
  return (
    <SectionPlaceholder
      icon={<AssignmentRoundedIcon />}
      title="Tareas"
      description="Tareas agrupadas por proyecto, con checklist y vencimientos."
    />
  );
}
