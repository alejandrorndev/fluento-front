import { useState } from 'react';
import { Outlet } from 'react-router';
import { useSession } from '@/features/auth/queries';
import { LevelWelcome } from '@/features/profile/LevelWelcome';
import { Dialog } from '@/shared/ui/Dialog';

/** Marca de `sessionStorage`: la bienvenida ya se mostró en esta sesión del navegador. */
export const LEVEL_GATE_SEEN_KEY = 'fluento:level-welcome-seen';

function seenThisSession(): boolean {
  try {
    return sessionStorage.getItem(LEVEL_GATE_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    sessionStorage.setItem(LEVEL_GATE_SEEN_KEY, '1');
  } catch {
    // Sin almacenamiento (modo privado estricto): se volverá a mostrar, no pasa nada.
  }
}

/**
 * Diseño de las secciones de aprendizaje: si el usuario aún no eligió su nivel, abre la bienvenida
 * en un diálogo **una vez por sesión del navegador** (en el Inicio la muestra siempre el panel).
 * Cerrarla sin elegir deja el nivel actual (A1 por defecto) y no bloquea la sección.
 */
export function LevelGate() {
  const { user } = useSession();
  const [seen, setSeen] = useState(seenThisSession);
  const needsLevel = user !== null && !user.levelChosen;

  const close = () => {
    markSeen();
    setSeen(true);
  };

  return (
    <>
      <Outlet />
      <Dialog open={needsLevel && !seen} onClose={close} title="¿Cuál es tu nivel de inglés?">
        <LevelWelcome variant="dialog" onDone={close} />
      </Dialog>
    </>
  );
}
