import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { RECOVERY_CODE_WARNING } from './recovery-code';

const COPIED_MS = 2500;

/**
 * Código de recuperación en grande, con "Copiar" (→ "Copiado ✓") y el aviso de guardarlo.
 * Se usa al crear el invitado y al generar un código nuevo desde el perfil. Si el portapapeles
 * falla (permiso denegado, http, navegador viejo), deja el código seleccionado para copiarlo a mano.
 */
export function RecoveryCode({ code }: { code: string }) {
  const warningId = useId();
  const codeRef = useRef<HTMLParagraphElement>(null);
  const [copy, setCopy] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    if (copy !== 'copied') return;
    const timer = setTimeout(() => setCopy('idle'), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copy]);

  const copyCode = async () => {
    try {
      if (!navigator.clipboard) throw new Error('Sin portapapeles');
      await navigator.clipboard.writeText(code);
      setCopy('copied');
    } catch {
      const selection = window.getSelection();
      if (codeRef.current && selection) selection.selectAllChildren(codeRef.current);
      setCopy('failed');
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-primary bg-primary/10 p-4 sm:flex-row sm:justify-between sm:p-5">
        <p
          ref={codeRef}
          aria-describedby={warningId}
          translate="no"
          className="min-w-0 font-mono text-2xl font-extrabold tracking-wide break-all text-primary select-all sm:text-3xl"
        >
          {code}
        </p>
        <Button
          variant="secondary"
          onClick={() => void copyCode()}
          className="w-full shrink-0 sm:w-auto"
        >
          {copy === 'copied' ? 'Copiado ✓' : 'Copiar'}
        </Button>
      </div>
      <p role="status" className="sr-only">
        {copy === 'copied' ? 'Código copiado' : ''}
      </p>
      {copy === 'failed' && (
        <p role="alert" className="font-semibold text-error">
          No se pudo copiar: el código quedó seleccionado, cópialo a mano.
        </p>
      )}
      <p
        id={warningId}
        className="flex items-start gap-2 rounded-2xl border-2 border-gold bg-gold/10 p-3 font-semibold"
      >
        <span aria-hidden="true">⚠️</span>
        <span>{RECOVERY_CODE_WARNING}</span>
      </p>
    </div>
  );
}
