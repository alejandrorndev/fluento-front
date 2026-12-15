import type { PartOfSpeech } from '@/features/vocabulary/api';
import { apiClient, request } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

/* Único punto de acceso a `/stories` y `/story-runs`. */

type Schemas = components['schemas'];
export type StorySummaryDto = Schemas['StorySummaryDto'];
export type StoryEndingDto = Schemas['StoryEndingDto'];
export type StoryDetailDto = Schemas['StoryDetailDto'];
export type StoryQuestionOptionDto = Schemas['StoryQuestionOptionDto'];
export type StoryQuestionDto = Schemas['StoryQuestionDto'];
export type StoryDecisionOptionDto = Schemas['StoryDecisionOptionDto'];
export type StoryDecisionDto = Schemas['StoryDecisionDto'];
export type StoryNodeDto = Schemas['StoryNodeDto'];
export type StoryRunAnswerDto = Schemas['StoryRunAnswerDto'];
export type StoryRunDto = Schemas['StoryRunDto'];
export type StoryOptionBody = Schemas['SubmitStoryOptionDto'];
export type StoryAnswerResultDto = Schemas['StoryAnswerResultDto'];
export type StoryRunSummaryDto = Schemas['StoryRunSummaryDto'];
export type StoryDecisionResultDto = Schemas['StoryDecisionResultDto'];
export type DashboardStoriesDto = Schemas['DashboardStoriesDto'];
export type StoryEndingType = StoryEndingDto['type'];
export type StoryRunStatus = StoryRunDto['status'];
export type GlossaryPartOfSpeech = PartOfSpeech;

/** Códigos de error de Historias que la interfaz trata aparte. */
export const StoryErrorCode = {
  NotFound: 'STORY_NOT_FOUND',
  RunNotFound: 'STORY_RUN_NOT_FOUND',
  RunFinished: 'STORY_RUN_FINISHED',
  QuestionPending: 'STORY_QUESTION_PENDING',
  AlreadyAnswered: 'STORY_QUESTION_ALREADY_ANSWERED',
  ValidationError: 'VALIDATION_ERROR',
} as const;

const slugPath = (slug: string) => ({ params: { path: { slug } } }) as const;
const runPath = (id: string) => ({ params: { path: { id } } }) as const;

export function fetchStories(): Promise<StorySummaryDto[]> {
  return request(() => apiClient.GET('/api/v1/stories'));
}

export function fetchStory(slug: string): Promise<StoryDetailDto> {
  return request(() => apiClient.GET('/api/v1/stories/{slug}', slugPath(slug)));
}

/** Empieza una lectura; si había otra abierta de esta historia, el back la abandona. */
export function startStoryRun(slug: string): Promise<StoryRunDto> {
  return request(() => apiClient.POST('/api/v1/stories/{slug}/runs', slugPath(slug)));
}

export function fetchStoryRun(id: string): Promise<StoryRunDto> {
  return request(() => apiClient.GET('/api/v1/story-runs/{id}', runPath(id)));
}

export function answerStoryQuestion(
  runId: string,
  body: StoryOptionBody,
): Promise<StoryAnswerResultDto> {
  return request(() =>
    apiClient.POST('/api/v1/story-runs/{id}/answer', {
      ...runPath(runId),
      body,
    }),
  );
}

export function decideStory(runId: string, body: StoryOptionBody): Promise<StoryDecisionResultDto> {
  return request(() =>
    apiClient.POST('/api/v1/story-runs/{id}/decide', {
      ...runPath(runId),
      body,
    }),
  );
}
