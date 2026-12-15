import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MyWordsErrorCode, type CefrLevel } from '@/features/vocabulary/api';
import { useCreateMyWord } from '@/features/vocabulary/queries';
import { SpeakButton } from '@/shared/speech/SpeakButton';
import { Button } from '@/shared/ui/Button';
import type { GlossaryTerm } from './glossary-text';
import { glossaryPartOfSpeechLabels } from './labels';

type GlossaryWordProps = GlossaryTerm & {
  /** Frase de ejemplo para la palabra propia (sin marcadores), si cabe. */
  exampleEn: string | null;
  cefrLevel: CefrLevel;
};

/** Resultado de "Agregar a mis palabras" que reemplaza al botón. */
type AddStatus = 'added' | 'exists' | 'limit' | null;

/**
 * Palabra marcada del relato: un botón subrayado que abre una ventanita (no modal) con la
 * traducción, el tipo de palabra y "Agregar a mis palabras". Se cierra con Escape, con "Cerrar",
 * al tocar fuera o al salir de ella con el teclado; con Escape y "Cerrar" el foco vuelve a la palabra.
 */
export function GlossaryWord({
  term,
  meaningEs,
  partOfSpeech,
  exampleEn,
  cefrLevel,
}: GlossaryWordProps) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<AddStatus>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        lang="en"
        aria-label={`${term}: ver traducción`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        onClick={() => setOpen((value) => !value)}
        className={`inline rounded-md px-0.5 font-semibold underline decoration-primary/60 decoration-dotted decoration-2 underline-offset-4 transition-colors hover:bg-primary/10 hover:decoration-solid focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary motion-reduce:transition-none ${
          open ? 'bg-primary/15 text-primary decoration-solid' : 'text-foreground'
        }`}
      >
        {term}
      </button>
      {open && (
        <GlossaryPopover
          id={popoverId}
          triggerRef={triggerRef}
          term={term}
          meaningEs={meaningEs}
          partOfSpeech={partOfSpeech}
          exampleEn={exampleEn}
          cefrLevel={cefrLevel}
          status={status}
          onStatus={setStatus}
          onClose={close}
        />
      )}
    </>
  );
}

type GlossaryPopoverProps = GlossaryTerm & {
  id: string;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  exampleEn: string | null;
  cefrLevel: CefrLevel;
  status: AddStatus;
  onStatus: (status: AddStatus) => void;
  onClose: (returnFocus: boolean) => void;
};

const GAP = 8;
const MARGIN = 12;

function GlossaryPopover({
  id,
  triggerRef,
  term,
  meaningEs,
  partOfSpeech,
  exampleEn,
  cefrLevel,
  status,
  onStatus,
  onClose,
}: GlossaryPopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [position, setPosition] = useState<{ top: number; left: number; width: number } | null>(
    null,
  );
  const create = useCreateMyWord();

  // Fija la ventanita bajo la palabra (o encima si no cabe), sin salirse de la pantalla.
  const place = useCallback(() => {
    const trigger = triggerRef.current;
    const popover = ref.current;
    if (!trigger || !popover) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(320, window.innerWidth - MARGIN * 2);
    const height = popover.offsetHeight;
    const center = rect.left + rect.width / 2;
    const left = Math.min(Math.max(center - width / 2, MARGIN), window.innerWidth - width - MARGIN);
    const below = rect.bottom + GAP;
    const fitsBelow = below + height <= window.innerHeight - MARGIN;
    const top = fitsBelow || rect.top - GAP - height < MARGIN ? below : rect.top - GAP - height;
    setPosition({ top, left, width });
  }, [triggerRef]);

  useLayoutEffect(() => {
    place();
  }, [place, status, create.isPending]);

  // Al abrir, y cuando "Agregar" desaparece, el foco queda en la ventanita.
  useEffect(() => {
    if (status !== null) ref.current?.focus();
  }, [status]);

  useEffect(() => {
    ref.current?.focus();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [place]);

  // Tocar fuera la cierra (sin mover el foco); tocar la palabra lo resuelve su propio botón.
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (ref.current?.contains(target) || triggerRef.current?.contains(target)) return;
      onClose(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [onClose, triggerRef]);

  const add = () => {
    onStatus(null);
    create.mutate(
      {
        term,
        meaningEs,
        partOfSpeech,
        cefrLevel,
        ...(exampleEn ? { exampleEn } : {}),
      },
      {
        onSuccess: () => onStatus('added'),
        onError: (error) => {
          if (error.code === MyWordsErrorCode.AlreadyExists) onStatus('exists');
          else if (error.code === MyWordsErrorCode.LimitReached) onStatus('limit');
        },
      },
    );
  };

  // Otros errores (red, servidor): se puede reintentar.
  const failed = status === null && create.isError;

  return createPortal(
    <div
      ref={ref}
      id={id}
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onClose(true);
        }
      }}
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null;
        if (next && !ref.current?.contains(next) && !triggerRef.current?.contains(next)) {
          onClose(false);
        }
      }}
      style={
        position
          ? { top: position.top, left: position.left, width: position.width }
          : { top: 0, left: 0, visibility: 'hidden' }
      }
      className="fixed z-50 flex flex-col gap-3 rounded-2xl border-2 border-primary/40 bg-surface p-4 text-foreground shadow-[0_8px_24px_-4px_rgb(30_27_75/0.25),0_4px_0_0_var(--border)] outline-none focus-visible:ring-2 focus-visible:ring-primary motion-safe:animate-toast-in"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex items-center gap-2">
            <p
              id={titleId}
              lang="en"
              className="min-w-0 text-xl leading-tight font-extrabold break-words"
            >
              {term}
            </p>
            <SpeakButton text={term} size="sm" />
          </div>
          <span className="self-start rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
            {glossaryPartOfSpeechLabels[partOfSpeech]}
          </span>
        </div>
        <button
          type="button"
          aria-label="Cerrar"
          onClick={() => onClose(true)}
          className="-mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-full text-xl leading-none text-muted hover:bg-primary/10 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <p className="text-lg break-words">
        <span className="sr-only">Traducción: </span>
        <span lang="es" className="font-bold">
          {meaningEs}
        </span>
      </p>
      {failed && (
        <p role="alert" className="text-sm font-semibold text-error">
          No pudimos agregar la palabra. Revisa tu conexión e inténtalo de nuevo.
        </p>
      )}
      {status === null && (
        <Button
          onClick={add}
          disabled={create.isPending}
          aria-busy={create.isPending}
          className="w-full"
        >
          {create.isPending ? 'Agregando…' : failed ? 'Reintentar' : 'Agregar a mis palabras'}
        </Button>
      )}
      <p role="status" className={status ? 'font-bold' : 'sr-only'}>
        {status === 'added' && (
          <span className="text-success-strong">Agregada a tu vocabulario ✓</span>
        )}
        {status === 'exists' && <span className="text-muted">Ya está en tu vocabulario</span>}
        {status === 'limit' && (
          <span className="text-sm text-muted">
            Llegaste al máximo de palabras propias. Borra alguna en Vocabulario para agregar más.
          </span>
        )}
      </p>
    </div>,
    document.body,
  );
}
