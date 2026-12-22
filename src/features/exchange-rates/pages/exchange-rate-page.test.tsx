import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { appRoutes } from '@/app/routes';
import { ar } from '@/core/i18n/ar';
import { authDb, fakeUsers } from '@/fake/db/users';
import { fail } from '@/fake/handlers/envelope';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';
import { ratesCopy as copy } from '../copy';

function renderAsSuperAdmin() {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
  return renderAuth('/exchange-rates', appRoutes());
}

const rows = async () =>
  within(await screen.findByRole('table', { name: copy.table.caption }))
    .getAllByRole('row')
    .slice(1);

describe('ExchangeRatePage (Phase 8)', () => {
  it('shows the current rate, who set it and when, and every change newest first', async () => {
    renderAsSuperAdmin();
    const list = await rows();
    expect(list).toHaveLength(7);
    expect(list[0]?.textContent).toContain('13,000');
    expect(list[0]?.textContent).toContain(copy.table.current);
    expect(list[0]?.textContent).toContain('المدير العام');
    expect(list[1]?.textContent).toContain('12,900');
    expect(list[1]?.textContent).not.toContain(copy.table.current);
    expect(list[4]?.textContent).toContain('رامي');
    expect(await screen.findByText('13,000 ل.س')).toBeVisible();
    expect(screen.getByText(/^عدّله المدير العام · /)).toBeVisible();
    expect(screen.getByTestId('rate-page-chart')).toBeInTheDocument();
  });

  it('changes the rate after an old → new confirmation, then lists the new rate first', async () => {
    let body: unknown;
    server.use(
      http.post('*/exchange-rates', async ({ request }) => {
        body = await request.clone().json();
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin();
    await rows();
    await user.click(screen.getByRole('button', { name: copy.page.edit }));
    const dialog = await screen.findByRole('dialog', { name: ar.rate.dialogTitle });
    await user.type(within(dialog).getByLabelText(ar.rate.field), '13500');
    await user.click(within(dialog).getByRole('button', { name: ar.rate.review }));
    expect(within(dialog).getByRole('group', { name: ar.rate.change('13,000', '13,500') })).toBeVisible();
    expect(dialog).toHaveTextContent(ar.rate.confirmBody);
    expect(body).toBeUndefined();
    await user.click(within(dialog).getByRole('button', { name: ar.rate.save }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(body).toEqual({ usd_to_syp: '13500' });
    await waitFor(async () => {
      expect((await rows())[0]?.textContent).toContain('13,500');
    });
    expect((await rows())[0]?.textContent).toContain(copy.table.current);
    expect(await screen.findByText('13,500 ل.س')).toBeVisible();
  });

  it('warns (never blocks) when the new rate is more than 10% away: 1,350 instead of 13,500', async () => {
    let calls = 0;
    server.use(
      http.post('*/exchange-rates', () => {
        calls += 1;
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin();
    await rows();
    await user.click(screen.getByRole('button', { name: copy.page.edit }));
    const dialog = await screen.findByRole('dialog', { name: ar.rate.dialogTitle });
    // 13,250 is 1.92% away: no warning.
    await user.type(within(dialog).getByLabelText(ar.rate.field), '13250');
    await user.click(within(dialog).getByRole('button', { name: ar.rate.review }));
    expect(within(dialog).queryByRole('alert')).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: ar.rate.back }));
    const field = within(dialog).getByLabelText(ar.rate.field);
    await user.clear(field);
    await user.type(field, '1300');
    await user.click(within(dialog).getByRole('button', { name: ar.rate.review }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(ar.rate.typo(false, '90'));
    const save = within(dialog).getByRole('button', { name: ar.rate.save });
    expect(save).toBeEnabled();
    await user.click(save);
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(calls).toBe(1);
  });

  it('shows an error with retry when the history fails', async () => {
    server.use(http.get('*/exchange-rates', () => fail(500, 'server_error', 'تعذر جلب السجل.')));
    renderAsSuperAdmin();
    expect(await screen.findAllByText('تعذر جلب السجل.')).not.toHaveLength(0);
    expect(screen.getAllByRole('button', { name: ar.states.retry }).length).toBeGreaterThan(0);
  });
});
