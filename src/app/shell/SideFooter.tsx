import { NavLink } from 'react-router';
import { LogoutButton } from '@/features/auth/LogoutButton';
import { HeaderStats } from '@/features/gamification/HeaderStats';
import { ThemeToggle } from '@/features/theme/ThemeToggle';
import { PulseIcon } from './icons';
import { RailTooltip } from './RailTooltip';

/**
 * Pie del menú lateral (desde 640 px). En la barra de íconos solo lleva "Estado del sistema"
 * como ícono; en el menú completo (≥ 1024 px) suma racha, puntos/nivel, el cambio de tema y
 * "Cerrar sesión" (en la barra de íconos está en Ajustes).
 * En el celular no se ve: todo eso está en la barra superior y en "Más".
 */
export function SideFooter({ expanded }: { expanded: boolean }) {
  return (
    <div className="hidden border-t-2 border-border p-3 sm:flex sm:flex-col sm:items-center sm:gap-3 lg:items-stretch lg:p-4">
      {expanded && <HeaderStats />}
      <div className="flex items-center justify-between gap-2">
        <NavLink
          to="/status"
          className={({ isActive }) =>
            `group relative inline-flex size-12 items-center justify-center gap-2 rounded-2xl text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none lg:h-10 lg:w-auto lg:gap-1.5 lg:rounded-full lg:px-2.5 lg:text-xs lg:whitespace-nowrap ${
              isActive
                ? 'bg-primary/15 text-primary'
                : 'text-muted hover:bg-primary/10 hover:text-primary'
            }`
          }
        >
          <PulseIcon className="size-5 shrink-0" />
          <span className="sr-only lg:not-sr-only">Estado del sistema</span>
          <RailTooltip>Estado del sistema</RailTooltip>
        </NavLink>
        {expanded && <ThemeToggle />}
      </div>
      {expanded && <LogoutButton className="w-full" />}
    </div>
  );
}
