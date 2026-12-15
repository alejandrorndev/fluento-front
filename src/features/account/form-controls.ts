/** Clases de los campos de texto de los formularios de cuenta. */
export const controlClasses =
  'min-h-12 w-full rounded-2xl border-2 border-border bg-background px-4 py-2 text-base font-semibold text-foreground placeholder:text-muted placeholder:font-normal focus:border-primary focus:outline-none aria-invalid:border-error motion-safe:transition';

/** Atributos de accesibilidad de un control con posible error y descripción. */
export function a11yProps(id: string, error?: string, describedBy?: string) {
  const ids = [describedBy, error ? `${id}-error` : null].filter(Boolean);
  return {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': ids.length > 0 ? ids.join(' ') : undefined,
  } as const;
}
