import { TextField } from '@/core/ui/field';
import { invoicesCopy } from '../copy';

const copy = invoicesCopy.actions;

interface ReasonFieldProps {
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  label?: string;
  required?: boolean;
}

/** Every cancel and final-invoice edit needs a reason (sent as `reason`, BF-33). */
export function ReasonField({
  value,
  onChange,
  error,
  label = copy.reason,
  required = true,
}: ReasonFieldProps) {
  return (
    <TextField
      label={label}
      hint={required ? copy.reasonHint : undefined}
      required={required}
      value={value}
      error={error}
      maxLength={255}
      onChange={(event) => {
        onChange(event.target.value);
      }}
    />
  );
}
