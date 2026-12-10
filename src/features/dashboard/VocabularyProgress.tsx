import { Link } from 'react-router';
import { Card } from '@/shared/ui/Card';
import type { DashboardVocabularyDto } from './api';

type BarProps = {
  label: string;
  icon: string;
  value: number;
  total: number;
  barClass: string;
};

function ProgressBar({ label, icon, value, total, barClass }: BarProps) {
  const percent = total > 0 ? Math.round((Math.min(value, total) / total) * 100) : 0;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-bold">
          <span aria-hidden="true">{icon} </span>
          {label}
        </p>
        <p aria-hidden="true" className="font-bold text-muted">
          <span className="font-extrabold text-foreground">{value}</span> / {total}
        </p>
      </div>
      <div
        role="progressbar"
        aria-label={`Palabras ${label.toLowerCase()}`}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={value}
        aria-valuetext={`${value} de ${total} palabras`}
        className="h-4 overflow-hidden rounded-full bg-border"
      >
        <div
          className={`h-full rounded-full shadow-[inset_0_-3px_0_0_rgb(0_0_0/0.15)] transition-[width] duration-700 motion-reduce:transition-none ${barClass}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

/** Palabras empezadas y dominadas sobre el total del contenido. */
export function VocabularyProgress({ vocabulary }: { vocabulary: DashboardVocabularyDto }) {
  return (
    <Card className="flex flex-col gap-4">
      <section aria-labelledby="vocabulary-progress-title" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="vocabulary-progress-title" className="text-xl font-extrabold">
            Tu vocabulario
          </h2>
          <Link
            to="/vocabulary"
            className="text-sm font-bold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Ver todas las palabras
          </Link>
        </div>
        <ProgressBar
          label="Empezadas"
          icon="🌱"
          value={vocabulary.started}
          total={vocabulary.total}
          barClass="bg-primary"
        />
        <ProgressBar
          label="Dominadas"
          icon="🏆"
          value={vocabulary.mastered}
          total={vocabulary.total}
          barClass="bg-success"
        />
      </section>
    </Card>
  );
}
