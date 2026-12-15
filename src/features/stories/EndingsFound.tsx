import { useId } from 'react';
import type { StoryEndingDto } from './api';
import { endingTypeInfo } from './labels';

type EndingsFoundProps = {
  /** Finales descubiertos (los que se conocen); los demás salen como "???". */
  endings: StoryEndingDto[];
  total: number;
  /** Final al que se acaba de llegar, para marcarlo. */
  currentId?: string | null;
  headingLevel?: 2 | 3;
};

/** "Finales descubiertos n/m": los descubiertos con su tipo y un "???" por cada uno que falta. */
export function EndingsFound({
  endings,
  total,
  currentId = null,
  headingLevel = 3,
}: EndingsFoundProps) {
  const headingId = useId();
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const missing = Math.max(total - endings.length, 0);

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <Heading id={headingId} className="text-lg font-extrabold">
        <span aria-hidden="true">🗺️ </span>
        Finales descubiertos {Math.min(endings.length, total)}/{total}
      </Heading>
      <ul className="grid gap-2 sm:grid-cols-2">
        {endings.map((ending) => {
          const info = endingTypeInfo[ending.type];
          const isCurrent = ending.id === currentId;
          return (
            <li
              key={ending.id}
              className={`flex min-w-0 items-center gap-3 rounded-2xl border-2 px-3 py-2 ${info.box} ${
                isCurrent ? 'ring-2 ring-primary ring-offset-2 ring-offset-surface' : ''
              }`}
            >
              <span aria-hidden="true" className="text-2xl">
                {info.icon}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="font-extrabold break-words">{ending.titleEs}</span>
                <span className="text-sm font-semibold text-muted">
                  {info.label}
                  {isCurrent && ' · Este final'}
                </span>
              </span>
            </li>
          );
        })}
        {Array.from({ length: missing }, (_, index) => (
          <li
            key={`missing-${index}`}
            className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-border bg-background px-3 py-2 text-muted"
          >
            <span aria-hidden="true" className="text-2xl">
              🔒
            </span>
            <span className="flex flex-col">
              <span className="font-extrabold tracking-widest">???</span>
              <span className="text-sm font-semibold">
                <span className="sr-only">Final </span>sin descubrir
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
