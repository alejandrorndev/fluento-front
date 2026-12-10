import { Link } from 'react-router';
import { HeaderStats } from '@/features/gamification/HeaderStats';
import { ThemeToggle } from '@/features/theme/ThemeToggle';

type TopBarProps = {
  /** Racha y puntos: en la barra superior por debajo de 1024 px; arriba de eso van al menú lateral. */
  showStats: boolean;
  /** Cambio de tema: solo en tablet; en celular está en "Más" y en computador en el menú lateral. */
  showTheme: boolean;
};

/**
 * Cabecera con la marca. Por debajo de 1024 px es una barra superior de una fila (marca a la
 * izquierda, racha y puntos a la derecha); desde 1024 px se fija como la parte de arriba del
 * menú lateral y solo muestra la marca.
 */
export function TopBar({ showStats, showTheme }: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 border-b-2 border-border bg-surface lg:fixed lg:left-0 lg:w-62 lg:border-r-2 lg:border-b-0">
      <div aria-hidden="true" className="h-1 bg-brand-warm" />
      <div className="flex h-14 items-center justify-between gap-3 px-4 sm:h-16 sm:px-5 lg:px-6">
        <Link
          to="/"
          className="inline-flex min-w-0 items-center gap-2 rounded-xl text-xl font-extrabold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-2xl"
        >
          {/* Decorativo: el texto del enlace ya dice "Fluento". */}
          <img
            src="/favicon.svg"
            alt=""
            width={36}
            height={36}
            className="size-8 shrink-0 sm:size-9"
          />
          <span className="text-brand-gradient">Fluento</span>
        </Link>
        {(showStats || showTheme) && (
          <div className="flex shrink-0 items-center gap-2">
            {showStats && <HeaderStats />}
            {showTheme && <ThemeToggle />}
          </div>
        )}
      </div>
    </header>
  );
}
