import type { ComponentType } from 'react';
import {
  BookIcon,
  CardsIcon,
  ChatIcon,
  GearIcon,
  GrammarIcon,
  HeadphonesIcon,
  HeartIcon,
  HomeIcon,
  MedalIcon,
  MicIcon,
  StoryBookIcon,
  type IconProps,
} from './icons';

export type NavItem = {
  /** Ruta de la sección. */
  to: string;
  /** Nombre completo: se ve en el menú lateral y es siempre el nombre accesible del enlace. */
  label: string;
  /** Nombre corto que se ve bajo el ícono en la barra de pestañas del celular. */
  shortLabel: string;
  icon: ComponentType<IconProps>;
  /** Solo activa con la ruta exacta (p. ej. "/" no debe quedar activa en "/study"). */
  end?: boolean;
};

/**
 * Única lista de secciones de la navegación, en orden. Para sumar una sección (Gramática,
 * Logros...) basta una entrada aquí: el menú lateral y la barra de íconos las muestran todas;
 * en el celular las que pasan de `MOBILE_TAB_COUNT` van a la hoja "Más".
 */
export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Inicio', shortLabel: 'Inicio', icon: HomeIcon, end: true },
  { to: '/study', label: 'Estudiar', shortLabel: 'Estudiar', icon: BookIcon },
  { to: '/vocabulary', label: 'Mi vocabulario', shortLabel: 'Palabras', icon: CardsIcon },
  { to: '/survival', label: 'Supervivencia', shortLabel: 'Jugar', icon: HeartIcon },
  // Desde la quinta, en el celular van a "Más" (las cuatro pestañas fijas son las de uso diario).
  { to: '/grammar', label: 'Gramática', shortLabel: 'Gramática', icon: GrammarIcon },
  { to: '/dialogues', label: 'Diálogos', shortLabel: 'Diálogos', icon: ChatIcon },
  { to: '/stories', label: 'Historias', shortLabel: 'Historias', icon: StoryBookIcon },
  { to: '/listening', label: 'Escuchar', shortLabel: 'Escuchar', icon: HeadphonesIcon },
  { to: '/pronunciation', label: 'Pronunciar', shortLabel: 'Pronunciar', icon: MicIcon },
  { to: '/achievements', label: 'Logros', shortLabel: 'Logros', icon: MedalIcon },
  // Siempre la última.
  { to: '/settings', label: 'Ajustes', shortLabel: 'Ajustes', icon: GearIcon },
];

/** Pestañas fijas en la barra inferior del celular; la quinta es siempre "Más". */
export const MOBILE_TAB_COUNT = 4;
