import type { RouteObject } from 'react-router';
import { HealthPage } from '@/features/health/HealthPage';
import { NotFoundPage } from '@/features/not-found/NotFoundPage';
import { AppLayout } from './AppLayout';

export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <HealthPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
