import { Hammer } from 'lucide-react';
import { formatDate } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import { Card } from '@/core/ui/card';
import { PageHeader } from '@/core/ui/page-header';
import { EmptyState } from '@/core/ui/states';

/** Route stub until the page's phase lands (docs/plan.md). */
export function StubPage({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} description={formatDate(new Date(), { weekday: true })} />
      <Card>
        <EmptyState icon={Hammer} title={ar.app.comingSoon} description={ar.app.comingSoonHint} />
      </Card>
    </>
  );
}
