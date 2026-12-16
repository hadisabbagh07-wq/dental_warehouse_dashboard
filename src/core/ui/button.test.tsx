import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from './button';

describe('Button', () => {
  it('stays busy and disabled while loading, even if the caller passes aria-busy', () => {
    render(
      <Button loading aria-busy={false}>
        حفظ المنتج
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'حفظ المنتج' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeDisabled();
  });

  it('is not busy by default', () => {
    render(<Button>حفظ المنتج</Button>);
    expect(screen.getByRole('button')).not.toHaveAttribute('aria-busy');
  });
});
