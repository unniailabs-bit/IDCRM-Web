import React, { useState, useEffect, lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Building2,
  GraduationCap,
  CreditCard,
  Receipt,
  Settings,
  LayoutDashboard,
  Users,
  FormInput,
  CreditCard as PaymentIcon,
  CheckSquare,
  FileUp,
  FileText,
  Bell,
  Banknote,
  CalendarDays,
  Calendar,
  MessageSquare,
  ClipboardList,
  Key,
} from 'lucide-react';

import { useAuth } from '../hooks/useAuth';
import { UserRole } from './routeConfig';
import { DashboardRedirector } from './DashboardRedirector';

import { AuthLayout } from '../layouts/AuthLayout';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { LoginPage as Login } from '../pages/Login';

// QA-050: pages load on demand, so the login and public parent pages no longer download every console
const AdminDashboard = lazy(() =>
  import('../components/roles/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const TrustManagement = lazy(() =>
  import('../components/roles/admin/TrustManagement').then((m) => ({ default: m.TrustManagement }))
);
const TrustDetail = lazy(() =>
  import('../components/roles/admin/TrustDetail').then((m) => ({ default: m.TrustDetail }))
);
const AdminSchoolManagement = lazy(() =>
  import('../components/roles/admin/SchoolManagement').then((m) => ({ default: m.SchoolManagement }))
);
const CreateSchool = lazy(() =>
  import('../components/roles/admin/CreateSchool').then((m) => ({ default: m.CreateSchool }))
);
const AdminEditSchool = lazy(() =>
  import('../components/roles/admin/EditSchool').then((m) => ({ default: m.EditSchool }))
);
const AdminSchoolDetail = lazy(() =>
  import('../components/roles/admin/SchoolDetail').then((m) => ({ default: m.SchoolDetail }))
);
const AdminSchoolClassManagement = lazy(() =>
  import('../components/roles/admin/AdminSchoolClassManagement').then((m) => ({ default: m.AdminSchoolClassManagement }))
);
const AdminSchoolTeacherManagement = lazy(() =>
  import('../components/roles/admin/AdminSchoolTeacherManagement').then((m) => ({ default: m.AdminSchoolTeacherManagement }))
);
const CreateTrust = lazy(() =>
  import('../components/roles/admin/CreateTrust').then((m) => ({ default: m.CreateTrust }))
);
const CreditManagement = lazy(() =>
  import('../components/roles/admin/CreditManagement').then((m) => ({ default: m.CreditManagement }))
);
const CreditRequests = lazy(() =>
  import('../components/roles/admin/CreditRequests').then((m) => ({ default: m.CreditRequests }))
);
const BillingReports = lazy(() =>
  import('../components/roles/admin/BillingReports').then((m) => ({ default: m.BillingReports }))
);
const PaymentGateway = lazy(() =>
  import('../components/roles/admin/PaymentGateway').then((m) => ({ default: m.PaymentGateway }))
);
const PlatformSettings = lazy(() =>
  import('../components/roles/admin/PlatformSettings').then((m) => ({ default: m.PlatformSettings }))
);
const ApprovalQueue = lazy(() =>
  import('../components/roles/admin/ApprovalQueue').then((m) => ({ default: m.ApprovalQueue }))
);
const TrustAdminDashboard = lazy(() =>
  import('../components/roles/trust-admin/TrustAdminDashboard').then((m) => ({ default: m.TrustAdminDashboard }))
);
const TrustSchoolManagement = lazy(() =>
  import('../components/roles/trust-admin/SchoolManagement').then((m) => ({ default: m.SchoolManagement }))
);
const TrustBilling = lazy(() =>
  import('../components/roles/trust-admin/TrustBilling').then((m) => ({ default: m.TrustBilling }))
);
const CreditAllocation = lazy(() =>
  import('../components/roles/trust-admin/CreditAllocation').then((m) => ({ default: m.CreditAllocation }))
);
const CreditTracking = lazy(() =>
  import('../components/roles/trust-admin/CreditTracking').then((m) => ({ default: m.CreditTracking }))
);
const ReportsAnalytics = lazy(() =>
  import('../components/roles/trust-admin/ReportsAnalytics').then((m) => ({ default: m.ReportsAnalytics }))
);
const SchoolAdminDashboard = lazy(() =>
  import('../components/roles/school-admin/SchoolAdminDashboard').then((m) => ({ default: m.SchoolAdminDashboard }))
);
const ClassManagement = lazy(() =>
  import('../components/roles/school-admin/ClassManagement').then((m) => ({ default: m.ClassManagement }))
);
const StudentManagement = lazy(() =>
  import('../components/roles/school-admin/StudentManagement').then((m) => ({ default: m.StudentManagement }))
);
const StudentDetail = lazy(() =>
  import('../components/roles/school-admin/StudentDetail').then((m) => ({ default: m.StudentDetail }))
);
const TeacherManagement = lazy(() =>
  import('../components/roles/school-admin/TeacherManagement').then((m) => ({ default: m.TeacherManagement }))
);
const TeacherDetail = lazy(() =>
  import('../components/roles/school-admin/TeacherDetail').then((m) => ({ default: m.TeacherDetail }))
);
const DigitalForms = lazy(() =>
  import('../components/roles/school-admin/DigitalForms').then((m) => ({ default: m.DigitalForms }))
);
const IDCardGallery = lazy(() =>
  import('../components/roles/school-admin/IdCardTemplate').then((m) => ({ default: m.IDCardGallery }))
);
const IDCardPreview = lazy(() =>
  import('../components/roles/school-admin/IdCardPreview').then((m) => ({ default: m.IDCardPreview }))
);
const StudentDataSheet = lazy(() => import('../components/roles/school-admin/StudentDataSheet'));
const IDCardManagement = lazy(() => import('../components/roles/school-admin/IDCardManagement'));
const SchoolSettings = lazy(() =>
  import('../components/roles/school-admin/SchoolSettings').then((m) => ({ default: m.SchoolSettings }))
);
const SchoolReports = lazy(() =>
  import('../components/roles/school-admin/SchoolReports').then((m) => ({ default: m.SchoolReports }))
);
const SchoolCredits = lazy(() =>
  import('../components/roles/school-admin/SchoolCredits').then((m) => ({ default: m.SchoolCredits }))
);
const Notifications = lazy(() =>
  import('../components/roles/school-admin/Notifications').then((m) => ({ default: m.Notifications }))
);
const StudentDataView = lazy(() => import('../components/roles/school-admin/StudentDataView'));
const StudentIdCard = lazy(() => import('../pages/StudentIdCard'));
const FeesModule = lazy(() =>
  import('../components/roles/school-admin/FeesModule').then((m) => ({ default: m.FeesModule }))
);
const HolidayCalendar = lazy(() =>
  import('../components/roles/school-admin/HolidayCalendar').then((m) => ({ default: m.HolidayCalendar }))
);
const AppointmentManagement = lazy(() =>
  import('../components/roles/school-admin/AppointmentManagement').then((m) => ({ default: m.AppointmentManagement }))
);
const AttendanceEditRequests = lazy(() =>
  import('../components/roles/school-admin/AttendanceEditRequests').then((m) => ({ default: m.AttendanceEditRequests }))
);
const ResetStudentPassword = lazy(() =>
  import('../components/roles/school-admin/ResetStudentPassword').then((m) => ({ default: m.ResetStudentPassword }))
);
const TeacherDashboard = lazy(() =>
  import('../components/roles/teacher/TeacherDashboard').then((m) => ({ default: m.TeacherDashboard }))
);
const MyClasses = lazy(() =>
  import('../components/roles/teacher/MyClasses').then((m) => ({ default: m.MyClasses }))
);
const AttendanceRegister = lazy(() =>
  import('../components/roles/teacher/AttendanceRegister').then((m) => ({ default: m.AttendanceRegister }))
);
const StudentForms = lazy(() =>
  import('../components/roles/teacher/StudentForms').then((m) => ({ default: m.StudentForms }))
);
const PendingApprovals = lazy(() =>
  import('../components/roles/teacher/PendingApprovals').then((m) => ({ default: m.PendingApprovals }))
);
const ImportStudents = lazy(() =>
  import('../components/roles/teacher/ImportStudent').then((m) => ({ default: m.ImportStudents }))
);
const TeacherImageUploadGrid = lazy(() =>
  import('../components/roles/teacher/TeacherImageUploadGrid').then((m) => ({ default: m.TeacherImageUploadGrid }))
);
const StudentList = lazy(() => import('../components/roles/teacher/StudentList'));
const ClassStudentList = lazy(() =>
  import('../components/roles/teacher/ClassStudentList').then((m) => ({ default: m.ClassStudentList }))
);
const EditorPage = lazy(() =>
  import('../components/roles/school-admin/pages/EditorPage').then((m) => ({ default: m.EditorPage }))
);
const TrustRegistration = lazy(() =>
  import('../components/roles/trust-admin/registration/TrustRegistration').then((m) => ({ default: m.TrustRegistration }))
);
const SchoolConfiguration = lazy(() =>
  import('../components/roles/trust-admin/registration/TrustRegistration1').then((m) => ({ default: m.SchoolConfiguration }))
);
const ReviewConfirm = lazy(() =>
  import('../components/roles/trust-admin/registration/TrustRegistration2').then((m) => ({ default: m.ReviewConfirm }))
);
const TrustConfirmation = lazy(() =>
  import('../components/roles/trust-admin/registration/TrustRegistration3').then((m) => ({ default: m.TrustConfirmation }))
);
const PublicFormPage = lazy(() =>
  import('../components/public/PublicFormPage').then((m) => ({ default: m.PublicFormPage }))
);
const VerifyStudent = lazy(() =>
  import('../components/public/VerifyStudent').then((m) => ({ default: m.VerifyStudent }))
);
const CreateSchoolTrustAdmin = lazy(() =>
  import('../components/roles/trust-admin/CreateSchool').then((m) => ({ default: m.CreateSchoolTrustAdmin }))
);
const EditSchool = lazy(() =>
  import('../components/roles/trust-admin/EditSchool').then((m) => ({ default: m.EditSchool }))
);
const TrustSchoolDetail = lazy(() =>
  import('../components/roles/trust-admin/SchoolDetail').then((m) => ({ default: m.TrustSchoolDetail }))
);
const TrustSchoolClassManagement = lazy(() =>
  import('../components/roles/trust-admin/TrustSchoolClassManagement').then((m) => ({ default: m.TrustSchoolClassManagement }))
);
const TrustSchoolTeacherManagement = lazy(() =>
  import('../components/roles/trust-admin/TrustSchoolTeacherManagement').then((m) => ({ default: m.TrustSchoolTeacherManagement }))
);
const TrustSchoolTeacherDetail = lazy(() =>
  import('../components/roles/trust-admin/TrustSchoolTeacherDetail').then((m) => ({ default: m.TrustSchoolTeacherDetail }))
);
const InquiryList = lazy(() =>
  import('../components/roles/admin/InquiryList').then((m) => ({ default: m.InquiryList }))
);
const StudentHelpdeskTickets = lazy(() =>
  import('../components/roles/school-admin/StudentHelpdeskTickets').then((m) => ({ default: m.StudentHelpdeskTickets }))
);

// Define MenuItem type
interface MenuItem {
  id: string;
  label: string;
  icon: React.ElementType;
  path: string;
}

// Helper function to get menu items based on role
const getMenuItems = (userRole: UserRole, t: any): MenuItem[] => {
  switch (userRole) {
    case 'platform-admin':
      return [
        { id: 'dashboard', label: t('menu.dashboard'), icon: LayoutDashboard, path: '/dashboard' },
        // { id: 'approvals', label: t('menu.approvals'), icon: CheckSquare, path: '/dashboard/approvals' },
        { id: 'trusts', label: t('menu.trusts'), icon: Building2, path: '/dashboard/trusts' },
        {
          id: 'schools',
          label: t('menu.schools'),
          icon: GraduationCap,
          path: '/dashboard/schools',
        },
        { id: 'credits', label: t('menu.credits'), icon: CreditCard, path: '/dashboard/credits' },
        {
          id: 'credit-requests',
          label: t('menu.credit-requests'),
          icon: FileText,
          path: '/dashboard/credit-requests',
        },
        // { id: 'billing', label: t('menu.billing'), icon: Receipt, path: '/dashboard/billing' },
        // {
        //   id: 'payments',
        //   label: t('menu.payments'),
        //   icon: PaymentIcon,
        //   path: '/dashboard/payments',
        // },
        {
          id: 'inquiries',
          label: t('menu.inquiries'),
          icon: MessageSquare,
          path: '/dashboard/inquiries',
        },
      ];
    case 'super-admin':
      return [
        {
          id: 'super-dashboard',
          label: t('menu.super-dashboard'),
          icon: LayoutDashboard,
          path: '/super-dashboard',
        },
        {
          id: 'super-schools',
          label: t('menu.super-schools'),
          icon: GraduationCap,
          path: '/super-dashboard/super-schools',
        },
        // {
        //   id: 'super-billing',
        //   label: t('menu.super-billing'),
        //   icon: Receipt,
        //   path: '/super-dashboard/super-billing',
        // },
        {
          id: 'super-allocation',
          label: t('menu.super-allocation'),
          icon: CreditCard,
          path: '/super-dashboard/super-allocation',
        },
        {
          id: 'super-credits',
          label: t('menu.super-credits'),
          icon: CreditCard,
          path: '/super-dashboard/super-credits',
        },
        // {
        //   id: 'super-reports',
        //   label: t('menu.super-reports'),
        //   icon: Receipt,
        //   path: '/super-dashboard/super-reports',
        // },
        // {
        //   id: 'trust-registration',
        //   label: t('menu.trust-registration'),
        //   icon: FormInput,
        //   path: '/super-dashboard/trust-registration',
        // },
      ];
    case 'school-admin':
      return [
        {
          id: 'school-dashboard',
          label: t('menu.school-dashboard'),
          icon: LayoutDashboard,
          path: '/school-dashboard',
        },
        {
          id: 'classes',
          label: t('menu.classes'),
          icon: Users,
          path: '/school-dashboard/classes',
        },
        {
          id: 'calendar',
          label: t('menu.calendar'),
          icon: CalendarDays,
          path: '/school-dashboard/calendar',
        },
        {
          id: 'students',
          label: t('menu.students'),
          icon: GraduationCap,
          path: '/school-dashboard/students',
        },
        {
          id: 'teachers',
          label: t('menu.teachers'),
          icon: Users,
          path: '/school-dashboard/teachers',
        },
        {
          id: 'digital-forms',
          label: t('menu.digital-forms'),
          icon: FormInput,
          path: '/school-dashboard/digital-forms',
        },
        {
          id: 'fees',
          label: t('menu.fees'),
          icon: Banknote,
          path: '/school-dashboard/fees',
        },
        {
          id: 'appointments',
          label: t('menu.appointments'),
          icon: Calendar,
          path: '/school-dashboard/appointments',
        },
        {
          id: 'student-tickets',
          label: t('menu.student-tickets'),
          icon: ClipboardList,
          path: '/school-dashboard/student-tickets',
        },
        // {
        //   id: 'school-credits',
        //   label: t('menu.school-credits'),
        //   icon: CreditCard,
        //   path: '/school-dashboard/school-credits',
        // },
        // {
        //   id: 'school-reports',
        //   label: t('menu.school-reports'),
        //   icon: FileText,
        //   path: '/school-dashboard/reports',
        // },
        {
          id: 'attendance-edit-requests',
          label: t('menu.attendance-edit-requests', 'Attendance Approvals'),
          icon: ClipboardList,
          path: '/school-dashboard/attendance-edit-requests',
        },
        {
          id: 'reset-password',
          label: 'Reset App Password',
          icon: Key,
          path: '/school-dashboard/reset-password',
        },
        {
          id: 'school-notifications',
          label: t('menu.school-notifications'),
          icon: Bell,
          path: '/school-dashboard/notifications',
        },
        {
          id: 'school-settings',
          label: t('menu.settings'),
          icon: Settings,
          path: '/school-dashboard/settings',
        },
      ];
    case 'teacher':
      return [
        {
          id: 'teacher-dashboard',
          label: t('menu.teacher-dashboard'),
          icon: LayoutDashboard,
          path: '/teacher-dashboard',
        },
        {
          id: 'my-classes',
          label: t('menu.my-classes'),
          icon: Users,
          path: '/teacher-dashboard/my-classes',
        },
        {
          id: 'attendance-register',
          label: t('menu.attendance-register', 'Attendance Register'),
          icon: CalendarDays,
          path: '/teacher-dashboard/attendance',
        },
        {
          id: 'student-forms',
          label: t('menu.student-forms'),
          icon: FormInput,
          path: '/teacher-dashboard/student-forms',
        },
        {
          id: 'approvals',
          label: t('menu.approvals'),
          icon: Receipt,
          path: '/teacher-dashboard/approvals',
        },
        {
          id: 'import-students',
          label: t('menu.import-students'),
          icon: FileUp,
          path: '/teacher-dashboard/importstudents',
        },
        {
          id: 'reset-password',
          label: 'Reset App Password',
          icon: Key,
          path: '/teacher-dashboard/reset-password',
        },
      ];
    default:
      return [];
  }
};

// QA-050: shown while a page's code downloads
const PageLoader = () => (
  <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-label="Loading">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-blue-600" />
  </div>
);

// ProtectedRoute component
const ProtectedRoute = ({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles: UserRole[];
}) => {
  const { isAuthenticated, userRole } = useAuth();

  // QA-047: no role means no access (previously a missing role allowed every console)
  if (!isAuthenticated || !userRole) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(userRole)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
};

export function AppRoutes() {
  const { userRole, login } = useAuth();
  const { t } = useTranslation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('/sw.js')
          .then((registration) => {
            console.log('SW registered:', registration);
          })
          .catch((error) => {
            console.log('SW registration failed:', error);
          });
      });
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setShowInstallPrompt(false);
    }
    setDeferredPrompt(null);
  };

  const handleDismissInstallPrompt = () => {
    setShowInstallPrompt(false);
  };

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route
          path="/login"
          element={
            <AuthLayout>
              <Login />
            </AuthLayout>
          }
        />

        <Route
          path="/"
          element={
            <ProtectedRoute
              allowedRoles={['platform-admin', 'super-admin', 'school-admin', 'teacher']}
            >
              <DashboardRedirector />
            </ProtectedRoute>
          }
        />

        <Route
          path="/dashboard/*"
          element={
            <ProtectedRoute allowedRoles={['platform-admin']}>
              <DashboardLayout
                menuItems={getMenuItems('platform-admin', t)}
                userRole={'platform-admin'}
                isMobileMenuOpen={isMobileMenuOpen}
                setIsMobileMenuOpen={setIsMobileMenuOpen}
                showInstallPrompt={showInstallPrompt}
                handleInstallClick={handleInstallClick}
                handleDismissInstallPrompt={handleDismissInstallPrompt}
              >
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route path="/" element={<AdminDashboard />} />
                  <Route path="/approvals" element={<ApprovalQueue />} />
                  <Route path="/trusts" element={<TrustManagement />} />
                  <Route path="/trusts/:id" element={<TrustDetail />} />
                  <Route path="/trusts/create-trust" element={<CreateTrust />} />
                  <Route path="/trusts/create-trust/:id" element={<CreateTrust />} />
                  <Route path="/schools" element={<AdminSchoolManagement />} />
                  <Route path="/schools/create-school" element={<CreateSchool />} />
                  <Route path="/schools/:id" element={<AdminSchoolDetail />} />
                  <Route path="/schools/edit-school/:id" element={<AdminEditSchool />} />
                  <Route path="/schools/:schoolId/classes" element={<AdminSchoolClassManagement />} />
                  <Route
                    path="/schools/:schoolId/teachers"
                    element={<AdminSchoolTeacherManagement />}
                  />
                  <Route path="/credits" element={<CreditManagement />} />
                  <Route path="/credit-requests" element={<CreditRequests />} />
                  <Route path="/billing" element={<BillingReports />} />
                  <Route path="/payments" element={<PaymentGateway />} />
                  <Route path="/settings" element={<PlatformSettings />} />
                  <Route path="/inquiries" element={<InquiryList />} />
                </Routes>
              </Suspense>
              </DashboardLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/super-dashboard/*"
          element={
            <ProtectedRoute allowedRoles={['super-admin']}>
              <DashboardLayout
                menuItems={getMenuItems('super-admin', t)}
                userRole={'super-admin'}
                isMobileMenuOpen={isMobileMenuOpen}
                setIsMobileMenuOpen={setIsMobileMenuOpen}
                showInstallPrompt={showInstallPrompt}
                handleInstallClick={handleInstallClick}
                handleDismissInstallPrompt={handleDismissInstallPrompt}
              >
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route path="/" element={<TrustAdminDashboard />} />
                  <Route path="/super-schools" element={<TrustSchoolManagement />} />
                  <Route path="/schools/:id" element={<TrustSchoolDetail />} />
                  <Route path="/super-billing" element={<TrustBilling />} />
                  <Route path="/super-allocation" element={<CreditAllocation />} />
                  <Route path="/super-credits" element={<CreditTracking />} />
                  <Route path="/super-reports" element={<ReportsAnalytics />} />
                  <Route path="/add-school" element={<CreateSchoolTrustAdmin />} />
                  <Route path="/edit-school/:id" element={<EditSchool />} />
                  <Route path="/schools/:schoolId/classes" element={<TrustSchoolClassManagement />} />
                  <Route
                    path="/schools/:schoolId/teachers"
                    element={<TrustSchoolTeacherManagement />}
                  />
                  <Route
                    path="/schools/:schoolId/teachers/:teacherId"
                    element={<TrustSchoolTeacherDetail />}
                  />
                  <Route path="/trust-registration" element={<TrustRegistration />} />
                  <Route path="/trust-registration/step1" element={<SchoolConfiguration />} />
                  <Route path="/trust-registration/review" element={<ReviewConfirm />} />
                  <Route path="/trust-registration/confirm" element={<TrustConfirmation />} />
                </Routes>
              </Suspense>
              </DashboardLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/school-dashboard/*"
          element={
            <ProtectedRoute allowedRoles={['school-admin']}>
              <DashboardLayout
                menuItems={getMenuItems('school-admin', t)}
                userRole={'school-admin'}
                isMobileMenuOpen={isMobileMenuOpen}
                setIsMobileMenuOpen={setIsMobileMenuOpen}
                showInstallPrompt={showInstallPrompt}
                handleInstallClick={handleInstallClick}
                handleDismissInstallPrompt={handleDismissInstallPrompt}
              >
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route path="/" element={<SchoolAdminDashboard />} />
                  <Route path="/classes" element={<ClassManagement />} />
                  <Route path="/students" element={<StudentManagement />} />
                  <Route path="/students/:studentId" element={<StudentDetail />} />
                  <Route path="/teachers" element={<TeacherManagement />} />
                  <Route path="/teachers/:teacherId" element={<TeacherDetail />} />
                  <Route path="/digital-forms" element={<DigitalForms />} />
                  <Route path="/calendar" element={<HolidayCalendar />} />
                  <Route path="/fees" element={<FeesModule />} />
                  <Route path="/appointments" element={<AppointmentManagement />} />
                  <Route path="/student-tickets" element={<StudentHelpdeskTickets />} />
                  {/* <Route path="/school-credits" element={<SchoolCredits />} />
                  <Route path="/reports" element={<SchoolReports />} /> */}
                  <Route path="/settings" element={<SchoolSettings />} />
                  <Route path="/notifications" element={<Notifications />} />
                  <Route path="/attendance-edit-requests" element={<AttendanceEditRequests />} />
                  <Route path="/reset-password" element={<ResetStudentPassword />} />
                  <Route path="/id-template" element={<IDCardGallery />} />
                  <Route path="/id-preview" element={<IDCardPreview />} />
                  <Route path="/id-editor" element={<EditorPage />} />
                  <Route path="/student-data-sheet" element={<StudentDataSheet />} />
                  <Route path="id-card-management" element={<IDCardManagement />} />
                  <Route path="/student-data-sheet/view" element={<StudentDataView />} />
                </Routes>
              </Suspense>
              </DashboardLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/teacher-dashboard/*"
          element={
            <ProtectedRoute allowedRoles={['teacher']}>
              <DashboardLayout
                menuItems={getMenuItems('teacher', t)}
                userRole={'teacher'}
                isMobileMenuOpen={isMobileMenuOpen}
                setIsMobileMenuOpen={setIsMobileMenuOpen}
                showInstallPrompt={showInstallPrompt}
                handleInstallClick={handleInstallClick}
                handleDismissInstallPrompt={handleDismissInstallPrompt}
              >
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route path="/" element={<TeacherDashboard />} />
                  <Route path="/my-classes" element={<MyClasses />} />
                  <Route path="/attendance" element={<AttendanceRegister />} />
                  <Route path="/class-students" element={<ClassStudentList />} />
                  <Route path="/student-forms" element={<StudentForms />} />
                  <Route path="/approvals" element={<PendingApprovals />} />
                  <Route path="/importstudents" element={<ImportStudents />} />
                  <Route path="/upload-images" element={<TeacherImageUploadGrid />} />
                  <Route path="/student-list" element={<StudentList />} />
                  <Route path="/reset-password" element={<ResetStudentPassword />} />
                </Routes>
              </Suspense>
              </DashboardLayout>
            </ProtectedRoute>
          }
        />

        {/* Public Routes - No Authentication Required */}
        {/* Student ID card page – scanned from QR on printed ID cards */}
        <Route path="/student-id/:id" element={<StudentIdCard />} />
        <Route path="/public-form/:token" element={<PublicFormPage />} />
        <Route path="/verify/:token" element={<VerifyStudent />} />

        <Route path="/unauthorized" element={<div>Unauthorized Access</div>} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Suspense>
  );
}
