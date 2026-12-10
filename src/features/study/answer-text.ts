import type { ExerciseDto } from './api';

/** El texto de lo que respondió el usuario: en `choice` el id se traduce a la opción elegida. */
export function givenAnswerText(exercise: ExerciseDto, answerGiven: string): string {
  if (exercise.type === 'choice') {
    return exercise.options.find((o) => o.id === answerGiven)?.text ?? answerGiven;
  }
  return answerGiven;
}
