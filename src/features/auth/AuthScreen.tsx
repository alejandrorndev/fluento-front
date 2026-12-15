import { useEffect, useRef, type ReactNode } from 'react';

type AuthScreenProps = {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  /** Enlaces bajo la tarjeta (p. ej. "Tengo un código"). */
  footer?: ReactNode;
  /** Lleva el foco al título al montarse (pantallas que aparecen solas, sin acción del usuario). */
  focusTitle?: boolean;
};

/**
 * Marco de las pantallas sin sesión (Bienvenida, código, login): pantalla completa, sin el
 * armazón de la app, con el logo y una tarjeta centrada.
 */
export function AuthScreen({ title, subtitle, children, footer, focusTitle }: AuthScreenProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusTitle) titleRef.current?.focus();
  }, [focusTitle]);

  return (
    <div className="flex min-h-svh flex-col bg-gradient-to-b from-primary/15 via-background to-background">
      <div aria-hidden="true" className="h-1 bg-brand-warm" />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-8 sm:py-12">
        <div className="flex flex-col items-center gap-2 text-center">
          <img
            src="/favicon.svg"
            alt=""
            width={80}
            height={80}
            className="size-16 drop-shadow-lg motion-safe:animate-pop sm:size-20"
          />
          <p className="text-3xl font-extrabold tracking-tight">
            <span className="text-brand-gradient">Fluento</span>
          </p>
        </div>
        <section
          aria-labelledby="auth-title"
          className="flex flex-col gap-5 rounded-3xl border-2 border-border bg-surface p-5 shadow-sm sm:p-7 motion-safe:animate-page-in"
        >
          <div className="flex flex-col gap-1">
            <h1
              ref={titleRef}
              id="auth-title"
              tabIndex={focusTitle ? -1 : undefined}
              className="text-2xl font-extrabold text-primary outline-none sm:text-3xl"
            >
              {title}
            </h1>
            {subtitle && <p className="font-semibold text-muted">{subtitle}</p>}
          </div>
          {children}
        </section>
        {footer && <div className="flex flex-col items-center gap-2 text-center">{footer}</div>}
      </main>
    </div>
  );
}
