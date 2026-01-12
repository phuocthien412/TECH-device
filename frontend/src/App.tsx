// src/App.tsx
// Version: 1.4 - Full Lazy Loading Implementation
import React, { Suspense, lazy } from 'react';
import { ConfigProvider, theme, Spin } from 'antd';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAppStore } from './store/useAppStore';
import './i18n/config';
import './styles/ui.css';

import { premiumTheme } from './theme/themeConfig';
import { notificationService } from './services/notificationService';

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
const ExpiringDevices = lazy(() => import('./modules/admin/ExpiringDevices'));
const AdminContractOverview = lazy(() => import('./modules/admin/AdminContractOverview'));
const ServiceCalendar = lazy(() => import('./modules/admin/ServiceCalendar'));

// Lazy load CMP modules
const DeviceList = lazy(() => import('./modules/cmp/DeviceList'));
const DeviceDetail = lazy(() => import('./modules/cmp/DeviceDetail'));
const DeviceEdit = lazy(() => import('./modules/cmp/DeviceEdit'));
const BrandManager = lazy(() => import('./modules/cmp/BrandManager'));
const CategoryManager = lazy(() => import('./modules/cmp/CategoryManager'));
const CustomerInsights = lazy(() => import('./modules/cmp/CustomerInsights'));
const ManualDeviceForm = lazy(() => import('./modules/cmp/ManualDeviceForm'));

// Lazy load HRM modules
const EmployeeList = lazy(() => import('./modules/hrm/EmployeeList'));

// Lazy load client modules
const ClientProductList = lazy(() => import('./modules/client/ClientProductList'));
const ClientDeviceDetail = lazy(() => import('./modules/client/ClientDeviceDetail'));
const ClientDashboard = lazy(() => import('./modules/client/ClientDashboard'));
const ClientSearchPage = lazy(() => import('./modules/client/ClientSearchPage'));
const ClientProfile = lazy(() => import('./modules/client/ClientProfile'));
const ClientCustomerOverview = lazy(() => import('./modules/client/CustomerOverview'));
const ClientContractOverview = lazy(() => import('./modules/client/ClientContractOverview'));
const ClientExpiringProducts = lazy(() => import('./modules/client/ClientExpiringProducts'));

// Lazy load common pages
const NotFound = lazy(() => import('./components/common/NotFound'));
const Unauthorized = lazy(() => import('./components/common/Unauthorized'));

// Enhanced loading fallback
const LoadingFallback = () => (
  <div style={{ 
    display: 'flex', 
    justifyContent: 'center', 
    alignItems: 'center', 
    minHeight: '100vh',
    width: '100%'
  }}>
    <Spin size="large" tip="Loading...">
      <div style={{ padding: 24 }} />
    </Spin>
  </div>
);

const withSuspense = (element: React.ReactElement) => (
  <Suspense fallback={<LoadingFallback />}>
    {element}
  </Suspense>
);

const App: React.FC = () => {
  const { theme: appTheme } = useAppStore();

  React.useEffect(() => {
    notificationService.checkFlash();
  }, []);

  return (
    <ConfigProvider
      theme={{
        ...premiumTheme,
        algorithm: appTheme === 'dark' ? theme.darkAlgorithm : theme.defaultAlgorithm,
      }}
    >
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={withSuspense(<LoginPage />)} />
          <Route path="/register" element={withSuspense(<RegisterPage />)} />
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
              <Route path="expiring" element={withSuspense(<ClientExpiringProducts />)} />
              <Route path="profile" element={withSuspense(<ClientProfile />)} />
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

              {/* Module CMP */}
              <Route path="cmp/devices" element={withSuspense(<DeviceList />)} />
              <Route path="cmp/expiring" element={withSuspense(<ExpiringDevices />)} />
              <Route path="cmp/devices/manual" element={withSuspense(<ManualDeviceForm />)} />
              <Route path="cmp/devices/:id" element={withSuspense(<DeviceDetail />)} />
              <Route path="cmp/devices/:id/edit" element={withSuspense(<DeviceEdit />)} />
              <Route path="cmp/overview" element={withSuspense(<AdminContractOverview />)} />
              <Route path="cmp/brands" element={withSuspense(<BrandManager />)} />
              <Route path="cmp/categories" element={withSuspense(<CategoryManager />)} />
              <Route path="cmp/customers" element={withSuspense(<CustomerInsights />)} />
              <Route path="calendar" element={withSuspense(<ServiceCalendar />)} />

              {/* Manager+ Modules */}
              <Route element={withSuspense(<ManagerProtectedRoute />)}>
                <Route path="hrm/employees" element={withSuspense(<EmployeeList />)} />

                {/* Admin Configs */}
                <Route path="settings/prompts" element={withSuspense(<PromptManager />)} />
                <Route path="settings/roles" element={withSuspense(<RolePermissions />)} />
              </Route>
            </Route>
          </Route>

          {/* Unauthorized Access Route */}
          <Route path="/unauthorized" element={withSuspense(<Unauthorized />)} />

          {/* Catch-all Redirect */}
          <Route path="*" element={withSuspense(<NotFound />)} />
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
};

export default App;
