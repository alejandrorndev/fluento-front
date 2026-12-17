import { useState, type MouseEvent } from 'react';
import { Outlet } from 'react-router';
import { MainNav } from './MainNav';
import { MoreSheet } from './MoreSheet';
import { MOBILE_TAB_COUNT, NAV_ITEMS, type NavItem } from './nav-items';
import { SideFooter } from './SideFooter';
import { TopBar } from './TopBar';
import { LG_QUERY, SM_QUERY, useMediaQuery } from './use-media-query';

const MAIN_ID = 'contenido';

/**
 * Armazón de la app. El diseño cambia solo con CSS según el ancho:
 *
 * | Ancho        | Navegación                                                              |
 * | ------------ | ----------------------------------------------------------------------- |
 * | < 640 px     | barra superior (marca, racha, puntos) y pestañas fijas abajo + "Más"     |
 * | 640–1023 px  | barra superior (marca, racha, puntos, tema) y barra lateral de íconos   |
 * | ≥ 1024 px    | menú lateral de 248 px: marca, secciones, racha/puntos, estado y tema    |
 *
 * El contenido va en `<main id="contenido">`, centrado con un máximo de 1120 px; cada página
 * decide su propia cuadrícula. En el celular se reserva abajo el alto de la barra de pestañas.
 * Racha y tema tienen estado propio, así que se montan una sola vez, en el sitio que toca.
 */
export function AppShell({ navItems = NAV_ITEMS }: { navItems?: NavItem[] }) {
  const isSm = useMediaQuery(SM_QUERY);
  const isLg = useMediaQuery(LG_QUERY);
  const [moreOpen, setMoreOpen] = useState(false);

  // Si la pantalla crece mientras "Más" está abierta (p. ej. al girar el celular), se cierra:
  // desde 640 px todo lo que contiene ya está a la vista.
  const [wasSm, setWasSm] = useState(isSm);
  if (isSm !== wasSm) {
    setWasSm(isSm);
    if (isSm) setMoreOpen(false);
  }

  return (
    <div className="min-h-svh">
      <a
        href={`#${MAIN_ID}`}
        onClick={skipToContent}
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-60 focus:rounded-full focus:bg-primary focus:px-5 focus:py-2.5 focus:font-bold focus:text-on-primary focus:shadow-lg focus:outline-2 focus:outline-offset-2 focus:outline-primary"
      >
        Saltar al contenido
      </a>
      <TopBar showStats={!isLg} showTheme={isSm && !isLg} />
      {/*
        Columna lateral desde 640 px (bajo la barra superior; en ≥ 1024 px, bajo la marca).
        En el celular es `contents`: no dibuja caja y la navegación se fija abajo por su cuenta.
      */}
      <div className="contents sm:fixed sm:top-[70px] sm:bottom-0 sm:left-0 sm:z-30 sm:flex sm:w-20 sm:flex-col sm:border-r-2 sm:border-border sm:bg-surface lg:top-[68px] lg:w-62">
        <MainNav items={navItems} moreOpen={moreOpen} onOpenMore={() => setMoreOpen(true)} />
        <SideFooter expanded={isLg} />
      </div>
      <div className="pb-[calc(4.25rem+env(safe-area-inset-bottom))] sm:pb-0 sm:pl-20 lg:pl-62">
        <main
          id={MAIN_ID}
          tabIndex={-1}
          className="mx-auto w-full max-w-[1120px] px-4 py-6 outline-none sm:px-6 sm:py-8 lg:px-8 lg:py-10 short:py-3"
        >
          <Outlet />
        </main>
      </div>
      <MoreSheet
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        overflow={navItems.slice(MOBILE_TAB_COUNT)}
      />
    </div>
  );
}

/** Lleva el foco al contenido sin tocar la URL (el router no se entera del `#`). */
function skipToContent(event: MouseEvent<HTMLAnchorElement>) {
  const main = document.getElementById(MAIN_ID);
  if (!main) return;
  event.preventDefault();
  main.focus();
}
