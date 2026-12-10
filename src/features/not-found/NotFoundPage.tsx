import { Link } from 'react-router';
import { Card } from '@/shared/ui/Card';

export function NotFoundPage() {
  return (
    <Card className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 text-center">
      <h1 className="text-2xl font-extrabold text-primary">No encontrado</h1>
      <p className="text-muted">La página que buscas no existe.</p>
      <Link
        to="/"
        className="inline-flex min-h-11 items-center rounded-2xl bg-primary px-5 py-2 font-bold text-on-primary hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        Volver al inicio
      </Link>
    </Card>
  );
}
