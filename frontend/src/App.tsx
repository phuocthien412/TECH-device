// src/App.tsx
// Version: 1.3 - Admin Profile Route Added
import React, { Suspense, lazy } from 'react';
import { ConfigProvider, theme } from 'antd';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AdminLayout from './components/layout/AdminLayout';
import LoginPage from './modules/auth/LoginPage';
import RegisterPage from './modules/auth/RegisterPage';
// Lazy-loaded admin modules to reduce initial bundle size
const Dashboard = lazy(() => import('./modules/admin/Dashboard'));
const AdminProfile = lazy(() => import('./modules/admin/AdminProfile'));
// const UserList = lazy(() => import('./modules/admin/UserList'));
const HelpGuide = lazy(() => import('./modules/admin/HelpGuide'));
const NotificationList = lazy(() => import('./modules/admin/NotificationList'));
const PromptManager = lazy(() => import('./modules/admin/PromptManager'));
const RolePermissions = lazy(() => import('./modules/admin/RolePermissions'));
const EmployeeList = lazy(() => import('./modules/hrm/EmployeeList'));
const DeviceList = lazy(() => import('./modules/cmp/DeviceList'));
const DeviceDetail = lazy(() => import('./modules/cmp/DeviceDetail'));
const DeviceEdit = lazy(() => import('./modules/cmp/DeviceEdit'));
const BrandManager = lazy(() => import('./modules/cmp/BrandManager'));
const CategoryManager = lazy(() => import('./modules/cmp/CategoryManager'));
const CustomerInsights = lazy(() => import('./modules/cmp/CustomerInsights'));
const ManualDeviceForm = lazy(() => import('./modules/cmp/ManualDeviceForm'));
const ExpiringDevices = lazy(() => import('./modules/admin/ExpiringDevices'));
const AdminContractOverview = lazy(() => import('./modules/admin/AdminContractOverview'));
import { useAppStore } from './store/useAppStore';
import './i18n/config';

import ProtectedRoute from './components/auth/ProtectedRoute';
import AdminProtectedRoute from './components/auth/AdminProtectedRoute';
import ClientLayout from './components/layout/ClientLayout';
import ClientProductList from './modules/client/ClientProductList';
import ClientDeviceDetail from './modules/client/ClientDeviceDetail';
import ClientDashboard from './modules/client/ClientDashboard';
import ClientSearchPage from './modules/client/ClientSearchPage';
import ClientProfile from './modules/client/ClientProfile';
import ClientCustomerOverview from './modules/client/CustomerOverview';
import ClientContractOverview from './modules/client/ClientContractOverview';
import ClientExpiringProducts from './modules/client/ClientExpiringProducts';

import { premiumTheme } from './theme/themeConfig';
import NotFound from './components/common/NotFound';
import Unauthorized from './components/common/Unauthorized';

import { notificationService } from './services/notificationService';
import ManagerProtectedRoute from './components/auth/ManagerProtectedRoute';

const withSuspense = (element: React.ReactElement) => (
  <Suspense fallback={<div style={{ padding: 24 }}>Loading...</div>}>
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
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/" element={<Navigate to="/login" replace />} />

          {/* Client Routes (Protected) */}
          <Route element={<ProtectedRoute />}>
            <Route path="/client" element={<ClientLayout />}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<ClientDashboard />} />
              <Route path="overview" element={<ClientContractOverview />} />
              <Route path="search" element={<ClientSearchPage />} />
              <Route path="customers" element={<ClientCustomerOverview />} />
              <Route path="products" element={<ClientProductList />} />
              <Route path="products/:id" element={<ClientDeviceDetail />} />
              <Route path="expiring" element={<ClientExpiringProducts />} />
              <Route path="profile" element={<ClientProfile />} />
            </Route>
          </Route>

          {/* Admin Routes (Admin Role Protected) */}
          <Route element={<AdminProtectedRoute />}>
            <Route path="/admin" element={<AdminLayout />}>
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

              {/* Manager+ Modules */}
              <Route element={<ManagerProtectedRoute />}>
                {/* <Route path="users" element={withSuspense(<UserList />)} /> */}
                <Route path="hrm/employees" element={withSuspense(<EmployeeList />)} />

                {/* Admin Configs */}
                <Route path="settings/prompts" element={withSuspense(<PromptManager />)} />
                <Route path="settings/roles" element={withSuspense(<RolePermissions />)} />
              </Route>
            </Route>
          </Route>

          {/* Unauthorized Access Route */}
          <Route path="/unauthorized" element={<Unauthorized />} />

          {/* Catch-all Redirect */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
};

export default App;
