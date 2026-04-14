// src/App.tsx
// Version: 1.5 - Pre-computed Suspense boundaries to avoid re-mount on parent re-render
import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import './i18n/config';
import './styles/ui.css';

import { notificationService } from './services/notificationService';
import Spinner from './components/ui/Spinner';
import { GlobalConfirmDialog } from './components/common/ConfirmPopup';
import { GlobalToast } from './components/common/Toast';

// Lazy load ALL route components - including auth pages
const LoginPage = lazy(() => import('./modules/auth/LoginPage'));
const RegisterPage = lazy(() => import('./modules/auth/RegisterPage'));

// Lazy load layouts
const AdminLayout = lazy(() => import('./components/layout/AdminLayout'));
const ClientLayout = lazy(() => import('./components/layout/ClientLayout'));

// Lazy load route guards
const ProtectedRoute = lazy(() => import('./components/auth/ProtectedRoute'));
const AdminProtectedRoute = lazy(() => import('./components/auth/AdminProtectedRoute'));

// Lazy load admin modules
const Dashboard = lazy(() => import('./modules/admin/Dashboard'));
const AdminProfile = lazy(() => import('./modules/admin/AdminProfile'));
const HelpGuide = lazy(() => import('./modules/admin/HelpGuide'));
const NotificationList = lazy(() => import('./modules/admin/NotificationList'));
const PromptManager = lazy(() => import('./modules/admin/PromptManager'));
const RolePermissions = lazy(() => import('./modules/admin/RolePermissions'));
const SystemReport = lazy(() => import('./modules/admin/SystemReport'));
const MaintenancePage = lazy(() => import('./modules/admin/MaintenancePage'));
const SMTPSettings = lazy(() => import('./modules/admin/email/SMTPSettings'));
const SendMail = lazy(() => import('./modules/admin/email/SendMail'));
const EmailHistory = lazy(() => import('./modules/admin/email/EmailHistory'));
const NotificationSettings = lazy(() => import('./modules/admin/email/NotificationSettings'));
const SchedulerTest = lazy(() => import('./modules/admin/email/SchedulerTest'));
const ExpiringDevices = lazy(() => import('./modules/admin/ExpiringDevices'));
const AdminContractOverview = lazy(() => import('./modules/admin/AdminContractOverview'));
const ServiceCalendar = lazy(() => import('./modules/admin/ServiceCalendar'));

// Lazy load CMP modules
const DeviceList = lazy(() => import('./modules/srl/SrlDeviceList'));
const DeviceDetail = lazy(() => import('./modules/srl/DeviceDetail'));
const DeviceEdit = lazy(() => import('./modules/srl/DeviceEdit'));
const BrandManager = lazy(() => import('./modules/cmp/BrandManager'));
const CategoryManager = lazy(() => import('./modules/cmp/CategoryManager'));
const CustomerInsights = lazy(() => import('./modules/cmp/CustomerInsights'));
const ManualDeviceForm = lazy(() => import('./modules/srl/ManualDeviceForm'));

// Lazy load HRM modules
const EmployeeList = lazy(() => import('./modules/hrm/EmployeeList'));
const DepartmentList = lazy(() => import('./modules/hrm/DepartmentList'));

// Lazy load client modules
const ClientProductList = lazy(() => import('./modules/client/ClientProductList'));
const ClientDeviceDetail = lazy(() => import('./modules/client/ClientDeviceDetail'));
const ClientCmpDeviceDetail = lazy(() => import('./modules/client/ClientCmpDeviceDetail'));
const ClientDashboard = lazy(() => import('./modules/client/ClientDashboard'));
const ClientSearchPage = lazy(() => import('./modules/client/ClientSearchPage'));
const ClientProfile = lazy(() => import('./modules/client/ClientProfile'));
const ClientCustomerOverview = lazy(() => import('./modules/client/CustomerOverview'));
const ClientContractOverview = lazy(() => import('./modules/client/ClientContractOverview'));
const ClientExpiringProducts = lazy(() => import('./modules/client/ClientExpiringProducts'));
const ClientComparison = lazy(() => import('./modules/client/ClientComparison'));
const ExportExcel = lazy(() => import('./modules/admin/ExportExcel'));

