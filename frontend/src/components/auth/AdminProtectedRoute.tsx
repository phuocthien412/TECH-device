// src/components/auth/AdminProtectedRoute.tsx
// Version: 1.0 - Admin Role Protection
import React, { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { Spin } from 'antd';
import axiosClient from '../../api/axiosClient';
import Unauthorized from '../common/Unauthorized';

const AdminProtectedRoute: React.FC = () => {
    const [loading, setLoading] = useState(true);
    const [isAdmin, setIsAdmin] = useState(false);
    const [isLoggedIn, setIsLoggedIn] = useState(false);

    useEffect(() => {
        checkAdminAccess();
    }, []);

    const checkAdminAccess = async () => {
        try {
            const isLoggedInStorage = localStorage.getItem('isLoggedIn');
            if (!isLoggedInStorage) {
                setIsLoggedIn(false);
                setLoading(false);
                return;
            }

            setIsLoggedIn(true);

            // Try to access an admin-only endpoint to check role
            // This will throw 403 if user is not admin
            await axiosClient.get('/admin/stats');
            setIsAdmin(true);
        } catch (error: any) {
            if (error.response?.status === 403) {
                // User is logged in but not admin
                setIsAdmin(false);
            } else {
                // Other error, assume not logged in
                setIsLoggedIn(false);
            }
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                minHeight: '100vh',
                background: 'linear-gradient(135deg, #f0f2f5 0%, #e6f7ff 100%)'
            }}>
                <Spin size="large" tip="Checking permissions...">
                    <div style={{ padding: 50 }} />
                </Spin>
            </div>
        );
    }

    if (!isLoggedIn) {
        return <Navigate to="/login" replace />;
    }

    if (!isAdmin) {
        return <Unauthorized />;
    }

    return <Outlet />;
};

export default AdminProtectedRoute;