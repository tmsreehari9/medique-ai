import { lazy, Suspense } from 'react'
import WelcomeSplash from '@/components/ui/WelcomeSplash'
import ScrollFX from '@/components/ui/ScrollFX'
import BrowserAlerts from '@/components/layout/BrowserAlerts'
import { Route, Routes } from 'react-router-dom'
import Home from '@/pages/Home'
import Departments from '@/pages/Departments'
import ComingSoon from '@/pages/ComingSoon'
import Contact from '@/pages/Contact'
import { ProtectedRoute } from '@/features/authentication/ProtectedRoute'

const Login = lazy(() => import('@/features/authentication/LoginPage'))
const PasswordLogin = lazy(() => import('@/features/authentication/PasswordLoginPage'))
const Register = lazy(() => import('@/features/authentication/RegisterPage'))
const Forgot = lazy(() => import('@/features/authentication/PasswordResetPages').then((m) => ({ default: m.ForgotPasswordPage })))
const Reset = lazy(() => import('@/features/authentication/PasswordResetPages').then((m) => ({ default: m.ResetPasswordPage })))
const Doctors = lazy(() => import('@/features/doctors/DoctorsPage'))
const Booking = lazy(() => import('@/features/appointments/BookingPage'))
const AdminLayout = lazy(() => import('@/features/admin/AdminLayout'))
const AdminDepartments = lazy(() => import('@/features/admin/AdminDepartments'))
const AdminDoctors = lazy(() => import('@/features/admin/AdminDoctors'))
const AdminSettings = lazy(() => import('@/features/admin/AdminSettings'))
const AdminMonitor = lazy(() => import('@/features/admin/AdminMonitor'))
const AdminPatients = lazy(() => import('@/features/admin/AdminPatients'))
const AdminAppointments = lazy(() => import('@/features/admin/AdminAppointments'))
const QueueDisplay = lazy(() => import('@/features/queue/QueueDisplayPage'))
const QueueConsole = lazy(() => import('@/features/queue/QueueConsole'))
const Consultation = lazy(() => import('@/features/clinical/ConsultationPage'))
const Portal = lazy(() => import('@/features/patients/PortalPage'))
const Lab = lazy(() => import('@/features/clinical/LabPage'))
const Pharmacy = lazy(() => import('@/features/clinical/PharmacyPage'))
const Billing = lazy(() => import('@/features/clinical/BillingPage'))
const Admissions = lazy(() => import('@/features/clinical/AdmissionsPage'))
const Operations = lazy(() => import('@/features/clinical/OperationsPage'))
const StaffOps = lazy(() => import('@/features/clinical/StaffOpsPage'))
const Notifications = lazy(() => import('@/features/clinical/NotificationsPage'))
const Analytics = lazy(() => import('@/features/clinical/AnalyticsPage'))
const Insights = lazy(() => import('@/features/clinical/InsightsPage'))
const Info = lazy(() => import('@/features/public/InfoPage'))
const Hub = lazy(() => import('@/features/clinical/HubPage'))
const Nursing = lazy(() => import('@/features/clinical/NursingPage'))
const Attendance = lazy(() => import('@/features/clinical/AttendancePage'))
const Purchasing = lazy(() => import('@/features/clinical/PurchasingPage'))
const Wards = lazy(() => import('@/features/clinical/WardsPage'))
const Documents = lazy(() => import('@/features/clinical/DocumentsPage'))
const Prescriptions = lazy(() => import('@/features/clinical/PrescriptionsPage'))
const Addenda = lazy(() => import('@/features/clinical/AddendaPage'))
const DoctorSelect = lazy(() => import('@/features/clinical/DoctorSelectPage'))
const LabCatalogue = lazy(() => import('@/features/clinical/LabCataloguePage'))
const MyRecords = lazy(() => import('@/features/clinical/MyRecordsPage'))

const soon: [string, string, string][] = [
  ['/emergency', 'Emergency services', 'a later phase'], ['/faq', 'FAQ', 'a later phase'],
  ['/privacy', 'Privacy policy', 'a later phase'], ['/terms', 'Terms and conditions', 'a later phase'], ['/careers', 'Careers', 'a later phase'],
]

