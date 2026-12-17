import type { ReactNode, SVGProps } from 'react';

export type IconProps = Omit<SVGProps<SVGSVGElement>, 'children'>;

/**
 * Base de los íconos de la navegación: 24 px, trazo de 2 px en `currentColor`, puntas redondeadas.
 * Son decorativos: el nombre accesible lo da siempre el texto del enlace.
 */
function Icon({ children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={24}
      height={24}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export function HomeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9v10.5a1.5 1.5 0 0 0 1.5 1.5H10v-6h4v6h3.5a1.5 1.5 0 0 0 1.5-1.5V9" />
    </Icon>
  );
}

export function BookIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 6.5C10.5 5 8 4.5 4 4.5v14c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2v-14c-4 0-6.5.5-8 2Z" />
      <path d="M12 6.5v14" />
    </Icon>
  );
}

export function CardsIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="7" y="3" width="14" height="14" rx="2.5" />
      <path d="M17 21H5.5A2.5 2.5 0 0 1 3 18.5V7" />
      <path d="M11 8h6M11 12h4" />
    </Icon>
  );
}

export function HeartIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 20.5s-8-4.6-8-10.6A4.4 4.4 0 0 1 8.4 5.5c1.5 0 2.8.7 3.6 1.9.8-1.2 2.1-1.9 3.6-1.9A4.4 4.4 0 0 1 20 9.9c0 6-8 10.6-8 10.6Z" />
    </Icon>
  );
}

/** "Aa": una A mayúscula y una a minúscula. */
export function GrammarIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M2.5 19 7.5 5l5 14" />
      <path d="M4.3 14h6.4" />
      <circle cx="17.75" cy="15.75" r="3.25" />
      <path d="M21 12.5V19" />
    </Icon>
  );
}

/** Medalla: dos cintas que bajan a un disco con una estrella. */
export function MedalIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M7.5 2.5 10.8 9.1" />
      <path d="M16.5 2.5 13.2 9.1" />
      <path d="M7.5 2.5h9" />
      <circle cx="12" cy="15" r="6" />
      <path
        fill="currentColor"
        strokeWidth={1}
        d="M12 12l.76 1.95 2.09.12-1.61 1.33.52 2.03L12 16.3l-1.76 1.13.52-2.03-1.61-1.33 2.09-.12Z"
      />
    </Icon>
  );
}

/** Dos burbujas de chat: la de delante con tres puntos, la de atrás asomando. */
export function ChatIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M16.5 8.5V6A2.5 2.5 0 0 0 14 3.5H5A2.5 2.5 0 0 0 2.5 6v5A2.5 2.5 0 0 0 5 13.5h.5V16l2.8-2.5" />
      <path d="M10 8.5h9a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-2.5 2.5h-.5V21l-3.2-2.5H10A2.5 2.5 0 0 1 7.5 16v-5A2.5 2.5 0 0 1 10 8.5Z" />
      <circle cx="11.75" cy="13.5" r="0.4" fill="currentColor" />
      <circle cx="14.5" cy="13.5" r="0.4" fill="currentColor" />
      <circle cx="17.25" cy="13.5" r="0.4" fill="currentColor" />
    </Icon>
  );
}

/**
 * Libro de cuentos abierto: dos páginas curvas con renglones a la izquierda y un marcapáginas a la
 * derecha (distinto del libro plano de "Estudiar").
 */
export function StoryBookIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 7C9.5 4.8 6.5 4.3 2.5 5v13.5c4-.7 7 0 9.5 2 2.5-2 5.5-2.7 9.5-2V5c-4-.7-7-.2-9.5 2Z" />
      <path d="M12 7v13.5" />
      <path d="M5.5 9.5c1.3-.1 2.5.2 3.5.7M5.5 13c1.3-.1 2.5.2 3.5.7" />
      <path d="M15.5 5.3V11l1.5-1.2 1.5 1.2V4.9" />
    </Icon>
  );
}

/** Auriculares: diadema y dos almohadillas. */
export function HeadphonesIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3.5 17v-4.5a8.5 8.5 0 0 1 17 0V17" />
      <rect x="3" y="13.5" width="4.5" height="7" rx="1.75" />
      <rect x="16.5" y="13.5" width="4.5" height="7" rx="1.75" />
    </Icon>
  );
}

export function MicIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0" />
      <path d="M12 17.5V21M8.5 21h7" />
    </Icon>
  );
}

export function MoreIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="5" cy="12" r="1.25" fill="currentColor" />
      <circle cx="12" cy="12" r="1.25" fill="currentColor" />
      <circle cx="19" cy="12" r="1.25" fill="currentColor" />
    </Icon>
  );
}

export function PulseIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 12h4l2.5-6 5 12 2.5-6h4" />
    </Icon>
  );
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m9 6 6 6-6 6" />
    </Icon>
  );
}

/** Engranaje: ajustes. */
export function GearIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </Icon>
  );
}

/** Marca de "hecho" (los días estudiados de la semana y las metas cumplidas). */
export function CheckIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m5 12 5 5 9-10" />
    </Icon>
  );
}
