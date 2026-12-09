import ConstructionRoundedIcon from '@mui/icons-material/ConstructionRounded';
import type { ReactNode } from 'react';
import { EmptyState, PageHeader, PageShell } from '../shared/ui';

/** Sección todavía sin contenido (llega en el PR 7). */
export function SectionPlaceholder({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <PageShell>
      <PageHeader icon={icon} title={title} description={description} />
      <EmptyState
        icon={<ConstructionRoundedIcon />}
        title="Próximamente"
        text="Esta sección se está armando. Muy pronto vas a poder usarla desde acá."
      />
    </PageShell>
  );
}
