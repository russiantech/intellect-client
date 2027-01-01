import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import Layout from '@/components/layout/Layout';
import { ThemeProvider } from '@/context/ThemeContext';
import { CREATOR_PERMISSIONS, ADMIN_PERMISSIONS } from './pages/shared/courses/Courseeditorpermissions';

// ── Lazy Pages ─────────────────────────────────

// Auth
const Signin       = lazy(() => import('@/pages/auth/Signin'));
const Signup       = lazy(() => import('@/pages/auth/Signup'));
const VerifySignup  = lazy(() => import('@/pages/auth/VerifySignup'));
const OAuthCallback  = lazy(() => import('@/pages/auth/OAuthCallback'));
const ForgotPassword    = lazy(() => import('@/pages/auth/ForgotPassword'));
const ResetPassword     = lazy(() => import('@/pages/auth/ResetPassword'));

// Public / Shared
const Home         = lazy(() => import('@/pages/shared/Home'));
const Explore      = lazy(() => import('@/pages/courses/Explore'));
const CourseDetail = lazy(() => import('@/pages/courses/CourseDetail'));
const PathsPage    = lazy(() => import('@/pages/paths/PathsPage'));
const PathDetail   = lazy(() => import('@/pages/paths/PathDetail'));

const InstructorsPage = lazy(() => import('@/pages/public/Instructors'));
const InstructorsProfile = lazy(() => import('@/pages/public/InstructorProfile'));

const AboutPage    = lazy(() => import('@/pages/shared/About'));
const TermsPage    = lazy(() => import('@/pages/legal/Terms'));
const PrivacyPage  = lazy(() => import('@/pages/legal/Privacy'));

const CourseEditor  = lazy(() => import('@/pages/shared/courses/CourseEditor')); // Used by both Admin and Creator

// Learning
const LearnPage    = lazy(() => import('@/pages/learning/LearnPage'));

// Dashboard
const StudentDash  = lazy(() => import('@/pages/student/Dashboard'));
const TutorDash    = lazy(() => import('@/pages/tutor/Dashboard'));
const CreatorDash  = lazy(() => import('@/pages/creator/Dashboard'));
const AdminDash    = lazy(() => import('@/pages/admin/Dashboard'));
const PartnerDash  = lazy(() => import('@/pages/partnership/PartnerDashboard'));

// Profile
const Profile      = lazy(() => import('@/pages/shared/user/Profile'));
const ProfileEdit      = lazy(() => import('@/pages/shared/user/ProfileEdit'));

// Admin
const AdminCourses    = lazy(() => import('@/pages/admin/AdminCourses'));
// const AdminCourseEditor = lazy(() => import('@/pages/admin/AdminCourseEditor'));
const AdminUsers      = lazy(() => import('@/pages/admin/AdminUsers'));
const AdminEnrollmentsPage = lazy(() => import('@/pages/admin/AdminEnrollmentsPage'));
const AdminTeamRequests = lazy(() => import('@/pages/admin/AdminTeamRequests'));
const AdminBroadcast  = lazy(() => import('@/pages/admin/AdminBroadcast'));
const AdminPathsPage      = lazy(() => import('@/pages/admin/AdminPathsPage'));
const BecomeCreator       = lazy(() => import('@/pages/creator/BecomeCreator'));
const AdminCategories     = lazy(() => import('@/pages/admin/AdminCategories'));
const AdminSchedulesPage  = lazy(() => import('@/pages/admin/AdminSchedulesPage'));
const AdminPartnership = lazy(() => import('@/pages/admin/AdminPartnership'));
const AdminDiscounts  = lazy(() => import('@/pages/admin/AdminDiscounts'));
const AdminUserEdit = lazy(() => import('@/pages/admin/AdminUserEdit'));
const AdminCertificates = lazy(() => import('@/pages/admin/AdminCertificates'));
const AdminSettings   = lazy(() => import('@/pages/admin/AdminSettings'));
const CourseRevenueConfig = lazy(() => import('@/pages/admin/CourseRevenueConfig'));

