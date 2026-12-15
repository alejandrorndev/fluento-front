import { createContext, useContext } from 'react';

export type ToastInput = {
  /** Emoji grande a la izquierda (decorativo). */
  icon?: string;
  /** Primera línea, en negrita (p. ej. "¡Logro desbloqueado!"). */
  title: string;
  /** Segunda línea, más grande (p. ej. el nombre del logro). */
  message?: string;
  /** `achievement`: borde y franja doradas de celebración. */
  tone?: 'achievement' | 'info';
};

export type Toast = ToastInput & { id: number };

export type ToastApi = {
  /** Muestra un aviso emergente; se cierra solo a los ~5 s o con su botón. */
  showToast: (toast: ToastInput) => void;
};

export const ToastContext = createContext<ToastApi | null>(null);

/** Avisos emergentes globales. Requiere `ToastProvider` (va en `AppProviders`). */
export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast necesita un ToastProvider.');
  return api;
}
