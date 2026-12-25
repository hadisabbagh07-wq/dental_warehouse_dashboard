import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { toDecimal } from '@/core/money';
import { SignedMoneyStack } from './signed-money';

const pair = (usd: string, syp: string) => ({ usd: toDecimal(usd), syp: toDecimal(syp) });

describe('SignedMoneyStack', () => {
  it('shows a gain in green with "+" on both currencies', () => {
    const { container } = render(<SignedMoneyStack value={pair('2.10', '300')} />);
    const stack = container.firstElementChild;
    expect(stack).toHaveClass('text-success-text');
    expect(stack).toHaveTextContent('+$2.10');
    expect(stack).toHaveTextContent('+300 ل.س');
  });

  it('shows a loss in red with the server minus sign, never a "+"', () => {
    const { container } = render(<SignedMoneyStack value={pair('-9.00', '-1200')} />);
    const stack = container.firstElementChild;
    expect(stack).toHaveClass('text-danger-text');
    expect(stack).toHaveTextContent('-$9.00');
    expect(stack).toHaveTextContent('-1,200 ل.س');
    expect(stack?.textContent).not.toContain('+');
  });

  it('shows zero (and an amount that shows as $0.00) in grey without a sign', () => {
    const zero = render(<SignedMoneyStack value={pair('0', '0')} />).container.firstElementChild;
    expect(zero).toHaveClass('text-muted');
    expect(zero).toHaveTextContent('$0.00');
    const tiny = render(<SignedMoneyStack value={pair('0.001', '0')} usdOnly />).container.firstElementChild;
    expect(tiny).toHaveClass('text-muted');
    expect(tiny?.textContent).toBe('$0.00');
  });
});