// Lazy load extra CMP modules
const ComparisonMatrix = lazy(() => import('./modules/cmp/ComparisonMatrix'));
const CmpDeviceList = lazy(() => import('./modules/cmp/CmpDeviceList'));
const CmpDeviceDetail = lazy(() => import('./modules/cmp/CmpDeviceDetail'));
const CmpDeviceEdit = lazy(() => import('./modules/cmp/CmpDeviceEdit'));
const DataBackup = lazy(() => import('./modules/admin/DataBackup'));

// Lazy load common pages
const NotFound = lazy(() => import('./components/common/NotFound'));
const Unauthorized = lazy(() => import('./components/common/Unauthorized'));
const ServiceUnavailable = lazy(() => import('./components/common/ServiceUnavailable'));

// Public pages (no auth required)
const PublicLookupPage = lazy(() => import('./modules/public/PublicLookupPage'));

// Enhanced loading fallback
const LoadingFallback = () => (
  <div style={{
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: '100vh',
    width: '100%'
  }}>
    <Spinner size={36} label="Loading..." />
  </div>
);

// Pre-compute all route elements so Suspense boundaries are stable across parent re-renders.
// Calling withSuspense() inside JSX would create a new element instance on every render,
// causing React to unmount/remount the entire lazy component on each parent re-render.
const s = (element: React.ReactElement) => (
  <Suspense fallback={<LoadingFallback />}>{element}</Suspense>
);

const R = {
  Login:               s(<LoginPage />),
  Register:            s(<RegisterPage />),
  Lookup:              s(<PublicLookupPage />),
  ProtectedRoute:      s(<ProtectedRoute />),
  AdminProtectedRoute: s(<AdminProtectedRoute />),
  ClientLayout:        s(<ClientLayout />),
  AdminLayout:         s(<AdminLayout />),
  // Client pages
  ClientDashboard:         s(<ClientDashboard />),
  ClientContractOverview:  s(<ClientContractOverview />),
  ClientSearchPage:        s(<ClientSearchPage />),
  ClientCustomerOverview:  s(<ClientCustomerOverview />),
  ClientProductList:       s(<ClientProductList />),
  ClientDeviceDetail:      s(<ClientDeviceDetail />),
  ClientCmpDeviceDetail:   s(<ClientCmpDeviceDetail />),
  ClientExpiringProducts:  s(<ClientExpiringProducts />),
  ClientProfile:           s(<ClientProfile />),
  ClientComparison:        s(<ClientComparison />),
  // Admin pages
  Dashboard:               s(<Dashboard />),
  AdminProfile:            s(<AdminProfile />),
  HelpGuide:               s(<HelpGuide />),
  NotificationList:        s(<NotificationList />),
  DeviceList:              s(<DeviceList />),
  ExpiringDevices:         s(<ExpiringDevices />),
  ManualDeviceForm:        s(<ManualDeviceForm />),
  DeviceDetail:            s(<DeviceDetail />),
  DeviceEdit:              s(<DeviceEdit />),
  AdminContractOverview:   s(<AdminContractOverview />),
  BrandManager:            s(<BrandManager />),
  CategoryManager:         s(<CategoryManager />),
  CustomerInsights:        s(<CustomerInsights />),
  ComparisonMatrix:        s(<ComparisonMatrix />),
  CmpDeviceList:           s(<CmpDeviceList />),
  CmpDeviceDetail:         s(<CmpDeviceDetail />),
  CmpDeviceEdit:           s(<CmpDeviceEdit />),
  ServiceCalendar:         s(<ServiceCalendar />),
  EmployeeList:            s(<EmployeeList />),
  DepartmentList:          s(<DepartmentList />),
  PromptManager:           s(<PromptManager />),
  RolePermissions:         s(<RolePermissions />),
  SystemReport:            s(<SystemReport />),
  MaintenancePage:         s(<MaintenancePage />),
  SMTPSettings:            s(<SMTPSettings />),
  SendMail:                s(<SendMail />),
  EmailHistory:            s(<EmailHistory />),
  NotificationSettings:    s(<NotificationSettings />),
  SchedulerTest:           s(<SchedulerTest />),
  ExportExcel:             s(<ExportExcel />),
  DataBackup:              s(<DataBackup />),
  // Utility pages
  Unauthorized:            s(<Unauthorized />),
  ServiceUnavailable:      s(<ServiceUnavailable />),
  NotFound:                s(<NotFound />),
};

