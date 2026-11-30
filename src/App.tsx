import { lazy, Suspense } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { Toaster } from '@/components/ui/Toast';
import { AppShell } from '@/components/layout/AppShell';
import { useApplyAppearance } from '@/hooks/useTheme';
import { Dashboard } from '@/dashboard/Dashboard';
import { ProjectsPage } from '@/dashboard/ProjectsPage';
import { UpdatePrompt } from '@/components/layout/UpdatePrompt';

// Heavier screens are code-split so the dashboard opens fast.
const WorkspacePage = lazy(() => import('@/features/workspace/WorkspacePage'));
const TemplatesPage = lazy(() => import('@/templates/TemplatesPage'));
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'));

function PageFallback() {
  return (
    <div className="flex h-full items-center justify-center" aria-busy="true">
      <div className="h-1 w-24 overflow-hidden rounded-full bg-line">
        <div className="h-full w-1/3 animate-pulse rounded-full bg-accent" />
      </div>
    </div>
  );
}

export function App() {
  useApplyAppearance();
  return (
    <TooltipProvider delayDuration={400} skipDelayDuration={200}>
      <HashRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<Dashboard />} />
            <Route path="projects" element={<ProjectsPage filter="all" />} />
            <Route path="favorites" element={<ProjectsPage filter="favorites" />} />
            <Route path="archived" element={<ProjectsPage filter="archived" />} />
            <Route path="folder/:folderId" element={<ProjectsPage filter="folder" />} />
            <Route
              path="templates"
              element={
                <Suspense fallback={<PageFallback />}>
                  <TemplatesPage />
                </Suspense>
              }
            />
            <Route
              path="settings"
              element={
                <Suspense fallback={<PageFallback />}>
                  <SettingsPage />
                </Suspense>
              }
            />
            <Route
              path="p/:projectId"
              element={
                <Suspense fallback={<PageFallback />}>
                  <WorkspacePage />
                </Suspense>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </HashRouter>
      <Toaster />
      <UpdatePrompt />
    </TooltipProvider>
  );
}
