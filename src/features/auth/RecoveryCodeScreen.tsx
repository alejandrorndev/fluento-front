import { Button } from '@/shared/ui/Button';
import { AuthScreen } from './AuthScreen';
import { RecoveryCode } from './RecoveryCode';

type RecoveryCodeScreenProps = {
  code: string;
  /** "Listo, guardé mi código". */
  onDone: () => void;
  /** Nombre del invitado, para el saludo (solo en `screen`). */
  name?: string;
  /**
   * `screen` (por defecto): paso a pantalla completa tras crear el invitado, con la marca y el título.
   * `dialog`: solo el contenido, para ponerlo dentro de un `Dialog` (que ya lleva el título).
   */
  variant?: 'screen' | 'dialog';
};

/** Tras crear el invitado (o generar uno nuevo): su código de recuperación, que solo se muestra esta vez. */
export function RecoveryCodeScreen({
  code,
  onDone,
  name,
  variant = 'screen',
}: RecoveryCodeScreenProps) {
  const body = (
    <>
      <RecoveryCode code={code} />
      <Button onClick={onDone} className="min-h-12 w-full text-lg">
        Listo, guardé mi código
      </Button>
    </>
  );
  if (variant === 'dialog') return <div className="flex flex-col gap-4">{body}</div>;
  return (
    <AuthScreen
      title="Tu código de recuperación"
      subtitle={name ? `¡Hola, ${name}! Este es tu código para volver a tu progreso.` : undefined}
    >
      {body}
    </AuthScreen>
  );
}
