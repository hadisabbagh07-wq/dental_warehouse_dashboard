import { useState } from 'react';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';

/**
 * Error state of an invoice action dialog: the server's message, field errors by key (422), and
 * whether the server refused (4xx), after which the confirm button stays off. Never retried.
 */
export function useActionError() {
  const [message, setMessage] = useState<string | null>(null);
  const [fields, setFields] = useState<Readonly<Record<string, readonly string[]>>>({});
  const [refused, setRefused] = useState(false);
  return {
    message,
    refused,
    field: (key: string) => fields[key]?.[0],
    /** Field errors the dialog has no input for become part of the alert. */
    take(failure: unknown, knownFields: readonly string[] = []) {
      if (!isApiError(failure)) {
        setMessage(ar.api.invalidResponse);
        return;
      }
      const unknown = Object.keys(failure.fieldErrors).filter((key) => !knownFields.includes(key));
      setFields(failure.fieldErrors);
      setMessage(
        knownFields.length > 0 && unknown.length === 0 && Object.keys(failure.fieldErrors).length > 0
          ? null
          : failure.message,
      );
      // A field error can be fixed and sent again; any other 4xx refusal can't.
      setRefused(
        failure.kind === 'http' &&
          failure.status !== null &&
          failure.status >= 400 &&
          failure.status < 500 &&
          Object.keys(failure.fieldErrors).every((key) => !knownFields.includes(key)),
      );
    },
    reset() {
      setMessage(null);
      setFields({});
      setRefused(false);
    },
  };
}
