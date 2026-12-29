import { Link, Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from '../components/layout/AppLayout'
import ProtectedRoute from '../components/layout/ProtectedRoute'
import LoginPage from '../features/auth/LoginPage'
import OverviewPage from '../features/dashboard/OverviewPage'
import NewAnalysisPage from '../features/analyses/NewAnalysisPage'
import ProcessingPage from '../features/analyses/ProcessingPage'
import ResultsPage from '../features/analyses/ResultsPage'
import HistoryPage from '../features/analyses/HistoryPage'
import JobsPage from '../features/jobs/JobsPage'
import JobDetailPage from '../features/jobs/JobDetailPage'
import CandidatesPage from '../features/candidates/CandidatesPage'
import ComparisonPage from '../features/comparison/ComparisonPage'
import SettingsPage from '../features/settings/SettingsPage'
import { EmptyState } from '../components/common/StateViews'

function NotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <EmptyState
        title="Page not found"
        description="The page you are looking for does not exist or has been moved."
        action={
          <Link
            to="/"
            className="text-sm font-medium text-primary-600 underline-offset-4 hover:underline"
          >
            Back to overview
          </Link>
        }
      />
    </div>
  )
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/analysis/new" element={<NewAnalysisPage />} />
          <Route path="/processing" element={<ProcessingPage />} />
          <Route path="/analyses" element={<HistoryPage />} />
          <Route path="/analyses/:analysisId" element={<ResultsPage />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/jobs/:jobId" element={<JobDetailPage />} />
          <Route path="/candidates" element={<CandidatesPage />} />
          <Route path="/compare" element={<ComparisonPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/*" element={<Navigate to="/settings" replace />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}