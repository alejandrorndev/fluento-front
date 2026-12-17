import type { ReactNode } from 'react';
import { SpeakButton } from '@/shared/speech/SpeakButton';
import { useAutoplaySlow } from '@/shared/speech/useAutoplaySlow';
import type { PronunciationItemDto } from './api';
import { kindLabels } from './labels';

/** El ítem a pronunciar: etiqueta, texto grande en inglés y 🔊 / 🐢 para oír el modelo. */
export function PronunciationItemCard({
  item,
  children,
}: {
  item: PronunciationItemDto;
  children?: ReactNode;
}) {
  useAutoplaySlow(item.textEn);
  return (
    <section
      aria-labelledby={`item-${item.itemId}-text`}
      className="flex flex-col gap-5 rounded-3xl border-2 border-border bg-surface p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <span
          className={`rounded-full px-3 py-0.5 text-xs font-extrabold tracking-wide uppercase ${
            item.kind === 'word' ? 'bg-primary/15 text-primary' : 'bg-accent/15 text-accent'
          }`}
        >
          {kindLabels[item.kind]}
        </span>
        <h2
          id={`item-${item.itemId}-text`}
          lang="en"
          className={`font-extrabold break-words ${
            item.kind === 'word' ? 'text-4xl sm:text-5xl' : 'text-2xl sm:text-3xl'
          }`}
        >
          {item.textEn}
        </h2>
        {item.textEs && <p className="font-semibold text-muted">{item.textEs}</p>}
        <div className="flex items-center gap-3">
          <SpeakButton text={item.textEn} />
          <SpeakButton text={item.textEn} slow />
        </div>
      </div>
      {children}
    </section>
  );
}
