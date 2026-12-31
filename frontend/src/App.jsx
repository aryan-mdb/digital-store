import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import ProtectedRoute from './routes/ProtectedRoute'
import AdminRoute from './routes/AdminRoute'
import UserRoute from './routes/UserRoute'
import { NotifyPrompt } from './components/study/NotifyCard'
import PublicLayout from './layouts/PublicLayout'
import AdminLayout from './layouts/AdminLayout'
import UserDashboardLayout from './layouts/UserDashboardLayout'
import { BookPage, ChapterNotesPage, ClassesPage, ClassPage } from './pages/study/ClassPages'
import HomePage from './pages/public/HomePage'
import ProductsPage from './pages/public/ProductsPage'
import ProductDetailsPage from './pages/public/ProductDetailsPage'
import CategoriesPage from './pages/public/CategoriesPage'
import TrackOrderPage from './pages/public/TrackOrderPage'
import LoginPage from './pages/auth/LoginPage'
import RegisterPage from './pages/auth/RegisterPage'
import UserDashboardHome from './pages/user/UserDashboardHome'
import OrdersPage from './pages/user/OrdersPage'
import OrderDetailsPage from './pages/user/OrderDetailsPage'
import ProfilePage from './pages/user/ProfilePage'
import WalletPage from './pages/user/WalletPage'
import ReferralPage from './pages/user/ReferralPage'
import CheckoutPage from './pages/user/CheckoutPage'
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage'
import { ContactPage, InfoPage } from './pages/public/InfoPages'
import { LeaderboardPage, MyTestsPage, TestDetailPage, TestsPage } from './pages/study/TestsPages'
import AttemptPage from './pages/study/AttemptPage'
import { DoubtPage, DoubtsPage } from './pages/study/DoubtsPages'
import { CommunitiesPage, CommunityPage } from './pages/study/CommunityPages'
import { LibraryPage, ReaderPage, WishlistPage } from './pages/study/LibraryPages'
import AffairsPage from './pages/study/AffairsPage'
import UpdatesPage from './pages/study/UpdatesPage'
import MessagesPage from './pages/study/MessagesPage'
import CartPage from './pages/study/CartPage'
import { NotificationsPage, PlannerPage } from './pages/study/AccountPages'
import FullPageSpinner from './components/ui/FullPageSpinner'

// Staff pages load only when a staff member opens them.
const learn = (name) => lazy(() => import('./pages/study/LearnPages').then((m) => ({ default: m[name] })))
const LearnPage = learn('LearnPage')
const CoursePage = learn('CoursePage')
const LessonPage = learn('LessonPage')
const CoursePrintPage = learn('CoursePrintPage')
const syllabus = (name) => lazy(() => import('./pages/study/SyllabusPages').then((m) => ({ default: m[name] })))
const SyllabusPage = syllabus('SyllabusPage')
const SyllabusPrintPage = syllabus('SyllabusPrintPage')
const AddedLessonPage = learn('AddedLessonPage')
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'))
const AdminCategoriesPage = lazy(() => import('./pages/admin/AdminCategoriesPage'))
const AdminProductsPage = lazy(() => import('./pages/admin/AdminProductsPage'))
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPage'))
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage'))
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPage'))
const AiStudioPage = lazy(() => import('./pages/admin/AiStudioPage'))
const JobBannersPage = lazy(() => import('./pages/admin/JobBannersPage'))
const DailyDeskPage = lazy(() => import('./pages/admin/DailyDeskPage'))
const ExamsAdminPage = lazy(() => import('./pages/admin/ExamAdminPages').then((m) => ({ default: m.ExamsAdminPage })))
const QuestionsPage = lazy(() => import('./pages/admin/ExamAdminPages').then((m) => ({ default: m.QuestionsPage })))
const AuditPage = lazy(() => import('./pages/admin/StudyAdminPages').then((m) => ({ default: m.AuditPage })))
const CouponsPage = lazy(() => import('./pages/admin/StudyAdminPages').then((m) => ({ default: m.CouponsPage })))
const InboxPage = lazy(() => import('./pages/admin/StudyAdminPages').then((m) => ({ default: m.InboxPage })))
const ReportsPage = lazy(() => import('./pages/admin/StudyAdminPages').then((m) => ({ default: m.ReportsPage })))
const RevenuePage = lazy(() => import('./pages/admin/StudyAdminPages').then((m) => ({ default: m.RevenuePage })))

const INFO = ['about', 'faq', 'privacy', 'terms', 'refund-policy']

function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-2 px-4 text-center">
      <h1 className="text-3xl font-bold text-slate-900">404</h1>
      <p className="text-slate-500">This page doesn&apos;t exist.</p>
    </div>
  )
}

