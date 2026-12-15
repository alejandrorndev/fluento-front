import type { GrammarExampleDto, GrammarLessonDto, GrammarTableDto } from './api';
import { SpeakButton } from '@/shared/speech/SpeakButton';
import { parseMarkedText, stripMarkers } from './marked-text';

/** Explicación de la lección: párrafos, tabla (si la hay) y ejemplos con la parte clave resaltada. */
export function LessonExplanation({ lesson }: { lesson: GrammarLessonDto }) {
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="grammar-explanation" className="flex flex-col gap-3">
        <h2 id="grammar-explanation" className="text-xl font-extrabold">
          Explicación
        </h2>
        {lesson.explanationEs.map((paragraph, index) => (
          <p key={index} className="text-lg leading-relaxed">
            {paragraph}
          </p>
        ))}
      </section>
      {lesson.table && <GrammarTable table={lesson.table} />}
      {lesson.examples.length > 0 && <Examples examples={lesson.examples} />}
    </div>
  );
}

/**
 * Tabla que nunca desborda: con espacio (contenedor ≥ 512 px) es una tabla normal con celdas que
 * parten el texto; en angosto cada fila se apila como una tarjeta con la primera celda de título y
 * cada valor con su encabezado. Los roles ARIA mantienen la semántica de tabla al cambiar el
 * `display` con CSS.
 */
export function GrammarTable({ table }: { table: GrammarTableDto }) {
  const valueHeaders = table.headers.slice(1);
  return (
    <section aria-labelledby="grammar-table" className="@container flex flex-col gap-3">
      <h2 id="grammar-table" className="text-xl font-extrabold">
        Tabla
      </h2>
      <table
        role="table"
        aria-labelledby="grammar-table"
        className="w-full table-fixed border-separate border-spacing-0 overflow-hidden rounded-2xl border-2 border-border @max-lg:block @max-lg:border-0"
      >
        <thead role="rowgroup" className="@max-lg:sr-only">
          <tr role="row">
            {table.headers.map((header) => (
              <th
                key={header}
                role="columnheader"
                scope="col"
                className="bg-primary/10 px-3 py-2 text-left text-sm font-extrabold tracking-wide text-primary uppercase"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="@max-lg:flex @max-lg:flex-col @max-lg:gap-3">
          {table.rows.map((row, rowIndex) => {
            const [first, ...values] = row;
            return (
              <tr
                key={rowIndex}
                role="row"
                className="even:bg-background @max-lg:flex @max-lg:flex-col @max-lg:gap-1 @max-lg:rounded-2xl @max-lg:border-2 @max-lg:border-border @max-lg:bg-surface @max-lg:p-3"
              >
                <th
                  role="rowheader"
                  scope="row"
                  lang="en"
                  className="border-t-2 border-border px-3 py-2 text-left font-extrabold break-words @max-lg:border-0 @max-lg:p-0 @max-lg:text-lg @max-lg:text-primary"
                >
                  {first}
                </th>
                {values.map((value, index) => (
                  <td
                    key={index}
                    role="cell"
                    className="border-t-2 border-border px-3 py-2 break-words @max-lg:flex @max-lg:flex-wrap @max-lg:gap-x-2 @max-lg:border-0 @max-lg:p-0"
                  >
                    {/* En angosto el encabezado se ve junto al valor; el lector ya lo tiene en la tabla. */}
                    <span aria-hidden="true" className="font-bold text-muted @lg:hidden">
                      {valueHeaders[index]}:
                    </span>
                    <span lang="en">{value}</span>
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function Examples({ examples }: { examples: GrammarExampleDto[] }) {
  return (
    <section aria-labelledby="grammar-examples" className="flex flex-col gap-3">
      <h2 id="grammar-examples" className="text-xl font-extrabold">
        Ejemplos
      </h2>
      <ul className="flex flex-col gap-3">
        {examples.map((example) => (
          <li
            key={example.en}
            className="flex flex-col gap-1 rounded-2xl border-l-4 border-primary/50 bg-background px-4 py-3"
          >
            <div className="flex items-start gap-2">
              <p lang="en" className="min-w-0 flex-1 text-lg font-semibold break-words">
                {parseMarkedText(example.en).map((segment, index) =>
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
              </p>
              <SpeakButton text={stripMarkers(example.en)} size="sm" />
            </div>
            <p className="text-muted">{example.es}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
