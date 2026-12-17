import { useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import type { CefrLevel, ChoosableLevel } from './api';
import { isChoosableLevel, isLowerLevel, lowerLevelPauseText } from './levels';
import { LevelPicker } from './LevelPicker';
import { useUpdateLevel } from './queries';

type ChangeLevelDialogProps = {
  open: boolean;
  onClose: () => void;
  /** Nivel actual del usuario. */
  current: CefrLevel;
  /** Tras guardar (el diálogo ya se cerró). */
  onSaved: (level: ChoosableLevel) => void;
};

/**
 * "Cambia tu nivel": el selector en un diálogo. Bajar de nivel pide confirmación antes de guardar,
 * porque las palabras empezadas 2 o más niveles por encima del nuevo quedan en pausa. Lo comparten el Inicio y Ajustes.
 */
export function ChangeLevelDialog({ open, onClose, current, onSaved }: ChangeLevelDialogProps) {
  const update = useUpdateLevel();
  const [pendingLower, setPendingLower] = useState<ChoosableLevel | null>(null);

  const close = () => {
    setPendingLower(null);
    update.reset();
    onClose();
  };

  const save = (level: ChoosableLevel) =>
    update.mutate(level, {
      onSuccess: () => {
        close();
        onSaved(level);
      },
    });

  return (
    <Dialog
      open={open}
      onClose={close}
      title={pendingLower ? `¿Bajar a ${pendingLower}?` : 'Cambia tu nivel de inglés'}
    >
      {pendingLower ? (
        <div className="flex flex-col gap-4">
          <p className="font-semibold">{lowerLevelPauseText(pendingLower)}</p>
          {update.error && (
            <p
              role="alert"
              className="rounded-2xl border-2 border-error/50 bg-error/10 p-3 font-semibold text-error"
            >
              {update.error.message}
            </p>
          )}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              onClick={() => {
                update.reset();
                setPendingLower(null);
              }}
            >
              Volver
            </Button>
            <Button disabled={update.isPending} onClick={() => save(pendingLower)}>
              {update.isPending ? 'Guardando…' : `Sí, bajar a ${pendingLower}`}
            </Button>
          </div>
        </div>
      ) : (
        <LevelPicker
          initial={isChoosableLevel(current) ? current : null}
          onSubmit={(chosen) =>
            isLowerLevel(chosen, current) ? setPendingLower(chosen) : save(chosen)
          }
          isPending={update.isPending}
          error={update.error}
          submitLabel={() => 'Guardar'}
        />
      )}
    </Dialog>
  );
}