// Creator
const CreatorCourses  = lazy(() => import('@/pages/creator/CreatorCourses'));
// const CourseEditor    = lazy(() => import('@/pages/creator/CourseEditor'));
const CreatorStudents = lazy(() => import('@/pages/creator/CreatorStudents'));
const CreatorEnrollments = lazy(() => import('@/pages/creator/CreatorEnrollments'));
const AdminUserEnrollments = lazy(() => import('@/pages/admin/AdminUserEnrollments'));
const CreatorCertificates = lazy(() => import('@/pages/creator/CreatorCertificates'));
const CreatorPaths = lazy(() => import('@/pages/creator/CreatorPaths'));
const CreatorLive = lazy(() => import('@/pages/creator/CreatorLive'));
const CreatorPayouts = lazy(() => import('@/pages/creator/CreatorPayouts'));
const CreatorPlan = lazy(() => import('@/pages/creator/CreatorPlan'));
const AdminPayouts = lazy(() => import('@/pages/admin/AdminPayouts'));
const VerifyCertificate = lazy(() => import('@/pages/public/VerifyCertificate'));
const SessionDetail = lazy(() => import('@/pages/learning/SessionDetail'));
const MySessions = lazy(() => import('@/pages/learning/MySessions'));
const CalendarPage = lazy(() => import('@/pages/shared/CalendarPage'));
const LiveRoom = lazy(() => import('@/pages/learning/LiveRoom'));
const AgenciesPage = lazy(() => import('@/pages/public/Agencies'));
const AgencyProfilePage = lazy(() => import('@/pages/public/AgencyProfile'));

// Tutor
const TutorCourses    = lazy(() => import('@/pages/tutor/TutorCourses'));
const TutorAssessments = lazy(() => import('@/pages/tutor/TutorAssessments'));
const TutorStudents   = lazy(() => import('@/pages/tutor/TutorStudents'));
const MarkAttendance  = lazy(() => import('@/pages/tutor/MarkAttendance'));
const TutorSchedules  = lazy(() => import('@/pages/tutor/TutorSchedules'));

// Student
const MyCourses    = lazy(() => import('@/pages/student/MyCourses'));
const MyCerts      = lazy(() => import('@/pages/student/MyCertificates'));
const MyAssessments = lazy(() => import('@/pages/student/MyAssessments'));
const TakeAssessment = lazy(() => import('@/pages/student/TakeAssessment'));

// Payment
const PaymentCallback = lazy(() => import('@/pages/shared/PaymentCallback'));
const MessagesPage = lazy(() => import('@/pages/shared/MessagesPage'));
const SearchResults = lazy(() => import('@/pages/shared/SearchResults'));

// Errors
const NotFound     = lazy(() => import('@/pages/errors/NotFound'));

// ── Fallback ────────────────────────────────────
function Loader() {
  return (
    <div className="preloader">
      <div className="preloader-logo">
        <img src="/assets/images/logos/favicon.ico" alt="Intellect Logo" style={{width: '50px', height: '50px'}} />
        Intellect
        </div>
    </div>
  );
}

// ── Guards ──────────────────────────────────────
function ProtectedRoute({ children, roles }: { children: JSX.Element; roles?: string[] }) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <Loader />;
  if (!isAuthenticated) return <Navigate to="/auth/signin" state={{ from: location }} replace />;
  if (roles && user && !roles.some(r => user.roles.includes(r) || user.primary_role === r)) {
    // Signed-in users who hit a creator-only page (footer link, bookmark, old link) are taken
    // to the application page instead of being bounced to the home page.
    return <Navigate to={roles.includes('creator') ? '/become-creator' : '/'} replace />;
  }
  return children;
}

function PublicRoute({ children }: { children: JSX.Element }) {
  const { isAuthenticated, user, isLoading } = useAuth();
  if (isLoading) return <Loader />;
  if (isAuthenticated && user) {
    const role = user.primary_role;
    const dest = role === 'admin' || role === 'super_admin' ? '/admin'
      : role === 'tutor' ? '/tutor'
      : role === 'creator' ? '/creator'
      : role === 'partner' ? '/partner'
      : '/dashboard';
    return <Navigate to={dest} replace />;
  }
  return children;
}

