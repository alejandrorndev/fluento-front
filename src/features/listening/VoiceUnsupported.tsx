import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';

/**
 * El navegador no tiene `speechSynthesis` o no tiene ninguna voz en inglés: Escuchar no puede
 * funcionar. Explica qué hacer.
 */
export function VoiceUnsupported({ reason }: { reason: 'unsupported' | 'no-voice' }) {
  return (
    <Card role="alert" className="flex flex-col items-center gap-4 text-center">
      <span aria-hidden="true" className="text-5xl">
        🔇
      </span>
      <h2 className="text-xl font-extrabold">Tu navegador no puede leer en voz alta</h2>
      <p className="text-muted">
        {reason === 'unsupported'
          ? 'Escuchar usa la voz del navegador, y este no la tiene.'
          : 'Tu navegador tiene voz, pero no encontramos ninguna voz en inglés.'}
      </p>
      <ul className="flex flex-col gap-2 text-left">
        <li>
          <span aria-hidden="true">🌐 </span>Abre Fluento en Chrome, Edge o Safari actualizados.
        </li>
        <li>
          <span aria-hidden="true">⚙️ </span>Revisa que tu sistema tenga instalada una voz en inglés
          (en los ajustes de idioma o de voz).
        </li>
        <li>
          <span aria-hidden="true">🔄 </span>Después, recarga esta página.
        </li>
      </ul>
      <ButtonLink to="/" variant="secondary">
        Volver al panel
      </ButtonLink>
    </Card>
  );
}