function App() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
    <NotifyPrompt />
    <Routes>
      <Route path="/learn/:course/print" element={<CoursePrintPage />} />
      <Route path="/syllabus/:exam/print" element={<SyllabusPrintPage />} />
      <Route element={<PublicLayout />}>
        <Route path="/learn" element={<LearnPage />} />
        <Route path="/learn/:course" element={<CoursePage />} />
        <Route path="/learn/:course/:lesson" element={<LessonPage />} />
        <Route path="/syllabus/:exam" element={<SyllabusPage />} />
        <Route path="/lessons/:slug" element={<AddedLessonPage />} />
        <Route path="/updates" element={<UpdatesPage />} />
        <Route path="/current-affairs" element={<AffairsPage />} />
        <Route path="/" element={<HomePage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/products/:slug" element={<ProductDetailsPage />} />
        <Route path="/categories" element={<CategoriesPage />} />
        <Route path="/classes" element={<ClassesPage />} />
        <Route path="/classes/:n" element={<ClassPage />} />
        <Route path="/classes/:n/notes/:subject" element={<ChapterNotesPage />} />
        <Route path="/books/:code" element={<BookPage />} />
        <Route path="/track" element={<TrackOrderPage />} />
        <Route path="/tests" element={<TestsPage />} />
        <Route path="/tests/:slug" element={<TestDetailPage />} />
        <Route path="/doubts" element={<DoubtsPage />} />
        <Route path="/doubts/:id" element={<DoubtPage />} />
        <Route path="/communities" element={<CommunitiesPage />} />
        <Route path="/communities/:slug" element={<CommunityPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/contact" element={<ContactPage />} />
        {INFO.map((name) => <Route key={name} path={`/${name}`} element={<InfoPage name={name} />} />)}
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route path="/attempts/:id" element={<AttemptPage />} />
        <Route element={<UserDashboardLayout />}>
          <Route path="/dashboard/messages/:id?" element={<MessagesPage />} />
          <Route path="/dashboard/notifications" element={<NotificationsPage />} />
        </Route>
        <Route element={<UserRoute />}>
          <Route element={<PublicLayout />}>
            <Route path="/checkout/:slug" element={<CheckoutPage />} />
          </Route>
          <Route element={<UserDashboardLayout />}>
            <Route path="/dashboard" element={<UserDashboardHome />} />
            <Route path="/dashboard/library" element={<LibraryPage />} />
            <Route path="/dashboard/library/:id" element={<ReaderPage />} />
            <Route path="/dashboard/tests" element={<MyTestsPage />} />
            <Route path="/dashboard/planner" element={<PlannerPage />} />
            <Route path="/dashboard/cart" element={<CartPage />} />
            <Route path="/dashboard/wishlist" element={<WishlistPage />} />
            <Route path="/dashboard/orders" element={<OrdersPage />} />
            <Route path="/dashboard/orders/:orderId" element={<OrderDetailsPage />} />
            <Route path="/dashboard/wallet" element={<WalletPage />} />
            <Route path="/dashboard/refer-earn" element={<ReferralPage />} />
            <Route path="/dashboard/profile" element={<ProfilePage />} />
          </Route>
        </Route>

        {[
          ['products.manage', '/admin/products', <AdminProductsPage key="p" />],
          ['exams.manage', '/admin/daily', <DailyDeskPage key="d" />],
          ['exams.manage', '/admin/questions', <QuestionsPage key="q" />],
          ['exams.manage', '/admin/exams', <ExamsAdminPage key="e" />],
          ['moderation.manage', '/admin/reports', <ReportsPage key="r" />],
        ].map(([need, path, element]) => (
          <Route key={path} element={<AdminRoute need={need} />}>
            <Route element={<AdminLayout />}><Route path={path} element={element} /></Route>
          </Route>
        ))}
        <Route element={<AdminRoute />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/admin/ai" element={<AiStudioPage />} />
            <Route path="/admin/banners" element={<JobBannersPage />} />
            <Route path="/admin/categories" element={<AdminCategoriesPage />} />
            <Route path="/admin/orders" element={<AdminOrdersPage />} />
            <Route path="/admin/users" element={<AdminUsersPage />} />
            <Route path="/admin/coupons" element={<CouponsPage />} />
            <Route path="/admin/revenue" element={<RevenuePage />} />
            <Route path="/admin/inbox" element={<InboxPage />} />
            <Route path="/admin/audit" element={<AuditPage />} />
            <Route path="/admin/settings" element={<AdminSettingsPage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
    </Suspense>
  )
}

export default App
