import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { Skeleton } from '@/shared/ui/Skeleton';
import { DATABASE_DOWN, useHealth } from './useHealth';

/**
 * `/status`: comprueba que la cadena front → API → base de datos funciona.
 * Se llega desde el enlace "Estado del sistema" del pie de página.
 */
export function HealthPage() {
  const { data, error, isPending, isFetching, refetch } = useHealth();
  const isRetrying = error !== null && isFetching;

  return (
    <section className="mx-auto flex w-full max-w-180 flex-col gap-4">
      <h1 className="text-3xl font-extrabold text-primary">Estado del sistema</h1>
      {isPending || isRetrying ? (
        <HealthSkeleton />
      ) : error ? (
        <div className="flex flex-col gap-4">
          <ErrorState message={error.message} onRetry={() => void refetch()} />
          {error.code === DATABASE_DOWN && <StatusList apiUp databaseUp={false} />}
        </div>
      ) : (
        <Card className="flex flex-col gap-4">
          <p className="text-xl font-bold text-success-strong">Todo listo</p>
          <StatusList apiUp={data.status === 'ok'} databaseUp={data.database === 'up'} />
        </Card>
      )}
    </section>
  );
}

function HealthSkeleton() {
  return (
    <Card aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">Comprobando el estado…</span>
      <Skeleton className="h-7 w-32" />
      <Skeleton className="h-5 w-full" />
      <Skeleton className="h-5 w-full" />
    </Card>
  );
}

type StatusListProps = { apiUp: boolean; databaseUp: boolean };

function StatusList({ apiUp, databaseUp }: StatusListProps) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
      <StatusRow label="API" up={apiUp} upText="En línea" downText="Sin respuesta" />
      <StatusRow label="Base de datos" up={databaseUp} upText="Conectada" downText="Sin conexión" />
    </dl>
  );
}

type StatusRowProps = { label: string; up: boolean; upText: string; downText: string };

function StatusRow({ label, up, upText, downText }: StatusRowProps) {
  return (
    <>
      <dt className="font-semibold">{label}</dt>
      <dd className={`font-bold ${up ? 'text-success-strong' : 'text-error'}`}>
        <span aria-hidden="true">{up ? '● ' : '○ '}</span>
        {up ? upText : downText}
      </dd>
    </>
  );
}