// ── App ─────────────────────────────────────────
export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <Suspense fallback={<Loader />}>
            <Routes>

              {/* Public Auth */}
              <Route path="/auth/signin" element={<PublicRoute><Signin /></PublicRoute>} />
              <Route path="/auth/signup" element={<PublicRoute><Signup /></PublicRoute>} />
              <Route path="/auth/verify-signup" element={<VerifySignup />} />
              <Route path="/auth/oauth-callback" element={<OAuthCallback />} />
              <Route path="/auth/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
              <Route path="/auth/reset-password" element={<PublicRoute><ResetPassword /></PublicRoute>} />

              {/* App shell */}
              <Route element={<Layout />}>
                <Route path="/" element={<Home />} />
                <Route path="/explore" element={<Explore />} />
                <Route path="/courses/:slug" element={<CourseDetail />} />
                <Route path="/paths" element={<PathsPage />} />
                <Route path="/paths/:slug" element={<PathDetail />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/search" element={<SearchResults />} />
                <Route path="/instructors" element={<InstructorsPage />} />
                <Route path="/agencies" element={<AgenciesPage />} />
                <Route path="/agencies/:slug" element={<AgencyProfilePage />} />
                <Route path="/instructors/:username" element={<InstructorsProfile />} />
                <Route path="/payment/callback" element={<ProtectedRoute><PaymentCallback /></ProtectedRoute>} />
                <Route path="/messages" element={<ProtectedRoute><MessagesPage /></ProtectedRoute>} />
                <Route path="/messages/:partnerId" element={<ProtectedRoute><MessagesPage /></ProtectedRoute>} />
                <Route path="/learn/:slug" element={<ProtectedRoute><LearnPage /></ProtectedRoute>} />
                <Route path="/dashboard" element={<ProtectedRoute><StudentDash /></ProtectedRoute>} />
                <Route path="/my-courses" element={<ProtectedRoute><MyCourses /></ProtectedRoute>} />
                <Route path="/my-certificates" element={<ProtectedRoute><MyCerts /></ProtectedRoute>} />
                <Route path="/my-assessments" element={<ProtectedRoute><MyAssessments /></ProtectedRoute>} />
                <Route path="/my-assessments/:assessmentId/take" element={<ProtectedRoute><TakeAssessment /></ProtectedRoute>} />
                <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
                <Route path="/profile/edit" element={<ProtectedRoute><ProfileEdit /></ProtectedRoute>} />
                <Route path="/profile/:username" element={<Profile />} />

                {/* Tutor */}
                <Route path="/tutor" element={<ProtectedRoute roles={['tutor','admin','super_admin']}><TutorDash /></ProtectedRoute>} />
                <Route path="/tutor/courses" element={<ProtectedRoute roles={['tutor','admin','super_admin']}><TutorCourses /></ProtectedRoute>} />
                <Route path="/tutor/assessments" element={<ProtectedRoute roles={['tutor','admin','super_admin']}><TutorAssessments /></ProtectedRoute>} />
                <Route path="/tutor/students" element={<ProtectedRoute roles={['tutor','admin','super_admin']}><TutorStudents /></ProtectedRoute>} />
                <Route path="/tutor/schedules" element={<ProtectedRoute roles={['tutor','admin','super_admin']}><TutorSchedules /></ProtectedRoute>} />
                <Route path="/tutor/schedules/:scheduleId/attendance" element={<ProtectedRoute roles={['tutor','creator','admin','super_admin']}><MarkAttendance /></ProtectedRoute>} />

                {/* Creator */}
                <Route path="/become-creator" element={<ProtectedRoute><BecomeCreator /></ProtectedRoute>} />
                <Route path="/creator" element={<ProtectedRoute roles={['creator','admin','super_admin']}><CreatorDash /></ProtectedRoute>} />
                <Route path="/creator/courses" element={<ProtectedRoute roles={['creator','admin','super_admin']}><CreatorCourses /></ProtectedRoute>} />
                <Route path="/creator/courses/new" element={<ProtectedRoute roles={['creator','admin','super_admin']}><CourseEditor permissions={CREATOR_PERMISSIONS} /></ProtectedRoute>} />
                <Route path="/creator/courses/:id/edit" element={<ProtectedRoute roles={['creator','admin','super_admin']}><CourseEditor permissions={CREATOR_PERMISSIONS} /></ProtectedRoute>} />
                <Route path="/creator/enrollments" element={<ProtectedRoute roles={['creator','admin','super_admin']}><CreatorEnrollments /></ProtectedRoute>} />
                <Route path="/creator/students" element={<ProtectedRoute roles={['creator','admin','super_admin']}><CreatorStudents /></ProtectedRoute>} />
                <Route path="/creator/certificates" element={<ProtectedRoute roles={['creator','admin','super_admin']}><CreatorCertificates /></ProtectedRoute>} />
                <Route path="/creator/paths" element={<ProtectedRoute roles={['creator','admin','super_admin']}><CreatorPaths /></ProtectedRoute>} />
                <Route path="/creator/discounts" element={<ProtectedRoute roles={['creator','admin','super_admin']}><AdminDiscounts /></ProtectedRoute>} />
                <Route path="/creator/live" element={<ProtectedRoute roles={['creator','admin','super_admin']}><CreatorLive /></ProtectedRoute>} />
                <Route path="/creator/plan" element={<ProtectedRoute roles={['creator','admin','super_admin']}><CreatorPlan /></ProtectedRoute>} />
                <Route path="/creator/payouts" element={<ProtectedRoute roles={['creator','admin','super_admin']}><CreatorPayouts /></ProtectedRoute>} />
                <Route path="/admin/payouts" element={<ProtectedRoute roles={['admin','super_admin']}><AdminPayouts /></ProtectedRoute>} />
                <Route path="/verify/:number" element={<VerifyCertificate />} />
                <Route path="/sessions/:id" element={<ProtectedRoute><SessionDetail /></ProtectedRoute>} />
                <Route path="/sessions" element={<ProtectedRoute><MySessions /></ProtectedRoute>} />
                <Route path="/calendar" element={<ProtectedRoute><CalendarPage /></ProtectedRoute>} />
                <Route path="/live/:id" element={<ProtectedRoute><LiveRoom /></ProtectedRoute>} />
                <Route path="/creator/earnings" element={<Navigate to="/creator/payouts?tab=sales" replace />} />

                {/* Admin */}
                <Route path="/admin" element={<ProtectedRoute roles={['admin','super_admin']}><AdminDash /></ProtectedRoute>} />
                <Route path="/admin/courses" element={<ProtectedRoute roles={['admin','super_admin']}><AdminCourses /></ProtectedRoute>} />
                <Route path="/admin/users" element={<ProtectedRoute roles={['admin','super_admin']}><AdminUsers /></ProtectedRoute>} />
                <Route path="/admin/users/:id/enrollments" element={<ProtectedRoute roles={['admin','super_admin']}><AdminUserEnrollments /></ProtectedRoute>} />
                <Route path="/admin/users/:id/edit" element={<ProtectedRoute roles={['admin','super_admin']}><AdminUserEdit /></ProtectedRoute>} />
                <Route path="/admin/enrollments" element={<ProtectedRoute roles={['admin','super_admin']}><AdminEnrollmentsPage /></ProtectedRoute>} />
                <Route path="/admin/team-requests" element={<ProtectedRoute roles={['admin','super_admin']}><AdminTeamRequests /></ProtectedRoute>} />
                <Route path="/admin/broadcast" element={<ProtectedRoute roles={['admin','super_admin']}><AdminBroadcast /></ProtectedRoute>} />
                <Route path="/admin/paths" element={<ProtectedRoute roles={['admin','super_admin']}><AdminPathsPage /></ProtectedRoute>} />
                <Route path="/admin/categories" element={<ProtectedRoute roles={['admin','super_admin']}><AdminCategories /></ProtectedRoute>} />
                <Route path="/admin/schedules" element={<ProtectedRoute roles={['admin','super_admin']}><AdminSchedulesPage /></ProtectedRoute>} />
                <Route path="/admin/partnerships" element={<ProtectedRoute roles={['admin','super_admin']}><AdminPartnership /></ProtectedRoute>} />
                <Route path="/admin/discounts" element={<ProtectedRoute roles={['admin','super_admin']}><AdminDiscounts /></ProtectedRoute>} />
                <Route path="/admin/certificates" element={<ProtectedRoute roles={['admin','super_admin']}><AdminCertificates /></ProtectedRoute>} />
                <Route path="/admin/settings" element={<ProtectedRoute roles={['admin','super_admin']}><AdminSettings /></ProtectedRoute>} />
                <Route path="/admin/courses/:courseId/revenue" element={<ProtectedRoute roles={['admin','super_admin']}><CourseRevenueConfig /></ProtectedRoute>} />
                <Route path="/admin/courses/new" element={<ProtectedRoute roles={['admin','super_admin']}><CourseEditor permissions={ADMIN_PERMISSIONS} /></ProtectedRoute>} />
                <Route path="/admin/courses/:id/edit" element={<ProtectedRoute roles={['admin','super_admin']}><CourseEditor permissions={ADMIN_PERMISSIONS} /></ProtectedRoute>} />

                {/* Partner */}
                <Route path="/partner" element={<ProtectedRoute roles={['partner','admin','super_admin']}><PartnerDash /></ProtectedRoute>} />
              </Route>

              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: { background: '#363636', color: '#fff', borderRadius: '8px', fontSize: '14px' },
              success: { style: { background: '#065f46', color: '#fff' } },
              error: { style: { background: '#991b1b', color: '#fff' } },
            }}
          />
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

