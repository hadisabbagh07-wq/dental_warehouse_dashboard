import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Teach tailwind-merge our custom font-size scale so `text-sm` and `text-muted` don't collide.
const twMerge = extendTailwindMerge({
  extend: { classGroups: { 'font-size': [{ text: ['sm', 'md', 'lg', 'xl', '2xl', '3xl'] }] } },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
