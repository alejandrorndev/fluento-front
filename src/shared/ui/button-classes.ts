/** `danger`: acciones que borran algo. */
export type ButtonVariant = 'primary' | 'secondary' | 'danger';

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary shadow-[0_4px_0_0_rgb(0_0_0/0.2)] hover:brightness-110',
  secondary: 'border-2 border-border bg-surface text-foreground hover:border-primary',
  danger: 'bg-error text-on-primary shadow-[0_4px_0_0_rgb(0_0_0/0.2)] hover:brightness-110',
};

/** Clases de botón, compartidas por `Button` y `ButtonLink`. */
export function buttonClasses(variant: ButtonVariant, className = ''): string {
  return `inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-5 py-2 font-bold transition active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${variantClasses[variant]} ${className}`;
}
