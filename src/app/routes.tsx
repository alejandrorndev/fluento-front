import type { RouteObject } from 'react-router';
import { AchievementsPage } from '@/features/achievements/AchievementsPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { DialoguePage } from '@/features/dialogues/DialoguePage';
import { DialoguesPage } from '@/features/dialogues/DialoguesPage';
import { GrammarLessonPage } from '@/features/grammar/GrammarLessonPage';
import { GrammarPathPage } from '@/features/grammar/GrammarPathPage';
import { HealthPage } from '@/features/health/HealthPage';
import { NotFoundPage } from '@/features/not-found/NotFoundPage';
import { StoriesPage } from '@/features/stories/StoriesPage';
import { StoryPage } from '@/features/stories/StoryPage';
import { StudySessionPage } from '@/features/study/StudySessionPage';
import { StudyStartPage } from '@/features/study/StudyStartPage';
import { SurvivalRunPage } from '@/features/survival/SurvivalRunPage';
import { SurvivalStartPage } from '@/features/survival/SurvivalStartPage';
import { VocabularyPage } from '@/features/vocabulary/VocabularyPage';
import { AppShell } from './shell/AppShell';

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'status', element: <HealthPage /> },
      { path: 'study', element: <StudyStartPage /> },
      { path: 'study/:sessionId', element: <StudySessionPage /> },
      { path: 'vocabulary', element: <VocabularyPage /> },
      { path: 'survival', element: <SurvivalStartPage /> },
      { path: 'survival/:runId', element: <SurvivalRunPage /> },
      { path: 'grammar', element: <GrammarPathPage /> },
      { path: 'grammar/:slug', element: <GrammarLessonPage /> },
      { path: 'dialogues', element: <DialoguesPage /> },
      { path: 'dialogues/:slug', element: <DialoguePage /> },
      { path: 'stories', element: <StoriesPage /> },
      { path: 'stories/:slug', element: <StoryPage /> },
      { path: 'achievements', element: <AchievementsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
