import { Link, NavLink, Outlet } from 'react-router';
import { HeaderStats } from '@/features/gamification/HeaderStats';
import { ThemeToggle } from '@/features/theme/ThemeToggle';

const navItems = [
  { to: '/', label: 'Inicio', end: true },
  { to: '/study', label: 'Estudiar', end: false },
  { to: '/vocabulary', label: 'Mi vocabulario', end: false },
  { to: '/survival', label: 'Supervivencia', end: false },
];

function navLinkClasses({ isActive }: { isActive: boolean }) {
  return `inline-flex min-h-10 items-center rounded-full px-4 text-sm font-bold whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
    isActive
      ? 'bg-primary text-on-primary shadow-[0_3px_0_0_rgb(0_0_0/0.2)]'
      : 'text-muted hover:bg-primary/10 hover:text-primary'
  }`;
}

export function AppLayout() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b-2 border-border bg-surface">
        <div aria-hidden="true" className="h-1 bg-brand-warm" />
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl text-2xl font-extrabold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {/* Decorativo: el texto del enlace ya dice "Fluento". */}
            <img src="/favicon.svg" alt="" width={36} height={36} className="size-9 shrink-0" />
            <span className="text-brand-gradient">Fluento</span>
          </Link>
          {/*
            Hasta `md` la navegación baja a su propia fila, siempre visible, y deja sitio a los puntos.
            Si no cabe (360 px) se desliza en horizontal; el relleno deja ver el foco y la sombra.
          */}
          <nav
            aria-label="Principal"
            className="order-last -mx-1 flex w-[calc(100%+0.5rem)] gap-2 overflow-x-auto p-1 md:order-none md:mx-0 md:w-auto md:flex-1"
          >
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={navLinkClasses}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <HeaderStats />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:py-10">
        <Outlet />
      </main>
      <footer className="mx-auto w-full max-w-3xl px-4 pb-6 text-center">
        <Link
          to="/status"
          className="text-xs font-semibold text-muted underline-offset-4 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Estado del sistema
        </Link>
      </footer>
    </div>
  );
}
