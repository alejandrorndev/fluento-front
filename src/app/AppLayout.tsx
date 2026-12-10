import { Link, Outlet } from 'react-router';
import { ThemeToggle } from '@/features/theme/ThemeToggle';

export function AppLayout() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b-2 border-border bg-surface">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="text-2xl font-extrabold tracking-tight text-primary">
            Fluento
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:py-10">
        <Outlet />
      </main>
    </div>
  );
}
