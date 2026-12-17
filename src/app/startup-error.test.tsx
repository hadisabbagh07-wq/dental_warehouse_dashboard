import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StartupError } from './startup-error';

describe('StartupError', () => {
  it('tells the user what happened and offers a reload', () => {
    render(<StartupError />);
    expect(screen.getByRole('alert')).toHaveTextContent('تعذّر تشغيل اللوحة');
    expect(screen.getByRole('button', { name: 'إعادة تحميل الصفحة' })).toBeEnabled();
  });
});
