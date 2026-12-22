import { Pill } from '@/core/ui/pill';

const TONE: Record<string, 'primary' | 'success' | 'violet' | 'warning' | 'neutral'> = {
  doctor: 'primary',
  student: 'violet',
  pharmacist: 'success',
  lab: 'warning',
  public: 'neutral',
};

/** The server's `type_label` ([10]), coloured by type; nothing when the server has no type yet. */
export function CustomerTypePill({ type, label }: { type?: string | undefined; label?: string | undefined }) {
  if (type === undefined || label === undefined) return null;
  return <Pill tone={TONE[type] ?? 'neutral'}>{label}</Pill>;
}
