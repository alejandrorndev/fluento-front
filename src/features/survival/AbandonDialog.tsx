import { AnswerErrorAlert } from '@/features/study/parts';
import type { ApiError } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';

type AbandonDialogProps = {
  open: boolean;
  score: number;
  abandoning: boolean;
  error: ApiError | null;
  onConfirm: () => void;
  onClose: () => void;
};

/** Confirmación de "Terminar partida": se guardan los aciertos y los puntos ganados hasta ahí. */
export function AbandonDialog({
  open,
  score,
  abandoning,
  error,
  onConfirm,
  onClose,
}: AbandonDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title="¿Terminar la partida?">
      <p className="text-lg">
        Te quedas con{' '}
        <strong className="font-extrabold">
          {score === 1 ? '1 acierto' : `${score} aciertos`}
        </strong>{' '}
        y los puntos que ganaste. La partida no se puede retomar.
      </p>
      {error && <AnswerErrorAlert error={error} onRetry={onConfirm} />}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>
          Seguir jugando
        </Button>
        <Button onClick={onConfirm} disabled={abandoning}>
          {abandoning ? 'Terminando…' : 'Terminar partida'}
        </Button>
      </div>
    </Dialog>
  );
}
