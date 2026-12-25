import React from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { AuthProvider, useAuth, type AccountRole } from './context/AuthContext';
import { AppShell } from './components/AppShell';
import { LoadingBlock } from './components/SharedUI';
import { roleHomePath, roleLabel } from './lib/api';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { VerifyCertificatePage } from './pages/VerifyCertificatePage';
import {
  TraineeDashboardPage,
  AvailableCoursesPage,
  EnrolledCoursesPage,
  CourseWorkspacePage,
  TraineeCertificatesPage,
  OfflineWorkspacePage,
} from './pages/TraineePages';
import { TraineeLiveClassesPage } from './pages/TraineeLiveClassesPage';
import { TraineeDoubtSolverPage } from './pages/TraineeDoubtSolverPage';
import { BrandLogo } from './components/BrandLogo';
import {
  OpportunityHubPage,
  IssuesWorkspacePage,
  TrainerLibraryPage,
} from './pages/SharedModulesPages';
import {
  ManagedCoursesListPage,
  CourseManageDetailPage,
  ProposalsPage,
} from './pages/CourseGovernancePages';
import {
  AdminOverviewPage,
  AdminUsersPage,
  AdminCourseOversightPage,
  AdminCompetencyPage,
  AdminSettingsPage,
} from './pages/AdminPages';

const AccessDeniedView: React.FC<{ role: AccountRole; allowed: AccountRole[] }> = ({
  role,
  allowed,
}) => (
  <AppShell>
    <div className="mx-auto max-w-xl rounded-lg border border-[#E3E0D8] bg-white p-8 text-center shadow-xs">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF2F2] text-[#DC2626]">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <h1 className="font-display text-xl font-bold text-[#2F3E46]">Access Denied</h1>
      <p className="mt-2 text-sm text-[#6B7280]">
        Your account ({roleLabel(role)}) does not have permission to open this workspace.
        Required account type: {allowed.map(roleLabel).join(', ')}.
      </p>
      <Link
        to={roleHomePath(role)}
        className="mt-6 inline-flex items-center gap-2 rounded-md bg-[#2F3E46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1F2937]"
      >
        <ArrowLeft className="h-4 w-4" />
        Return to {roleLabel(role)} Workspace
      </Link>
    </div>
  </AppShell>
);

const RequireRole: React.FC<{ allowed: AccountRole[]; children: React.ReactNode }> = ({
  allowed,
  children,
}) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F9F8F6] flex items-center justify-center p-6">
        <LoadingBlock label="Verifying session…" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowed.includes(user.role)) {
    return <AccessDeniedView role={user.role} allowed={allowed} />;
  }

  return <AppShell>{children}</AppShell>;
};

