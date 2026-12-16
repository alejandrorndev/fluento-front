import { useId, type ReactNode } from 'react';
import { useHealth } from '@/features/health/useHealth';
import { Card } from '@/shared/ui/Card';

/**
 * Ajustes → "Acerca de": la versión de esta app (horneada en el build) y la del servidor (de
 * `GET /health`). Sirve para saber qué hay desplegado al contar un problema.
 */
export function AboutSection() {
  const titleId = useId();
  return (
    <Card role="region" aria-labelledby={titleId} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 id={titleId} className="text-2xl font-extrabold">
          <span aria-hidden="true">✨ </span>Acerca de
        </h2>
        <p className="text-muted">
          Qué versión de <span className="font-bold text-brand-gradient">Fluento</span> estás
          usando. Si algo falla, cuéntanos estos datos.
        </p>
      </div>

      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-3 rounded-2xl bg-background p-4">
        <AboutRow label="App">
          <Version version={__APP_VERSION__} commit={__APP_COMMIT__} />
        </AboutRow>
        <AboutRow label="Servidor">
          <ServerVersion />
        </AboutRow>
      </dl>
    </Card>
  );
}

function AboutRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-xs font-extrabold tracking-wide text-muted uppercase">{label}</dt>
      <dd className="min-w-0 font-bold break-all">{children}</dd>
    </>
  );
}

function ServerVersion() {
  const { data, isPending, isError } = useHealth();
  if (isPending) return <span className="text-muted">Consultando…</span>;
  // Un back anterior a este cambio no trae `version`: cuenta como no disponible.
  if (isError || !data.version) return <span className="text-muted">No disponible</span>;
  return <Version version={data.version} commit={data.commit} />;
}

/** `v0.6.0` y, si hay commit, `· a1b2c3d`. */
function Version({ version, commit }: { version: string; commit?: string | null }) {
  return (
    <span>
      <span className="text-primary">v{version}</span>
      {commit && (
        <span className="text-muted">
          {' · '}
          <code className="font-mono text-sm">{commit}</code>
        </span>
      )}
    </span>
  );
}
