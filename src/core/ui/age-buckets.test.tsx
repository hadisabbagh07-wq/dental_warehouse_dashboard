import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { toDecimal } from '@/core/money';
import { AgeBuckets } from './age-buckets';

const bucket = (key: string, label: string, usd: string, share?: string) => ({
  bucket: key,
  label,
  debtUsd: toDecimal(usd),
  detail: `${label} تفاصيل`,
  share: share === undefined ? undefined : toDecimal(share),
});

describe('AgeBuckets', () => {
  it('shows one tile per server bucket with its label, USD debt and detail, and no bar without shares', () => {
    const { container } = render(
      <AgeBuckets
        buckets={[bucket('0_30', 'لحد 30 يوم', '187.05'), bucket('over_90', 'أكتر من 90 يوم', '0')]}
      />,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('لحد 30 يوم').closest('li')).toHaveTextContent('$187.05');
    expect(screen.getByText('لحد 30 يوم تفاصيل')).toBeInTheDocument();
    expect(container.querySelector('svg')).toBeNull();
  });

  it('draws the bar only when every bucket has a share', () => {
    const { container, rerender } = render(
      <AgeBuckets buckets={[bucket('0_30', 'أ', '1', '75'), bucket('31_60', 'ب', '1')]} />,
    );
    expect(container.querySelector('svg')).toBeNull();
    rerender(<AgeBuckets buckets={[bucket('0_30', 'أ', '1', '75'), bucket('31_60', 'ب', '1', '25')]} />);
    expect(container.querySelectorAll('svg rect')).toHaveLength(2);
  });

  it('gives an unknown bucket key a neutral dot', () => {
    render(<AgeBuckets buckets={[bucket('future_key', 'جديد', '5')]} />);
    expect(screen.getByText('جديد').querySelector('span')).toHaveClass('bg-muted');
  });
});
