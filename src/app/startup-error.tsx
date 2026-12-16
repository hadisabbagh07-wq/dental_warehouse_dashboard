import { ar } from '@/core/i18n/ar';
import { Button } from '@/core/ui/button';
import { Card } from '@/core/ui/card';

/** Shown when boot fails (e.g. the fake API's service worker could not start). */
export function StartupError() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl items-center p-6">
      <Card className="w-full text-center" role="alert">
        <h1 className="text-xl font-bold">{ar.app.startupErrorTitle}</h1>
        <p className="mt-2 text-md text-muted">{ar.app.startupErrorBody}</p>
        <Button
          className="mt-4"
          onClick={() => {
            window.location.reload();
          }}
        >
          {ar.app.reload}
        </Button>
      </Card>
    </main>
  );
}
