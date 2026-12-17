import type { RouteObject } from 'react-router';
import { FORGOT_PASSWORD_PATH, RESET_PASSWORD_PATH } from '@/features/account/account-paths';
import { CreateAccountPage } from '@/features/account/CreateAccountPage';
import { ForgotPasswordPage } from '@/features/account/ForgotPasswordPage';
import { LoginPage } from '@/features/account/LoginPage';
import { ResetPasswordPage } from '@/features/account/ResetPasswordPage';
import { AchievementsPage } from '@/features/achievements/AchievementsPage';
import { AuthGate } from '@/features/auth/AuthGate';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { DialoguePage } from '@/features/dialogues/DialoguePage';
import { DialoguesPage } from '@/features/dialogues/DialoguesPage';
import { GrammarLessonPage } from '@/features/grammar/GrammarLessonPage';
import { GrammarPathPage } from '@/features/grammar/GrammarPathPage';
import { HealthPage } from '@/features/health/HealthPage';
import { ListeningSessionPage } from '@/features/listening/ListeningSessionPage';
import { ListeningStartPage } from '@/features/listening/ListeningStartPage';
import { NotFoundPage } from '@/features/not-found/NotFoundPage';
import { placementRoutes } from '@/features/placement';
import { PronunciationSessionPage } from '@/features/pronunciation/PronunciationSessionPage';
import { PronunciationStartPage } from '@/features/pronunciation/PronunciationStartPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { soundLabRoutes } from '@/features/sound-lab/dev-route';
import { StoriesPage } from '@/features/stories/StoriesPage';
import { StoryPage } from '@/features/stories/StoryPage';
import { StudySessionPage } from '@/features/study/StudySessionPage';
import { StudyStartPage } from '@/features/study/StudyStartPage';
import { SurvivalRunPage } from '@/features/survival/SurvivalRunPage';
import { SurvivalStartPage } from '@/features/survival/SurvivalStartPage';
import { VocabularyPage } from '@/features/vocabulary/VocabularyPage';
import { LevelGate } from './LevelGate';
import { AppShell } from './shell/AppShell';

export const routes: RouteObject[] = [
  // Login (corte 15): pantalla completa, fuera del armazón y de la sesión.
  { path: 'login', element: <LoginPage /> },
  // Restablecer la contraseña por correo (fase 6): públicas, como el login.
  { path: FORGOT_PASSWORD_PATH, element: <ForgotPasswordPage /> },
  { path: RESET_PASSWORD_PATH, element: <ResetPasswordPage /> },
  {
    // Sin sesión, el `AuthGate` muestra la Bienvenida en lugar del armazón (corte 14).
    element: (
      <AuthGate>
        <AppShell />
      </AuthGate>
    ),
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'status', element: <HealthPage /> },
      { path: 'study/:sessionId', element: <StudySessionPage /> },
      { path: 'survival/:runId', element: <SurvivalRunPage /> },
      { path: 'listening/:sessionId', element: <ListeningSessionPage /> },
      { path: 'pronunciation/:sessionId', element: <PronunciationSessionPage /> },
      {
        // Secciones de aprendizaje: sin nivel elegido, la bienvenida sale una vez por sesión del
        // navegador, sin bloquear la página. Queda fuera el Inicio (la muestra siempre en la página)
        // y las partidas en curso (no se interrumpen).
        element: <LevelGate />,
        children: [
          { path: 'study', element: <StudyStartPage /> },
          { path: 'vocabulary', element: <VocabularyPage /> },
          { path: 'survival', element: <SurvivalStartPage /> },
          { path: 'grammar', element: <GrammarPathPage /> },
          { path: 'grammar/:slug', element: <GrammarLessonPage /> },
          { path: 'dialogues', element: <DialoguesPage /> },
          { path: 'dialogues/:slug', element: <DialoguePage /> },
          { path: 'stories', element: <StoriesPage /> },
          { path: 'stories/:slug', element: <StoryPage /> },
          { path: 'listening', element: <ListeningStartPage /> },
          { path: 'pronunciation', element: <PronunciationStartPage /> },
        ],
      },
      ...placementRoutes, // `/placement` y `/placement/:attemptId`: examen de nivel
      { path: 'achievements', element: <AchievementsPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'account/create', element: <CreateAccountPage /> },
      ...soundLabRoutes, // `/dev/sonidos`: solo en desarrollo
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
