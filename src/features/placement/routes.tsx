import type { RouteObject } from 'react-router';
import { PlacementAttemptPage, PlacementPage } from './PlacementPages';

/** Rutas del examen, relativas al layout: `/placement` y `/placement/:attemptId`. */
export const placementRoutes: RouteObject[] = [
  { path: 'placement', element: <PlacementPage /> },
  { path: 'placement/:attemptId', element: <PlacementAttemptPage /> },
];
