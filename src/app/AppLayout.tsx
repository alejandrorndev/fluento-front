import { Link, NavLink, Outlet } from 'react-router';
import { ThemeToggle } from '@/features/theme/ThemeToggle';

const navItems = [
  { to: '/', label: 'Inicio', end: true },
  { to: '/study', label: 'Estudiar', end: false },
  { to: '/vocabulary', label: 'Mi vocabulario', end: false },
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
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
          <Link to="/" className="text-2xl font-extrabold tracking-tight text-primary">
            Fluento
          </Link>
          {/* En pantallas pequeñas la navegación baja a su propia fila, siempre visible. */}
          <nav
            aria-label="Principal"
            className="order-last flex w-full gap-2 sm:order-none sm:w-auto sm:flex-1"
          >
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={navLinkClasses}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:py-10">
        <Outlet />
      </main>
    </div>
  );
}
