import { Eye, EyeOff } from 'lucide-react';
import { type ComponentProps, useState } from 'react';
import { Button } from './button';
import { TextField } from './field';

interface PasswordFieldProps extends Omit<ComponentProps<typeof TextField>, 'type' | 'trailing'> {
  /** aria-label of the toggle while the password is hidden / shown. */
  showLabel: string;
  hideLabel: string;
}

/** A password input with a show / hide toggle (an icon button with its own aria-label). */
export function PasswordField({ showLabel, hideLabel, ...props }: PasswordFieldProps) {
  const [shown, setShown] = useState(false);
  return (
    <TextField
      {...props}
      type={shown ? 'text' : 'password'}
      trailing={
        <Button
          variant="ghost"
          size="iconSm"
          aria-label={shown ? hideLabel : showLabel}
          aria-pressed={shown}
          onClick={() => {
            setShown((value) => !value);
          }}
        >
          {shown ? (
            <EyeOff className="size-4" aria-hidden="true" />
          ) : (
            <Eye className="size-4" aria-hidden="true" />
          )}
        </Button>
      }
    />
  );
}
