import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { AppShell } from './components/layout/AppShell';
import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { EventsPage } from './pages/EventsPage';
import { EventDetailsPage } from './pages/EventDetailsPage';
import { TasksPage } from './pages/TasksPage';
import { TeamPage } from './pages/TeamPage';
import { BlockersPage } from './pages/BlockersPage';
import { SettingsPage } from './pages/SettingsPage';
import { AuthPage } from './pages/AuthPage';

function LegacyAppRedirect({ target }: { target: string }) {
  const location = useLocation();
  const { eventId } = useParams();
  const resolvedTarget = eventId ? `${target}/${eventId}` : target;
  return <Navigate to={`${resolvedTarget}${location.search}`} replace />;
}

function ClubSyncRoutes() {
  const { isAuthenticated, isLoading } = useWorkspace();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0F0A10] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <p className="font-display text-lg font-semibold text-[#FAF7FA]">ClubSync</p>
          <p className="text-sm text-[#A8A0AA]">Loading workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      {/* Public ClubSync Landing Page */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/auth" element={<AuthPage />} />

      {/* Existing ClubSync Workspace Application under /app */}
      <Route
        path="/app"
        element={isAuthenticated ? <AppShell /> : <Navigate to="/auth" replace />}
      >
        <Route index element={<DashboardPage />} />
        <Route path="events" element={<EventsPage />} />
        <Route path="events/:eventId" element={<EventDetailsPage />} />
        <Route path="tasks" element={<TasksPage />} />
        <Route path="team" element={<TeamPage />} />
        <Route path="blockers" element={<BlockersPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      {/* Backward-compatible route redirects preserving query params */}
      <Route path="/dashboard" element={<LegacyAppRedirect target="/app" />} />
      <Route path="/events" element={<LegacyAppRedirect target="/app/events" />} />
      <Route path="/events/:eventId" element={<LegacyAppRedirect target="/app/events" />} />
      <Route path="/tasks" element={<LegacyAppRedirect target="/app/tasks" />} />
      <Route path="/team" element={<LegacyAppRedirect target="/app/team" />} />
      <Route path="/blockers" element={<LegacyAppRedirect target="/app/blockers" />} />
      <Route path="/settings" element={<LegacyAppRedirect target="/app/settings" />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <WorkspaceProvider>
        <ClubSyncRoutes />
      </WorkspaceProvider>
    </BrowserRouter>
  );
}