const App: React.FC = () => {

  React.useEffect(() => {
    notificationService.checkFlash();
  }, []);

  return (
    <BrowserRouter>
      <GlobalToast />
      <GlobalConfirmDialog />
      <Routes>
        {/* Public Routes */}
        <Route path="/login"  element={R.Login} />
        <Route path="/register" element={R.Register} />
        <Route path="/lookup" element={R.Lookup} />
        <Route path="/" element={<Navigate to="/login" replace />} />

        {/* Client Routes (Protected) */}
        <Route element={R.ProtectedRoute}>
          <Route path="/client" element={R.ClientLayout}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard"    element={R.ClientDashboard} />
            <Route path="overview"     element={R.ClientContractOverview} />
            <Route path="search"       element={R.ClientSearchPage} />
            <Route path="customers"    element={R.ClientCustomerOverview} />
            <Route path="products"     element={R.ClientProductList} />
            <Route path="products/:id"      element={R.ClientDeviceDetail} />
            <Route path="cmp-products/:id"  element={R.ClientCmpDeviceDetail} />
            <Route path="expiring"     element={R.ClientExpiringProducts} />
            <Route path="profile"      element={R.ClientProfile} />
            <Route path="comparison"   element={R.ClientComparison} />
          </Route>
        </Route>

        {/* Admin Routes (Admin Role Protected) */}
        <Route element={R.AdminProtectedRoute}>
          <Route path="/admin" element={R.AdminLayout}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard"     element={R.Dashboard} />
            <Route path="profile"       element={R.AdminProfile} />
            <Route path="help"          element={R.HelpGuide} />
            <Route path="notifications" element={R.NotificationList} />

            {/* Module SRL */}
            <Route path="srl/devices"        element={R.DeviceList} />
            <Route path="srl/expiring"       element={R.ExpiringDevices} />
            <Route path="srl/devices/manual" element={R.ManualDeviceForm} />
            <Route path="srl/devices/:id"      element={R.DeviceDetail} />
            <Route path="srl/devices/:id/edit" element={R.DeviceEdit} />
            <Route path="srl/overview"       element={R.AdminContractOverview} />
            <Route path="cmp/brands"         element={R.BrandManager} />
            <Route path="cmp/categories"     element={R.CategoryManager} />
            <Route path="cmp/customers"      element={R.CustomerInsights} />
            <Route path="cmp/matrix"         element={R.ComparisonMatrix} />
            <Route path="cmp/devices"        element={R.CmpDeviceList} />
            <Route path="cmp/devices/:id"      element={R.CmpDeviceDetail} />
            <Route path="cmp/devices/:id/edit" element={R.CmpDeviceEdit} />
            <Route path="calendar"           element={R.ServiceCalendar} />

            {/* HRM */}
            <Route path="hrm/employees"   element={R.EmployeeList} />
            <Route path="hrm/departments" element={R.DepartmentList} />

            {/* Admin Configs */}
            <Route path="settings/prompts"      element={R.PromptManager} />
            <Route path="settings/roles"        element={R.RolePermissions} />
            <Route path="settings/reports"      element={R.SystemReport} />
            <Route path="settings/maintenance"  element={R.MaintenancePage} />
            <Route path="settings/smtp"         element={<Navigate to="/admin/email/smtp" replace />} />
            <Route path="settings/email"        element={<Navigate to="/admin/email" replace />} />
            <Route path="settings/email/smtp"   element={<Navigate to="/admin/email/smtp" replace />} />
            <Route path="settings/email/send"   element={<Navigate to="/admin/email/send" replace />} />
            <Route path="settings/email/test"   element={<Navigate to="/admin/email/test" replace />} />
            <Route path="email"                 element={<Navigate to="/admin/email/smtp" replace />} />
            <Route path="email/smtp"            element={R.SMTPSettings} />
            <Route path="email/send"            element={R.SendMail} />
            <Route path="email/history"         element={R.EmailHistory} />
            <Route path="email/settings"        element={R.NotificationSettings} />
            <Route path="email/test"            element={R.SchedulerTest} />
            <Route path="settings/export"       element={R.ExportExcel} />
            <Route path="settings/backup"       element={R.DataBackup} />
          </Route>
        </Route>

        {/* Utility Routes */}
        <Route path="/unauthorized" element={R.Unauthorized} />
        <Route path="/503"          element={R.ServiceUnavailable} />
        <Route path="*"             element={R.NotFound} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
