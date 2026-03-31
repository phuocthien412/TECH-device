// src/App.tsx
// Version: 1.4 - Full Lazy Loading Implementation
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
const ManagerProtectedRoute = lazy(() => import('./components/auth/ManagerProtectedRoute'));

// Lazy load admin modules
const Dashboard = lazy(() => import('./modules/admin/Dashboard'));
const AdminProfile = lazy(() => import('./modules/admin/AdminProfile'));
const HelpGuide = lazy(() => import('./modules/admin/HelpGuide'));
const NotificationList = lazy(() => import('./modules/admin/NotificationList'));
const PromptManager = lazy(() => import('./modules/admin/PromptManager'));
const RolePermissions = lazy(() => import('./modules/admin/RolePermissions'));
const SystemReport = lazy(() => import('./modules/admin/SystemReport'));
const ExpiringDevices = lazy(() => import('./modules/admin/ExpiringDevices'));
const AdminContractOverview = lazy(() => import('./modules/admin/AdminContractOverview'));
const ServiceCalendar = lazy(() => import('./modules/admin/ServiceCalendar'));

// Lazy load CMP modules
const DeviceList = lazy(() => import('./modules/srl/DeviceList'));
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

const withSuspense = (element: React.ReactElement) => (
  <Suspense fallback={<LoadingFallback />}>
    {element}
  </Suspense>
);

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
        <Route path="/login" element={withSuspense(<LoginPage />)} />
        <Route path="/register" element={withSuspense(<RegisterPage />)} />
        <Route path="/lookup" element={withSuspense(<PublicLookupPage />)} />
        <Route path="/" element={<Navigate to="/login" replace />} />

        {/* Client Routes (Protected) */}
        <Route element={withSuspense(<ProtectedRoute />)}>
          <Route path="/client" element={withSuspense(<ClientLayout />)}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={withSuspense(<ClientDashboard />)} />
            <Route path="overview" element={withSuspense(<ClientContractOverview />)} />
            <Route path="search" element={withSuspense(<ClientSearchPage />)} />
            <Route path="customers" element={withSuspense(<ClientCustomerOverview />)} />
            <Route path="products" element={withSuspense(<ClientProductList />)} />
            <Route path="products/:id" element={withSuspense(<ClientDeviceDetail />)} />
            <Route path="cmp-products/:id" element={withSuspense(<ClientCmpDeviceDetail />)} />
            <Route path="expiring" element={withSuspense(<ClientExpiringProducts />)} />
            <Route path="profile" element={withSuspense(<ClientProfile />)} />
            <Route path="comparison" element={withSuspense(<ClientComparison />)} />
          </Route>
        </Route>

        {/* Admin Routes (Admin Role Protected) */}
        <Route element={withSuspense(<AdminProtectedRoute />)}>
          <Route path="/admin" element={withSuspense(<AdminLayout />)}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={withSuspense(<Dashboard />)} />
            <Route path="profile" element={withSuspense(<AdminProfile />)} />
            <Route path="help" element={withSuspense(<HelpGuide />)} />
            <Route path="notifications" element={withSuspense(<NotificationList />)} />

            {/* Module SRL (formerly CMP devices) */}
            <Route path="srl/devices" element={withSuspense(<DeviceList />)} />
            <Route path="srl/expiring" element={withSuspense(<ExpiringDevices />)} />
            <Route path="srl/devices/manual" element={withSuspense(<ManualDeviceForm />)} />
            <Route path="srl/devices/:id" element={withSuspense(<DeviceDetail />)} />
            <Route path="srl/devices/:id/edit" element={withSuspense(<DeviceEdit />)} />
            <Route path="srl/overview" element={withSuspense(<AdminContractOverview />)} />
            <Route path="cmp/brands" element={withSuspense(<BrandManager />)} />
            <Route path="cmp/categories" element={withSuspense(<CategoryManager />)} />
            <Route path="cmp/customers" element={withSuspense(<CustomerInsights />)} />
            <Route path="cmp/matrix" element={withSuspense(<ComparisonMatrix />)} />
            <Route path="cmp/devices" element={withSuspense(<CmpDeviceList />)} />
            <Route path="cmp/devices/:id" element={withSuspense(<CmpDeviceDetail />)} />
            <Route path="cmp/devices/:id/edit" element={withSuspense(<CmpDeviceEdit />)} />
            <Route path="calendar" element={withSuspense(<ServiceCalendar />)} />

            {/* Manager+ Modules */}
            <Route element={withSuspense(<ManagerProtectedRoute />)}>
              <Route path="hrm/employees" element={withSuspense(<EmployeeList />)} />
              <Route path="hrm/departments" element={withSuspense(<DepartmentList />)} />

              {/* Admin Configs */}
              <Route path="settings/prompts" element={withSuspense(<PromptManager />)} />
              <Route path="settings/roles" element={withSuspense(<RolePermissions />)} />
              <Route path="settings/reports" element={withSuspense(<SystemReport />)} />
            </Route>

            {/* Permission-based only (no role restriction) */}
            <Route path="settings/export" element={withSuspense(<ExportExcel />)} />
            <Route path="settings/backup" element={withSuspense(<DataBackup />)} />
          </Route>
        </Route>

        {/* Unauthorized Access Route */}
        <Route path="/unauthorized" element={withSuspense(<Unauthorized />)} />

        {/* Catch-all Redirect */}
        <Route path="*" element={withSuspense(<NotFound />)} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
