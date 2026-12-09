import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../layout/AppLayout';
import { FullScreenLoader, PublicOnly, RequireAuth, RequireRole } from './guards';

const HomePage = lazy(() => import('../pages/home/HomePage'));
const ClientsPage = lazy(() => import('../pages/clients/ClientsPage'));
const ClientDetailPage = lazy(() => import('../pages/clients/ClientDetailPage'));
const ProjectsPage = lazy(() => import('../pages/projects/ProjectsPage'));
const ProjectDetailPage = lazy(() => import('../pages/projects/ProjectDetailPage'));
const TasksPage = lazy(() => import('../pages/tasks/TasksPage'));
const UsersPage = lazy(() => import('../pages/users/UsersPage'));
const TimePage = lazy(() => import('../pages/time/TimePage'));
const ProgressPage = lazy(() => import('../pages/progress/ProgressPage'));
const ProgressDetailPage = lazy(() => import('../pages/progress/ProgressDetailPage'));
const LoginPage = lazy(() => import('../pages/auth/LoginPage'));
const ForgotPasswordPage = lazy(() => import('../pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('../pages/auth/ResetPasswordPage'));
const AcceptInvitationPage = lazy(() => import('../pages/auth/AcceptInvitationPage'));

export function AppRoutes() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <Routes>
        <Route element={<PublicOnly />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/recuperar" element={<ForgotPasswordPage />} />
          <Route path="/restablecer/:token" element={<ResetPasswordPage />} />
          <Route path="/invitacion/:token" element={<AcceptInvitationPage />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route element={<AppLayout />}>
            <Route path="/avance" element={<ProgressPage />} />
            <Route path="/avance/:id" element={<ProgressDetailPage />} />
            {/* Rutas del equipo: el cliente vuelve a /avance. */}
            <Route element={<RequireRole roles={['admin', 'member']} />}>
              <Route index element={<HomePage />} />
              <Route path="/clientes" element={<ClientsPage />} />
              <Route path="/clientes/:id" element={<ClientDetailPage />} />
              <Route path="/proyectos" element={<ProjectsPage />} />
              <Route path="/proyectos/:id" element={<ProjectDetailPage />} />
              <Route path="/tareas" element={<TasksPage />} />
              <Route element={<RequireRole roles={['admin']} />}>
                <Route path="/usuarios" element={<UsersPage />} />
                <Route path="/tiempo" element={<TimePage />} />
              </Route>
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
