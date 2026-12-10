import { Button } from './Button';
import { Card } from './Card';

type ErrorStateProps = {
  message: string;
  onRetry: () => void;
};

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <Card role="alert" className="flex flex-col items-center gap-4 text-center">
      <p className="text-lg font-semibold text-error">{message}</p>
      <Button onClick={onRetry}>Reintentar</Button>
    </Card>
  );
}
