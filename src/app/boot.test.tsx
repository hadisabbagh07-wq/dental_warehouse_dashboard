import { act, screen } from '@testing-library/react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { boot } from './boot';

describe('boot', () => {
  let container: HTMLElement | undefined;
  afterEach(() => {
    container?.remove();
  });

  async function run(loadApp: () => Promise<React.ReactElement>) {
    container = document.body.appendChild(document.createElement('div'));
    const root = createRoot(container);
    await act(() => boot(root, loadApp));
  }

  it('shows the startup error when loading fails (e.g. invalid VITE_* env)', async () => {
    await run(() => Promise.reject(new Error('VITE_API_BASE_URL is required')));
    expect(screen.getByRole('alert')).toHaveTextContent('تعذّر تشغيل اللوحة');
  });

  it('renders the app when loading succeeds', async () => {
    await run(() => Promise.resolve(<p>app</p>));
    expect(screen.getByText('app')).toBeInTheDocument();
  });
});
