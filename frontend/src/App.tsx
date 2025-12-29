// src/App.tsx
// Version: 1.2 - Dynamic Theme & i18n
import React from 'react';
import { ConfigProvider, theme } from 'antd';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AdminLayout from './components/layout/AdminLayout';
import LoginPage from './modules/auth/LoginPage';
import RegisterPage from './modules/auth/RegisterPage';
import EmployeeList from './modules/hrm/EmployeeList';
import DeviceList from './modules/cmp/DeviceList';
import DeviceDetail from './modules/cmp/DeviceDetail';
import ComparisonMatrix from './modules/cmp/ComparisonMatrix';
import BrandManager from './modules/cmp/BrandManager';
import CategoryManager from './modules/cmp/CategoryManager';
import PromptManager from './modules/admin/PromptManager';
import Dashboard from './modules/admin/Dashboard';
import { useAppStore } from './store/useAppStore';
import './i18n/config';

import ProtectedRoute from './components/auth/ProtectedRoute';
import ClientLayout from './components/layout/ClientLayout';
import ClientProductList from './modules/client/ClientProductList';
import ClientDeviceDetail from './modules/client/ClientDeviceDetail';
import ClientComparison from './modules/client/ClientComparison';
import ClientDashboard from './modules/client/ClientDashboard';

import { premiumTheme } from './theme/themeConfig';
import NotFound from './components/common/NotFound';

import { notificationService } from './services/notificationService';

const App: React.FC = () => {
  const { theme: appTheme } = useAppStore();

  // Check for flash messages on mount and route changes (if we wrapped it in a component under Router)
  // Since App is outside Router, we can't use useLocation here easily without moving Router up.
  // But we can check on mount.
  React.useEffect(() => {
    notificationService.checkFlash();
  }, []);

  return (
    // ConfigProvider: Tùy chỉnh Theme Ant Design toàn cục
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
              <Route path="products" element={<ClientProductList />} />
              <Route path="products/:id" element={<ClientDeviceDetail />} />
              <Route path="compare" element={<ClientComparison />} />
            </Route>
          </Route>

          {/* Admin Routes (Protected) */}
          <Route element={<ProtectedRoute />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="dashboard" element={<Dashboard />} />

              {/* Module HRM */}
              <Route path="hrm/employees" element={<EmployeeList />} />

              {/* Module CMP */}
              <Route path="cmp/devices" element={<DeviceList />} />
              <Route path="cmp/devices/:id" element={<DeviceDetail />} />
              <Route path="cmp/compare" element={<ComparisonMatrix />} />
              <Route path="cmp/brands" element={<BrandManager />} />
              <Route path="cmp/categories" element={<CategoryManager />} />

              {/* Admin Configs */}
              <Route path="settings/prompts" element={<PromptManager />} />
            </Route>

            {/* Catch-all Redirect */}
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
};

export default App;
