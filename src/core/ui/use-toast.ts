import { createContext, useContext } from 'react';

export interface ToastApi {
  /** Shows a short success message (usually the server's Arabic `message`). */
  success: (message: string) => void;
}

export const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside <ToastProvider>');
  return api;
}
