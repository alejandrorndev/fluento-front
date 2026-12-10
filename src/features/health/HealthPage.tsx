import { Card } from '@/shared/ui/Card';

/** Provisional: la pantalla de estado del sistema llega en la tarea F5. */
export function HealthPage() {
  return (
    <Card>
      <h1 className="text-2xl font-extrabold text-primary">Estado del sistema</h1>
      <p className="mt-2 text-muted">Pendiente: aquí se mostrará el estado de la API.</p>
    </Card>
  );
}
