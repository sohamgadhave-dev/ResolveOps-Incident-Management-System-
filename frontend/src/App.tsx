import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './lib/auth';
import { Layout } from './components/layout';
import { Loading } from './components/shared';
import { LoginPage, RegisterPage } from './pages/auth';
import {
  IncidentsPage,
  CreateIncidentPage,
  IncidentDetailsPage,
} from './pages/incidents';
import { UsersPage, KnowledgePage, AuditPage } from './pages/admin';
import type { Role } from './types';
import { lazy, Suspense, type ReactNode } from 'react';

const DashboardPage = lazy(() =>
  import('./pages/dashboard').then((m) => ({ default: m.DashboardPage })),
);
const AnalyticsPage = lazy(() =>
  import('./pages/dashboard').then((m) => ({ default: m.AnalyticsPage })),
);

function Protected({
  children,
  roles,
}: {
  children: ReactNode;
  roles?: Role[];
}) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role))
    return <Navigate to="/dashboard" replace />;
  return children;
}
export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          element={
            <Protected>
              <Layout />
            </Protected>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/incidents" element={<IncidentsPage />} />
          <Route
            path="/incidents/new"
            element={
              <Protected roles={['REPORTER']}>
                <CreateIncidentPage />
              </Protected>
            }
          />
          <Route path="/incidents/:id" element={<IncidentDetailsPage />} />
          <Route
            path="/users"
            element={
              <Protected roles={['ADMIN']}>
                <UsersPage />
              </Protected>
            }
          />
          <Route
            path="/audit"
            element={
              <Protected roles={['ADMIN']}>
                <AuditPage />
              </Protected>
            }
          />
          <Route
            path="/knowledge"
            element={
              <Protected roles={['ADMIN', 'ENGINEER']}>
                <KnowledgePage />
              </Protected>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Suspense>
  );
}
