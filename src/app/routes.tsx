import type { RouteObject } from 'react-router';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { HealthPage } from '@/features/health/HealthPage';
import { NotFoundPage } from '@/features/not-found/NotFoundPage';
import { StudySessionPage } from '@/features/study/StudySessionPage';
import { StudyStartPage } from '@/features/study/StudyStartPage';
import { SurvivalRunPage } from '@/features/survival/SurvivalRunPage';
import { SurvivalStartPage } from '@/features/survival/SurvivalStartPage';
import { VocabularyPage } from '@/features/vocabulary/VocabularyPage';
import { AppLayout } from './AppLayout';

export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'status', element: <HealthPage /> },
      { path: 'study', element: <StudyStartPage /> },
      { path: 'study/:sessionId', element: <StudySessionPage /> },
      { path: 'vocabulary', element: <VocabularyPage /> },
      { path: 'survival', element: <SurvivalStartPage /> },
      { path: 'survival/:runId', element: <SurvivalRunPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
