import React, { useEffect, useState, } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import Unauthorized from '../common/Unauthorized';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { ShieldCheck } from 'lucide-react';
import { usePermissions } from '../../hooks/usePermissions';
import type { PermissionKey } from '../../types/admin';

const ADMIN_PORTAL_ENTRY_PERMISSIONS: PermissionKey[] = [
    'configs.manage',
    'users.manage',
    'devices.manage',
    'devices.expiring.manage',
    'cmp.devices.manage',
    'customers.manage',
    'brands.manage',
    'categories.manage',
    'service.calendar.manage',
    'employees.manage',
    'departments.manage',
    'roles.manage',
    'prompts.manage',
    'smtp.manage',
    'expiry.email.manage',
    'maintenance.manage',
    'settings.export',
    'configs.notifications.test',
];

const AdminProtectedRoute: React.FC = () => {
    const [loading, setLoading] = useState(true);
    const [isAdmin, setIsAdmin] = useState(false);
    const [isLoggedIn, setIsLoggedIn] = useState(false);
    const userRole = localStorage.getItem('userRole');
    const { permissionsLoading, hasPermission } = usePermissions(userRole);
    useConfirmPopup();

    useEffect(() => {
        const checkAdminAccess = () => {
        setLoading(true);
        try {
            const isLoggedInStorage = localStorage.getItem('isLoggedIn') === 'true';

            if (!isLoggedInStorage) {
                setIsLoggedIn(false);
                setIsAdmin(false);
            } else if (permissionsLoading) {
                return;
            } else {
                setIsLoggedIn(true);
                const canEnterAdminPortal = ADMIN_PORTAL_ENTRY_PERMISSIONS.some((permission) => hasPermission(permission));
                setIsAdmin(canEnterAdminPortal);
            }
        } catch (error) {
            console.error('Portal access verification error', error);
            setIsLoggedIn(false);
        } finally {
            setLoading(false);
        }
    };

        checkAdminAccess();
    }, [hasPermission, permissionsLoading, userRole]);

    if (loading) {
        return (
            <div style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                minHeight: '100vh',
                background: 'linear-gradient(135deg, #f0f2f5 0%, #e6f7ff 100%)',
                fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
            }}>
                <div style={{
                    background: 'rgba(255, 255, 255, 0.6)',
                    backdropFilter: 'blur(20px)',
                    padding: '48px',
                    borderRadius: '24px',
                    boxShadow: '0 20px 50px rgba(0, 0, 0, 0.05)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '24px',
                    border: '1px solid rgba(255, 255, 255, 0.3)'
                }}>
                    <div style={{ position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                        <div style={{
                            width: '64px',
                            height: '64px',
                            borderRadius: '50%',
                            border: '3px solid rgba(24, 144, 255, 0.1)',
                            borderTopColor: '#1890ff',
                            animation: 'spin 1s linear infinite'
                        }} />
                        <ShieldCheck
                            size={32}
                            color="#1890ff"
                            style={{ position: 'absolute' }}
                        />
                    </div>
                    <div style={{ textAlign: 'center' }}>
                        <h3 style={{
                            color: '#1f1f1f',
                            margin: '0 0 8px 0',
                            fontSize: '20px',
                            fontWeight: 600,
                            letterSpacing: '-0.02em'
                        }}>
                            Verifying Access
                        </h3>
                        <p style={{
                            color: '#666',
                            margin: 0,
                            fontSize: '15px'
                        }}>
                            Checking administrative privileges...
                        </p>
                    </div>
                </div>
                <style>{`
                  @keyframes spin {
                      to { transform: rotate(360deg); }
                  }
                `}</style>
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
