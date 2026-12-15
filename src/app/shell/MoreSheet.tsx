import { useId, type ComponentType } from 'react';
import { NavLink } from 'react-router';
import { LogoutButton } from '@/features/auth/LogoutButton';
import { ThemeToggle } from '@/features/theme/ThemeToggle';
import { Dialog } from '@/shared/ui/Dialog';
import { ChevronRightIcon, PulseIcon, type IconProps } from './icons';
import type { NavItem } from './nav-items';

type MoreSheetProps = {
  open: boolean;
  onClose: () => void;
  /** Secciones que no caben en la barra de pestañas del celular. */
  overflow: NavItem[];
};

/**
 * Hoja "Más" del celular: un diálogo accesible (foco atrapado, Escape, el foco vuelve al botón)
 * con las secciones que no caben abajo, el cambio de tema, "Estado del sistema" y "Cerrar sesión".
 */
export function MoreSheet({ open, onClose, overflow }: MoreSheetProps) {
  const sectionsId = useId();

  return (
    <Dialog open={open} onClose={onClose} title="Más" variant="sheet">
      {overflow.length > 0 && (
        <section aria-labelledby={sectionsId} className="flex flex-col gap-2">
          <h3 id={sectionsId} className="text-sm font-extrabold tracking-wide text-muted uppercase">
            Secciones
          </h3>
          <ul className="flex flex-col gap-2">
            {overflow.map((item) => (
              <li key={item.to}>
                <SheetLink to={item.to} end={item.end} icon={item.icon} onClick={onClose}>
                  {item.label}
                </SheetLink>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-border bg-background px-4 py-2">
        <p className="font-bold">Tema de la app</p>
        <ThemeToggle />
      </div>
      <SheetLink to="/status" icon={PulseIcon} onClick={onClose}>
        Estado del sistema
      </SheetLink>
      <LogoutButton className="w-full" onNavigate={onClose} />
    </Dialog>
  );
}

type SheetLinkProps = {
  to: string;
  end?: boolean;
  icon: ComponentType<IconProps>;
  onClick: () => void;
  children: string;
};

function SheetLink({ to, end, icon: Icon, onClick, children }: SheetLinkProps) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onClick}
      className={({ isActive }) =>
        `flex min-h-14 items-center gap-3 rounded-2xl border-2 px-4 font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none ${
          isActive
            ? 'border-primary bg-primary/10 text-primary'
            : 'border-border hover:border-primary hover:text-primary'
        }`
      }
    >
      <Icon className="size-6 shrink-0" />
      <span className="flex-1">{children}</span>
      <ChevronRightIcon className="size-5 shrink-0 text-muted" />
    </NavLink>
  );
}