export default function AppRoutes() {
  return (
    <Suspense fallback={<p className="p-10 text-mute" role="status">Loading…</p>}>
      <BrowserAlerts />
      <WelcomeSplash />
      <ScrollFX />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/departments" element={<Departments />} />
        <Route path="/login" element={<Login />} />
        <Route path="/login/password" element={<PasswordLogin />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<Forgot />} />
        <Route path="/reset-password" element={<Reset />} />
        <Route path="/portal" element={<ProtectedRoute allow={['patient']}><Portal /></ProtectedRoute>} />
        <Route path="/info/:slug" element={<Info />} />
        <Route path="/lab" element={<ProtectedRoute allow={['doctor', 'lab_technician', 'radiology_technician', 'radiologist']}><Lab /></ProtectedRoute>} />
        <Route path="/pharmacy" element={<ProtectedRoute allow={['pharmacist', 'super_admin']}><Pharmacy /></ProtectedRoute>} />
        <Route path="/billing" element={<ProtectedRoute allow={['accountant', 'super_admin']}><Billing /></ProtectedRoute>} />
        <Route path="/admissions" element={<ProtectedRoute allow={['doctor', 'nurse', 'receptionist', 'super_admin']}><Admissions /></ProtectedRoute>} />
        <Route path="/operations" element={<ProtectedRoute allow={['doctor', 'nurse', 'receptionist', 'lab_technician', 'super_admin']}><Operations /></ProtectedRoute>} />
        <Route path="/staff-ops" element={<ProtectedRoute allow={['inventory_manager', 'hr_manager', 'doctor', 'nurse', 'receptionist', 'pharmacist', 'lab_technician', 'accountant', 'super_admin']}><StaffOps /></ProtectedRoute>} />
        <Route path="/analytics" element={<ProtectedRoute allow={['super_admin']}><Analytics /></ProtectedRoute>} />
        <Route path="/insights" element={<ProtectedRoute allow={['super_admin', 'receptionist', 'doctor']}><Insights /></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
        <Route path="/hub" element={<ProtectedRoute><Hub /></ProtectedRoute>} />
        <Route path="/nursing" element={<ProtectedRoute allow={['nurse', 'doctor']}><Nursing /></ProtectedRoute>} />
        <Route path="/attendance" element={<ProtectedRoute><Attendance /></ProtectedRoute>} />
        <Route path="/purchasing" element={<ProtectedRoute allow={['inventory_manager', 'super_admin']}><Purchasing /></ProtectedRoute>} />
        <Route path="/wards" element={<ProtectedRoute allow={['ward_manager', 'hospital_admin', 'super_admin']}><Wards /></ProtectedRoute>} />
        <Route path="/documents" element={<ProtectedRoute><Documents /></ProtectedRoute>} />
        <Route path="/prescriptions" element={<ProtectedRoute allow={['pharmacist', 'super_admin']}><Prescriptions /></ProtectedRoute>} />
        <Route path="/addenda" element={<ProtectedRoute allow={['doctor']}><Addenda /></ProtectedRoute>} />
        <Route path="/doctor/select" element={<ProtectedRoute allow={['doctor']}><DoctorSelect /></ProtectedRoute>} />
        <Route path="/lab-catalogue" element={<ProtectedRoute allow={['hospital_admin', 'super_admin']}><LabCatalogue /></ProtectedRoute>} />
        <Route path="/my-records" element={<ProtectedRoute><MyRecords /></ProtectedRoute>} />
        <Route path="/queue" element={<QueueDisplay />} />
        <Route path="/reception" element={<ProtectedRoute allow={['receptionist', 'hospital_admin', 'super_admin']}><QueueConsole mode="reception" /></ProtectedRoute>} />
        <Route path="/doctor" element={<ProtectedRoute allow={['doctor']}><QueueConsole mode="doctor" /></ProtectedRoute>} />
        <Route path="/doctor/consultation/:tokenId" element={<ProtectedRoute allow={['doctor']}><Consultation /></ProtectedRoute>} />
        <Route path="/doctors" element={<Doctors />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/book" element={<ProtectedRoute allow={['patient']}><Booking /></ProtectedRoute>} />
        <Route path="/admin" element={<ProtectedRoute allow={['super_admin', 'hospital_admin']}><AdminLayout /></ProtectedRoute>}>
          <Route index element={<AdminMonitor />} />
          <Route path="monitor" element={<AdminMonitor />} />
          <Route path="departments" element={<AdminDepartments />} />
          <Route path="doctors" element={<AdminDoctors />} />
          <Route path="patients" element={<AdminPatients />} />
          <Route path="appointments" element={<AdminAppointments />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>
        {soon.map(([p, t, ph]) => <Route key={p} path={p} element={<ComingSoon title={t} phase={ph} />} />)}
        <Route path="*" element={<ComingSoon title="Page not found" phase="—" />} />
      </Routes>
    </Suspense>
  )
}
