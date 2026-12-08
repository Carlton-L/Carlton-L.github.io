// Kept out of Toast.tsx: React fast refresh needs a file that exports only components.
import { createContext, useContext } from 'react';

export const TOAST_DEFAULT_MS = 7000;

export interface ToastApi {
  show: (message: string, opts?: { durationMs?: number }) => void;
  dismiss: () => void;
}

const NOOP: ToastApi = { show: () => {}, dismiss: () => {} };
export const ToastContext = createContext<ToastApi>(NOOP);

/** Returns the toast API. Outside a `ToastProvider` it does nothing. */
export function useToast(): ToastApi {
  return useContext(ToastContext);
}
