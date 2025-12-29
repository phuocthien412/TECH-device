// src/components/auth/ManagerProtectedRoute.tsx
// Protects routes that require at least manager privileges
import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import Unauthorized from '../common/Unauthorized';
import { getUserRole, USER_ROLES } from '../../utils/auth';

const ManagerProtectedRoute: React.FC = () => {
    const role = getUserRole();

    if (!role) {
        return <Navigate to="/login" replace />;
    }

    if (role !== USER_ROLES.ADMIN && role !== USER_ROLES.MANAGER) {
        return <Unauthorized />;
    }

    return <Outlet />;
};

export default ManagerProtectedRoute;
