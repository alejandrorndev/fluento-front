import type { RouteObject } from 'react-router';
import { HealthPage } from '@/features/health/HealthPage';
import { NotFoundPage } from '@/features/not-found/NotFoundPage';
import { VocabularyPage } from '@/features/vocabulary/VocabularyPage';
import { AppLayout } from './AppLayout';

export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <HealthPage /> },
      { path: 'vocabulary', element: <VocabularyPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
