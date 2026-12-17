import { Hammer } from 'lucide-react';
import { ar } from '@/core/i18n/ar';
import { Card } from '@/core/ui/card';
import { EmptyState } from '@/core/ui/states';

/** Placeholder until the layout shell (Phase 0c) and pages land. */
export function ComingSoonPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl items-center p-6">
      <Card className="w-full">
        <h1 className="sr-only">{ar.app.title}</h1>
        <EmptyState icon={Hammer} title={ar.app.comingSoon} description={ar.app.comingSoonHint} />
      </Card>
    </main>
  );
}
