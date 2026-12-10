import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { MyWordsErrorCode, type WordDto } from './api';
import { useDeleteMyWord } from './queries';

/** La palabra está en una sesión o partida abierta (`409 WORD_IN_USE`). */
const IN_USE_MESSAGE = 'Termina tu sesión o partida antes de borrar esta palabra.';

type DeleteMyWordDialogProps = {
  /** La palabra a borrar; `null` cierra el diálogo. */
  word: WordDto | null;
  onClose: () => void;
  onDeleted: (word: WordDto) => void;
};

/**
 * Confirmación de "Borrar": se pierde también el progreso con la palabra.
 * Si ya no existía (`404`), se da por borrada.
 */
export function DeleteMyWordDialog({ word, onClose, onDeleted }: DeleteMyWordDialogProps) {
  const remove = useDeleteMyWord();
  // El error de un intento anterior no se arrastra a otra palabra.
  const error = remove.variables === word?.id ? remove.error : null;

  const close = () => {
    remove.reset();
    onClose();
  };

  const confirm = () => {
    if (!word) return;
    const done = () => {
      remove.reset();
      onDeleted(word);
    };
    remove.mutate(word.id, {
      onSuccess: done,
      onError: (failure) => {
        if (failure.statusCode === 404) done();
      },
    });
  };

  return (
    <Dialog open={word !== null} onClose={close} title="¿Borrar esta palabra?">
      {word && (
        <p className="text-lg">
          Vas a borrar{' '}
          <strong lang="en" className="font-extrabold break-words">
            {word.term}
          </strong>{' '}
          y tu progreso con ella. No se puede deshacer.
        </p>
      )}
      {error && error.statusCode !== 404 && (
        <p
          role="alert"
          className="rounded-2xl border-2 border-error/50 bg-error/10 p-3 font-semibold text-error"
        >
          {error.code === MyWordsErrorCode.InUse ? IN_USE_MESSAGE : error.message}
        </p>
      )}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={close}>
          Cancelar
        </Button>
        <Button variant="danger" onClick={confirm} disabled={remove.isPending}>
          {remove.isPending ? 'Borrando…' : 'Sí, borrar'}
        </Button>
      </div>
    </Dialog>
  );
}
