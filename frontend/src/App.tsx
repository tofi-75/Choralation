import { useLocale } from './i18n/useLocale';
import { t } from './i18n/core';
/** Router guards depend on server identity, not client-side role assumptions. */
import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router';

import { ErrorState, LoadingState } from './components/Feedback';
import { useSession } from './features/auth/SessionProvider';
import { AppShell } from './layouts/AppShell';
import { LoginPage } from './pages/LoginPage';
import { WorkspacePage } from './pages/WorkspacePage';
import { AccountPages } from './pages/AccountPages';
import { ChoirPages } from './pages/ChoirPages';
import { ChoirProvider } from './features/choirs/ChoirProvider';

// Load working screens on demand so phone sign-in does not download every editor.
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const CalendarSettingsPage = lazy(() =>
  import('./pages/CalendarSettingsPage').then((m) => ({ default: m.CalendarSettingsPage })),
);
const LibraryPage = lazy(() =>
  import('./pages/LibraryPage').then((module) => ({ default: module.LibraryPage })),
);
const MyHymnsPage = lazy(() =>
  import('./pages/MyHymnsPage').then((module) => ({ default: module.MyHymnsPage })),
);
const HymnDetailPage = lazy(() =>
  import('./pages/HymnDetailPage').then((module) => ({ default: module.HymnDetailPage })),
);
const HymnFormPage = lazy(() =>
  import('./pages/HymnFormPage').then((module) => ({ default: module.HymnFormPage })),
);
const MassesPage = lazy(() =>
  import('./pages/MassesPage').then((module) => ({ default: module.MassesPage })),
);
const NewMassPage = lazy(() =>
  import('./pages/NewMassPage').then((module) => ({ default: module.NewMassPage })),
);
const MassPlannerPage = lazy(() =>
  import('./pages/MassPlannerPage').then((module) => ({ default: module.MassPlannerPage })),
);
const MassViewPage = lazy(() =>
  import('./pages/MassViewPage').then((module) => ({ default: module.MassViewPage })),
);
const MassHistoryPage = lazy(() =>
  import('./pages/MassHistoryPage').then((module) => ({ default: module.MassHistoryPage })),
);

function ProtectedRoute() {
  useLocale();
  const session = useSession();
  const location = useLocation();
  if (!session.user)
    return (
      <Navigate
        to="/login"
        replace
        state={{ expired: !session.signedOut && location.pathname !== '/' }}
      />
    );
  if (session.user.verification_required) return <Navigate to="/verify-email" replace />;
  return <Outlet />;
}

function ChoirShell() {
  useLocale();
  return (
    <ChoirProvider>
      <AppShell />
    </ChoirProvider>
  );
}

export function App() {
  useLocale();
  const session = useSession();
  if (session.pending) return <LoadingState />;
  if (session.error) return <ErrorState message={session.error.message} retry={session.retry} />;
  return (
    <Suspense fallback={<LoadingState />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<AccountPages mode="register" />} />
        <Route path="/verify-email" element={<AccountPages mode="verify" />} />
        <Route path="/forgot-password" element={<AccountPages mode="forgot" />} />
        <Route path="/reset-password" element={<AccountPages mode="reset" />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<ChoirShell />}>
            <Route path="/account" element={<Navigate to="/settings?tab=account" replace />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/choirs/:id/calendar" element={<CalendarSettingsPage />} />
            <Route path="/choirs" element={<ChoirPages mode="list" />} />
            <Route path="/choirs/join" element={<ChoirPages mode="join" />} />
            <Route path="/choirs/new" element={<ChoirPages mode="new" />} />
            <Route path="/choirs/:id" element={<ChoirPages mode="detail" />} />
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<WorkspacePage />} />
            <Route path="/hymns" element={<LibraryPage />} />
            <Route path="/history" element={<MassHistoryPage />} />
            <Route path="/hymns/mine" element={<MyHymnsPage />} />
            <Route path="/hymns/new" element={<HymnFormPage />} />
            <Route path="/hymns/:id" element={<HymnDetailPage />} />
            <Route path="/hymns/:id/edit" element={<HymnFormPage />} />
            <Route path="/masses" element={<MassesPage />} />
            <Route path="/masses/new" element={<NewMassPage />} />
            <Route path="/masses/:id" element={<MassViewPage />} />
            <Route path="/masses/:id/edit" element={<MassPlannerPage />} />
            <Route
              path="*"
              element={
                <section>
                  <h1>{t('Page not found')}</h1>
                  <p>{t('Return to your workspace using the menu.')}</p>
                </section>
              }
            />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
