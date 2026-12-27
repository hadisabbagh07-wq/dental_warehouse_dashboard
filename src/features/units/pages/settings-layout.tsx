import { Outlet } from 'react-router';
import { LinkTabs } from '@/core/ui/link-tabs';
import { PageHeader } from '@/core/ui/page-header';
import { unitsCopy } from '../copy';

const copy = unitsCopy.page;

/** الإعدادات: one tab today ("الوحدات"); more settings go here as tabs. */
export function SettingsLayout() {
  return (
    <>
      <PageHeader title={copy.title} description={copy.description} />
      <LinkTabs label={copy.sections} tabs={[{ to: '/settings/units', label: copy.units }]} />
      <Outlet />
    </>
  );
}
