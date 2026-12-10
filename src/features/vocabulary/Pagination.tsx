import { Button } from '@/shared/ui/Button';

type PaginationProps = {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
};

export function Pagination({ page, totalPages, onChange }: PaginationProps) {
  return (
    <nav aria-label="Paginación" className="flex flex-wrap items-center justify-between gap-3">
      <Button
        variant="secondary"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className="flex-1 sm:flex-none"
      >
        <span aria-hidden="true">←</span> Anterior
      </Button>
      <p className="order-first w-full text-center text-sm font-bold text-muted sm:order-none sm:w-auto">
        Página {page} de {totalPages}
      </p>
      <Button
        variant="secondary"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
        className="flex-1 sm:flex-none"
      >
        Siguiente <span aria-hidden="true">→</span>
      </Button>
    </nav>
  );
}
