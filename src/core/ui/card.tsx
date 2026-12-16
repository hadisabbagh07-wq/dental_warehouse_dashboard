import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from './cn';

export function Card({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={cn('rounded-card border border-border bg-surface p-6', className)} {...props} />;
}

interface CardHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  /** Heading level; cards on a page are usually h2. */
  as?: 'h2' | 'h3';
}

export function CardHeader({ title, description, action, as: Heading = 'h2' }: CardHeaderProps) {
  return (
    <header className="mb-4 flex items-start justify-between gap-4">
      <div>
        <Heading className="text-lg font-bold text-ink">{title}</Heading>
        {description !== undefined && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {action}
    </header>
  );
}

/** Inner tile inside a card (radius 16). */
export function Tile({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-tile border border-border bg-surface p-4', className)} {...props} />;
}
