// src/components/guards/AdminRouteGuard.tsx
// Route guard to protect admin routes from client users

import React from 'react';
import { Navigate } from 'react-router-dom';
import { getUserRole, hasAdminAccess } from '../../utils/auth';

interface AdminRouteGuardProps {
    children: React.ReactNode;
}

const AdminRouteGuard: React.FC<AdminRouteGuardProps> = ({ children }) => {
    const userRole = getUserRole();
    
    // If no role found, redirect to login
    if (!userRole) {
        return <Navigate to="/login" replace />;
    }
    
    // If user doesn't have admin access (i.e., is a client), redirect to client dashboard
    if (!hasAdminAccess(userRole)) {
        return <Navigate to="/client/dashboard" replace />;
    }
    
    // User has admin access, render the protected component
    return <>{children}</>;
};

export default AdminRouteGuard;