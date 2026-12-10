const hits = (count: number) => (count === 1 ? '1 acierto' : `${count} aciertos`);

/** "🏆 Tu récord: 7 aciertos", o una invitación si aún no hay récord. */
export function RecordText({ bestScore }: { bestScore: number }) {
  if (bestScore === 0) return <>Aún no tienes récord. ¡Estrénalo!</>;
  return (
    <>
      <span aria-hidden="true">🏆 </span>Tu récord:{' '}
      <strong className="font-extrabold text-foreground">{hits(bestScore)}</strong>
    </>
  );
}
