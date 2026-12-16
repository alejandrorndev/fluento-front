import { TipBox } from '@/features/study/TipBox';
import type { GrammarTip } from './grammar-tip';
import { parseMarkedText } from './marked-text';

/** La pista de gramática: la regla y el ejemplo con la parte clave resaltada. */
export function GrammarTipBox({ tip }: { tip: GrammarTip }) {
  return (
    <TipBox>
      {tip.rule && <p>{tip.rule}</p>}
      {tip.example && (
        <p className="flex flex-col font-normal">
          <span lang="en" className="font-bold">
            {parseMarkedText(tip.example.en).map((segment, index) =>
              segment.highlighted ? (
                <mark
                  key={index}
                  className="rounded-md bg-streak/25 px-1 font-extrabold text-foreground"
                >
                  {segment.text}
                </mark>
              ) : (
                <span key={index}>{segment.text}</span>
              ),
            )}
          </span>
          <span className="text-muted">{tip.example.es}</span>
        </p>
      )}
    </TipBox>
  );
}
