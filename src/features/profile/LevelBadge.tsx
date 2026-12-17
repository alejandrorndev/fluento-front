import { useState } from 'react';
import type { MeDto } from './api';
import { ChangeLevelDialog } from './ChangeLevelDialog';

type LevelBadgeProps = {
  level: MeDto['cefrLevel'];
};

/** "Tu nivel de inglés B1" con el botón "Cambiar", que abre el selector en un diálogo. */
export function LevelBadge({ level }: LevelBadgeProps) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <p className="inline-flex flex-wrap items-center gap-2 font-bold text-muted">
        Tu nivel de inglés
        <span className="rounded-xl bg-primary px-2.5 py-0.5 font-extrabold text-on-primary shadow-[0_2px_0_0_rgb(0_0_0/0.2)]">
          {level}
        </span>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label="Cambiar nivel"
          onClick={() => {
            setSaved(null);
            setOpen(true);
          }}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border-2 border-border bg-surface px-4 text-sm font-bold text-primary transition hover:border-primary active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Cambiar
        </button>
      </p>
      <p role="status" className="text-sm font-bold text-success-strong">
        {saved && (
          <>
            <span aria-hidden="true">🎉 </span>¡Listo! Ahora estudias en {saved}.
          </>
        )}
      </p>
      <ChangeLevelDialog
        open={open}
        onClose={() => setOpen(false)}
        current={level}
        onSaved={setSaved}
      />
    </div>
  );
}
