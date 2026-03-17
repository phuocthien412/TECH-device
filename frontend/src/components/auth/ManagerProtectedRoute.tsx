// src/components/auth/ManagerProtectedRoute.tsx
// Protects routes that require at least manager privileges
import React, { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import Unauthorized from '../common/Unauthorized';
import { USER_ROLES } from '../../utils/auth';
import type { User } from '../../types/auth';

interface MeResponse {
    success: boolean;
    data: User;
}

const ManagerProtectedRoute: React.FC = () => {
    const [loading, setLoading] = useState(true);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [hasAccess, setHasAccess] = useState(false);

    useEffect(() => {
        const verify = async () => {
            const isLoggedIn = localStorage.getItem('isLoggedIn');
            if (!isLoggedIn) {
                setLoading(false);
                return;
            }
            try {
                const res: MeResponse = await axiosClient.get('/users/me');
                const role = res?.data?.role;
                setIsAuthenticated(true);
                if (role === USER_ROLES.ADMIN || role === USER_ROLES.MANAGER) {
                    setHasAccess(true);
                }
            } catch {
                localStorage.removeItem('isLoggedIn');
                localStorage.removeItem('userRole');
            } finally {
                setLoading(false);
            }
        };
        verify();
    }, []);

    if (loading) {
        return (
            <div style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                minHeight: '100vh',
                background: 'linear-gradient(135deg, #f0f2f5 0%, #e6f7ff 100%)'
            }}>
                <div style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '50%',
                    border: '3px solid rgba(24, 144, 255, 0.1)',
                    borderTopColor: '#1890ff',
                    animation: 'spin 1s linear infinite'
                }} />
                <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </div>
        );
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    if (!hasAccess) {
        return <Unauthorized />;
    }

    return <Outlet />;
};

export default ManagerProtectedRoute;
