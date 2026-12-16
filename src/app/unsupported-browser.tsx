import { ar } from '@/core/i18n/ar';
import { Card } from '@/core/ui/card';

export function UnsupportedBrowser() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl items-center p-6">
      <Card className="w-full text-center">
        <h1 className="text-xl font-bold">{ar.app.unsupportedBrowserTitle}</h1>
        <p className="mt-2 text-md text-muted">{ar.app.unsupportedBrowserBody}</p>
      </Card>
    </main>
  );
}
