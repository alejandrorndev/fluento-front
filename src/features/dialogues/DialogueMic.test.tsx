import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { routes } from '@/app/routes';
import { PRIVACY_NOTICE_KEY } from '@/shared/speech/MicButton';
import { createDialoguesApi } from '@/test/fixtures/dialogues';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import {
  installSpeechRecognition,
  uninstallSpeechRecognition,
  type SpeechRecognitionMock,
} from '@/test/speech-mocks';
import { matchSpokenChoice } from './spoken-choice';

const SLUG = 'job-interview-intro';
const NOT_RECOGNIZED = 'No reconocí ninguna opción, inténtalo de nuevo o elige con un clic.';

type User = ReturnType<typeof userEvent.setup>;

async function openDialogue(user: User) {
  const api = createDialoguesApi();
  server.use(...api.handlers);
  renderWithProviders(null, { route: `/dialogues/${SLUG}`, routes });
  await user.click(await screen.findByRole('button', { name: 'Empezar' }));
  const group = await screen.findByRole('group', { name: 'Elige tu respuesta' });
  return { api, group };
}

describe('diálogos: 🎤 "Di tu respuesta"', () => {
  let mock: SpeechRecognitionMock;
  beforeEach(() => {
    window.localStorage.setItem(PRIVACY_NOTICE_KEY, 'seen');
    mock = installSpeechRecognition({ prefixed: true });
  });
  afterEach(() => {
    uninstallSpeechRecognition();
    window.localStorage.clear();
  });

  it('reconoce la opción, la resalta con "Entendí: …" y se confirma con un clic', async () => {
    const user = userEvent.setup();
    const { api, group } = await openDialogue(user);

    await user.click(within(group).getByRole('button', { name: 'Di tu respuesta' }));
    mock
      .last()
      .say([
        'sure I am a QA engineer with 5 years of experience',
        'sure I am a key engineer with five years',
      ]);

    expect(
      within(group).getByText('“sure I am a QA engineer with 5 years of experience”'),
    ).toBeVisible();
    expect(within(group).getByText('Entendí:')).toBeVisible();
    const recognized = within(group).getByRole('button', { name: /\(la que entendí\)$/ });
    expect(recognized).toHaveAccessibleName(
      "Opción 2: Sure! I'm a QA engineer with five years of experience. (la que entendí)",
    );
    expect(recognized).toHaveClass('ring-4');
    // Nada se envía hasta confirmar.
    expect(api.choicesSent).toEqual([]);

    await user.click(recognized);
    expect(await screen.findByRole('status', { name: 'Corrección' })).toHaveTextContent(
      '¡La mejor respuesta!',
    );
    expect(api.choicesSent).toEqual([{ choiceId: 'c1-best' }]);
  });

  it('si ninguna opción llega a 0.6, lo dice y no resalta nada; volver a hablar lo limpia', async () => {
    const user = userEvent.setup();
    const { group } = await openDialogue(user);

    await user.click(within(group).getByRole('button', { name: 'Di tu respuesta' }));
    mock.last().say('I would like some pizza');

    expect(within(group).getByText(NOT_RECOGNIZED)).toBeVisible();
    expect(within(group).getByText('“I would like some pizza”')).toBeVisible();
    expect(within(group).queryByRole('button', { name: /la que entendí/ })).not.toBeInTheDocument();

    await user.click(within(group).getByRole('button', { name: 'Di tu respuesta' }));
    expect(within(group).queryByText(NOT_RECOGNIZED)).not.toBeInTheDocument();
    mock.last().say('no thank you');
    expect(within(group).getByRole('button', { name: /la que entendí/ })).toHaveAccessibleName(
      'Opción 3: No, thank you. (la que entendí)',
    );
  });

  it('el siguiente turno empieza sin opción resaltada', async () => {
    const user = userEvent.setup();
    const { group } = await openDialogue(user);
    await user.click(within(group).getByRole('button', { name: 'Di tu respuesta' }));
    mock.last().say('no thank you');
    await user.click(within(group).getByRole('button', { name: /la que entendí/ }));
    await user.click(await screen.findByRole('button', { name: 'Continuar' }));

    const next = await screen.findByRole('group', { name: 'Elige tu respuesta' });
    expect(within(next).queryByRole('button', { name: /la que entendí/ })).not.toBeInTheDocument();
    expect(within(next).queryByText(/Entendí/)).not.toBeInTheDocument();
    expect(within(next).getByRole('button', { name: 'Di tu respuesta' })).toBeEnabled();
  });
});

describe('diálogos sin reconocimiento de voz', () => {
  it('no muestra el 🎤 y se sigue eligiendo con clic', async () => {
    const user = userEvent.setup();
    const { group } = await openDialogue(user);
    expect(
      within(group).queryByRole('button', { name: 'Di tu respuesta' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/reconoce voz/)).not.toBeInTheDocument();
    expect(within(group).getAllByRole('button', { name: /^Opción/ })).toHaveLength(3);
  });
});

describe('matchSpokenChoice', () => {
  const choices = [
    { id: 'a', textEn: 'Yes. I am engineer, five years.' },
    { id: 'b', textEn: "Sure! I'm a QA engineer with five years of experience." },
    { id: 'c', textEn: 'No, thank you.' },
  ];

  it('elige la de mayor puntaje entre todas las alternativas', () => {
    expect(
      matchSpokenChoice(choices, ["sure I'm a QA engineer with five years of experience"]),
    ).toMatchObject({ id: 'b' });
    expect(matchSpokenChoice(choices, ['yes I am engineer 5 years'])).toMatchObject({ id: 'a' });
    expect(matchSpokenChoice(choices, ['know thank you', 'no thank you'])).toMatchObject({
      id: 'c',
    });
  });

  it('exige al menos 0.6', () => {
    // "No, thank you." → 2 de 3 = 0.67: llega; 1 de 3 no.
    expect(matchSpokenChoice(choices, ['thank you'])).toMatchObject({ id: 'c' });
    expect(matchSpokenChoice(choices, ['you'])).toBeNull();
    expect(matchSpokenChoice(choices, ['completely different words'])).toBeNull();
  });

  it('en empate gana la primera', () => {
    const tied = [
      { id: 'x', textEn: 'Thank you' },
      { id: 'y', textEn: 'thank you!' },
    ];
    expect(matchSpokenChoice(tied, ['thank you'])).toMatchObject({ id: 'x' });
  });
});