const PublicOrSignedInCoursePage: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F9F8F6] flex items-center justify-center p-6">
        <LoadingBlock label="Loading course details…" />
      </div>
    );
  }

  if (user) {
    return (
      <AppShell>
        <CourseWorkspacePage />
      </AppShell>
    );
  }

  return (
    <div className="min-h-screen bg-[#F9F8F6] text-[#1F2937]">
      <header className="sticky top-0 z-30 border-b border-[#E3E0D8] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="shrink-0">
            <BrandLogo size="sm" showWordmark showTagline />
          </Link>
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="text-sm font-medium text-[#6B7280] hover:text-[#2F3E46]"
            >
              Back to Home
            </Link>
            <Link
              to="/login"
              className="rounded-md bg-[#C05621] px-4 py-2 text-sm font-semibold text-white hover:bg-[#9C4218]"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <CourseWorkspacePage />
      </main>
    </div>
  );
};

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route path="/verify/:hash" element={<VerifyCertificatePage />} />
          <Route path="/courses/:id" element={<PublicOrSignedInCoursePage />} />

          {/* Trainee Workspace */}
          <Route
            path="/trainee"
            element={
              <RequireRole allowed={['TRAINEE']}>
                <TraineeDashboardPage />
              </RequireRole>
            }
          />
          <Route
            path="/trainee/catalogue"
            element={
              <RequireRole allowed={['TRAINEE']}>
                <AvailableCoursesPage />
              </RequireRole>
            }
          />
          <Route
            path="/trainee/enrolled"
            element={
              <RequireRole allowed={['TRAINEE']}>
                <EnrolledCoursesPage />
              </RequireRole>
            }
          />
          <Route
            path="/trainee/course/:id"
            element={
              <RequireRole allowed={['TRAINEE']}>
                <CourseWorkspacePage />
              </RequireRole>
            }
          />
          <Route
            path="/trainee/live-classes"
            element={
              <RequireRole allowed={['TRAINEE']}>
                <TraineeLiveClassesPage />
              </RequireRole>
            }
          />
          <Route
            path="/trainee/doubt-solver"
            element={
              <RequireRole allowed={['TRAINEE']}>
                <TraineeDoubtSolverPage />
              </RequireRole>
            }
          />
          <Route
            path="/trainee/opportunities"
            element={
              <RequireRole allowed={['TRAINEE']}>
                <OpportunityHubPage />
              </RequireRole>
            }
          />
          <Route
            path="/trainee/issues"
            element={
              <RequireRole allowed={['TRAINEE']}>
                <IssuesWorkspacePage />
              </RequireRole>
            }
          />
          <Route
            path="/trainee/certificates"
            element={
              <RequireRole allowed={['TRAINEE']}>
                <TraineeCertificatesPage />
              </RequireRole>
            }
          />
          <Route
            path="/trainee/offline"
            element={
              <RequireRole allowed={['TRAINEE']}>
                <OfflineWorkspacePage />
              </RequireRole>
            }
          />

          {/* Course Creator Workspace */}
          <Route
            path="/creator"
            element={
              <RequireRole allowed={['COURSE_CREATOR']}>
                <ManagedCoursesListPage />
              </RequireRole>
            }
          />
          <Route
            path="/creator/course/:id"
            element={
              <RequireRole allowed={['COURSE_CREATOR']}>
                <CourseManageDetailPage />
              </RequireRole>
            }
          />
          <Route
            path="/creator/approvals"
            element={
              <RequireRole allowed={['COURSE_CREATOR']}>
                <ProposalsPage />
              </RequireRole>
            }
          />
          <Route
            path="/creator/issues"
            element={
              <RequireRole allowed={['COURSE_CREATOR']}>
                <IssuesWorkspacePage />
              </RequireRole>
            }
          />
          <Route
            path="/creator/library"
            element={
              <RequireRole allowed={['COURSE_CREATOR']}>
                <TrainerLibraryPage />
              </RequireRole>
            }
          />
          <Route
            path="/creator/opportunities"
            element={
              <RequireRole allowed={['TRAINEE', 'OPPORTUNITY_CURATOR', 'ADMIN']}>
                <OpportunityHubPage />
              </RequireRole>
            }
          />

          {/* Course Mentor Workspace */}
          <Route
            path="/mentor"
            element={
              <RequireRole allowed={['COURSE_MENTOR']}>
                <ManagedCoursesListPage />
              </RequireRole>
            }
          />
          <Route
            path="/mentor/course/:id"
            element={
              <RequireRole allowed={['COURSE_MENTOR']}>
                <CourseManageDetailPage />
              </RequireRole>
            }
          />
          <Route
            path="/mentor/proposals"
            element={
              <RequireRole allowed={['COURSE_MENTOR']}>
                <ProposalsPage />
              </RequireRole>
            }
          />
          <Route
            path="/mentor/issues"
            element={
              <RequireRole allowed={['COURSE_MENTOR']}>
                <IssuesWorkspacePage />
              </RequireRole>
            }
          />
          <Route
            path="/mentor/library"
            element={
              <RequireRole allowed={['COURSE_MENTOR']}>
                <TrainerLibraryPage />
              </RequireRole>
            }
          />
          <Route
            path="/mentor/opportunities"
            element={
              <RequireRole allowed={['TRAINEE', 'OPPORTUNITY_CURATOR', 'ADMIN']}>
                <OpportunityHubPage />
              </RequireRole>
            }
          />

          {/* Opportunity Curator Workspace */}
          <Route
            path="/curator"
            element={
              <RequireRole allowed={['OPPORTUNITY_CURATOR']}>
                <OpportunityHubPage />
              </RequireRole>
            }
          />

          {/* Admin Workspace */}
          <Route
            path="/admin"
            element={
              <RequireRole allowed={['ADMIN']}>
                <AdminOverviewPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/users"
            element={
              <RequireRole allowed={['ADMIN']}>
                <AdminUsersPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/courses"
            element={
              <RequireRole allowed={['ADMIN']}>
                <AdminCourseOversightPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/competency"
            element={
              <RequireRole allowed={['ADMIN']}>
                <AdminCompetencyPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/recruitment"
            element={<Navigate to="/admin/competency" replace />}
          />
          <Route
            path="/admin/issues"
            element={
              <RequireRole allowed={['ADMIN']}>
                <IssuesWorkspacePage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/opportunities"
            element={
              <RequireRole allowed={['ADMIN']}>
                <OpportunityHubPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <RequireRole allowed={['ADMIN']}>
                <AdminSettingsPage />
              </RequireRole>
            }
          />

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
