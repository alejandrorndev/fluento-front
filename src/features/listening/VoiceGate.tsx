import type { ReactNode } from 'react';
import { useSpeak } from '@/shared/speech/useSpeak';
import { Skeleton } from '@/shared/ui/Skeleton';
import { VoiceUnsupported } from './VoiceUnsupported';

/** Muestra su contenido solo si hay una voz en inglés; si no, explica qué hacer. */
export function VoiceGate({ children }: { children: ReactNode }) {
  const { status } = useSpeak();
  if (status === 'unsupported' || status === 'no-voice')
    return <VoiceUnsupported reason={status} />;
  if (status === 'loading') {
    return (
      <div aria-busy="true">
        <span className="sr-only">Preparando la voz…</span>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  return children;
}
