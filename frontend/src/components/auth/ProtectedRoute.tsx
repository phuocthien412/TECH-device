import React, { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import { useAppStore } from '../../store/useAppStore';

const ProtectedRoute: React.FC = () => {
    const user = useAppStore(state => state.user);
    const login = useAppStore(state => state.login);
    const isAuthenticated = useAppStore(state => state.isAuthenticated);
    const setAuthenticated = useAppStore(state => state.setAuthenticated);
    const [loading, setLoading] = useState(!isAuthenticated);

    useEffect(() => {
        // If already authenticated in store, we can skip verification
        if (isAuthenticated && user) {
            setLoading(false);
            return;
        }

        const verify = async () => {
            const isLoggedIn = localStorage.getItem('isLoggedIn');
            if (!isLoggedIn) {
                setLoading(false);
                setAuthenticated(false);
                return;
            }
            try {
                const response = await axiosClient.get('/users/me');
                const userData = (response as any).data;
                login(userData);
            } catch {
                localStorage.removeItem('isLoggedIn');
                localStorage.removeItem('userRole');
                setAuthenticated(false);
            } finally {
                setLoading(false);
            }
        };
        verify();
    }, [isAuthenticated, user, login, setAuthenticated]);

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

    return <Outlet />;
};

export default ProtectedRoute;
