import { matchPath, NavLink, useLocation } from 'react-router';
import { MoreIcon } from './icons';
import { MOBILE_TAB_COUNT, type NavItem } from './nav-items';
import { RailTooltip } from './RailTooltip';

type MainNavProps = {
  items: NavItem[];
  moreOpen: boolean;
  onOpenMore: () => void;
};

const focusRing =
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:focus-visible:outline-offset-2';

/**
 * Un único `<nav>` que cambia de forma con CSS según el ancho, para que los lectores de pantalla
 * encuentren siempre una sola navegación con un enlace por sección:
 * - celular (< 640 px): barra de pestañas fija abajo (ícono + nombre corto) y botón "Más";
 * - tablet (640–1023 px): barra lateral de íconos con el nombre como etiqueta flotante; si el alto
 *   no alcanza (p. ej. celular en horizontal), el riel se desplaza y se compacta;
 * - computador (≥ 1024 px): menú lateral con ícono y nombre completo.
 * El nombre accesible de cada enlace es siempre el nombre completo.
 */
export function MainNav({ items, moreOpen, onOpenMore }: MainNavProps) {
  const { pathname } = useLocation();
  const overflow = items.slice(MOBILE_TAB_COUNT);
  const overflowActive = overflow.some(
    (item) => matchPath({ path: item.to, end: item.end ?? false }, pathname) !== null,
  );

  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:static sm:flex-1 sm:border-t-0 sm:bg-transparent sm:pb-0 sm:min-h-0 sm:backdrop-blur-none sm:short-rail:overflow-y-auto lg:overflow-y-auto"
    >
      <ul className="grid auto-cols-fr grid-flow-col px-1 sm:flex sm:flex-col sm:items-center sm:gap-2 sm:px-0 sm:py-4 sm:short:gap-1 sm:short:py-2 lg:items-stretch lg:gap-1 lg:px-3">
        {items.map((item, index) => (
          <li
            key={item.to}
            className={`relative ${index >= MOBILE_TAB_COUNT ? 'max-sm:hidden' : ''}`}
          >
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `group flex h-16 flex-col items-center justify-center gap-0.5 rounded-2xl text-[0.6875rem] leading-tight font-bold transition-colors motion-reduce:transition-none sm:size-14 sm:gap-0 sm:max-lg:short:size-12 lg:h-12 lg:w-full lg:flex-row lg:justify-start lg:gap-3 lg:rounded-full lg:px-4 lg:text-base ${focusRing} ${
                  isActive
                    ? 'text-primary sm:bg-primary sm:text-on-primary sm:shadow-[0_3px_0_0_rgb(0_0_0/0.2)]'
                    : 'text-muted hover:text-primary sm:hover:bg-primary/10'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`inline-flex h-8 w-14 items-center justify-center rounded-full transition-colors motion-reduce:transition-none sm:size-auto sm:bg-transparent ${
                      isActive ? 'bg-primary/15' : 'group-hover:bg-primary/10'
                    }`}
                  >
                    <item.icon className="size-6 shrink-0" />
                  </span>
                  <span className="sr-only lg:not-sr-only lg:truncate">{item.label}</span>
                  <span aria-hidden="true" className="max-w-full truncate px-0.5 sm:hidden">
                    {item.shortLabel}
                  </span>
                  <RailTooltip>{item.label}</RailTooltip>
                </>
              )}
            </NavLink>
          </li>
        ))}
        <li className="sm:hidden">
          <button
            type="button"
            onClick={onOpenMore}
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            className={`group flex h-16 w-full flex-col items-center justify-center gap-0.5 rounded-2xl text-[0.6875rem] leading-tight font-bold transition-colors motion-reduce:transition-none ${focusRing} ${
              overflowActive || moreOpen ? 'text-primary' : 'text-muted hover:text-primary'
            }`}
          >
            <span
              className={`inline-flex h-8 w-14 items-center justify-center rounded-full transition-colors motion-reduce:transition-none ${
                overflowActive || moreOpen ? 'bg-primary/15' : 'group-hover:bg-primary/10'
              }`}
            >
              <MoreIcon className="size-6" />
            </span>
            Más
          </button>
        </li>
      </ul>
    </nav>
  );
}
