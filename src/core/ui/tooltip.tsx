import { type ReactNode, useId } from 'react';

interface TooltipProps {
  text: string;
  /** Renders the trigger; spread `describedBy` onto it as `aria-describedby`. */
  children: (describedBy: string) => ReactNode;
}

/**
 * Small tooltip shown on hover and on keyboard focus, and announced through `aria-describedby`.
 * Use it on a control that stays focusable (`aria-disabled`, not `disabled`), so the reason
 * why it is unavailable can be read.
 */
export function Tooltip({ text, children }: TooltipProps) {
  const id = useId();
  return (
    <span className="group relative inline-flex">
      {children(id)}
      <span
        id={id}
        role="tooltip"
        className="pointer-events-none invisible absolute end-0 bottom-full z-10 mb-2 rounded-control bg-ink px-3 py-2 text-sm whitespace-nowrap text-on-primary shadow-popover group-focus-within:visible group-hover:visible"
      >
        {text}
      </span>
    </span>
  );
}
