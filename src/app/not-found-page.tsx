import { SearchX } from 'lucide-react';
import { useNavigate } from 'react-router';
import { ar } from '@/core/i18n/ar';
import { Button } from '@/core/ui/button';
import { Card } from '@/core/ui/card';
import { PageHeader } from '@/core/ui/page-header';
import { EmptyState } from '@/core/ui/states';

export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <>
      <PageHeader title={ar.shell.notFoundTitle} />
      <Card>
        <EmptyState
          icon={SearchX}
          title={ar.shell.notFoundTitle}
          description={ar.shell.notFoundHint}
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                void navigate('/');
              }}
            >
              {ar.shell.backToOverview}
            </Button>
          }
        />
      </Card>
    </>
  );
}
