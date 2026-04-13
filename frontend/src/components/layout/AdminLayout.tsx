import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
    Bell,
    CheckCircle2,
    AlertTriangle,
    Info,
    HelpCircle,
    LogOut,
    Globe,
    Laptop,
    PanelLeftClose,
    PanelLeftOpen,
    Settings,
    User,
    Menu,
    Moon,
    Sun,
} from 'lucide-react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useNotify } from '../../hooks/useNotify';
import axiosClient, { resetAxiosAuthState } from '../../api/axiosClient';
import { useAppStore } from '../../store/useAppStore';
import { clearAppCaches, clearUserRole, getUserRole, rotateAuthSessionId, setPostLoginTarget } from '../../utils/auth';
import { notificationService, notificationStream } from '../../services/notificationService';
import { notificationApi, type Notification } from '../../api/notificationApi';
import { useNotificationStore } from '../../store/useNotificationStore';
import { useAsyncInit } from '../../hooks/useAsyncInit';
import { formatToVietnamTime } from '../../utils/timeZoneUtils';

interface NotificationItem {
    id: string;
    type: 'success' | 'error' | 'warning' | 'info';
    title: string;
    message: string;
    time: string;
    created_at?: string;
    module?: string;
    action?: string;
    target_id?: string | number;
    target_name?: string;
    metadata?: Notification['metadata'];
}
import { usePermissions } from '../../hooks/usePermissions';
import AppSidebar from './AppSidebar';
import AppBreadcrumb from './AppBreadcrumb';
import ScrollToTop from '../common/ScrollToTop';
import Button from '../ui/Button';
import Avatar from '../ui/Avatar';
import Switch from '../ui/Switch';
import Badge from '../ui/Badge';
import { useConfirmPopup } from '../common/ConfirmPopup';
import '../../styles/admin/admin-layout.css';

const AdminLayout: React.FC = () => {
    const [collapsed, setCollapsed] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [notificationDrawerOpen, setNotificationDrawerOpen] = useState(false);
    const [notifications, setNotifications] = useState<NotificationItem[]>([]);

    const [activeMenu, setActiveMenu] = useState<'notifications' | 'settings' | 'user' | null>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const notificationFetchingRef = useRef(false);
    const pingFetchingRef = useRef(false);

    const navigate = useNavigate();
    const location = useLocation();
    const { notify, contextHolder } = useNotify();
    const { confirm } = useConfirmPopup();
    const { t, i18n } = useTranslation();
    const { user, theme: appTheme, setTheme, language, setLanguage } = useAppStore();
    const unreadNotificationCount = useNotificationStore((state) => state.unreadNotificationCount);
    const startUnreadNotificationSync = useNotificationStore((state) => state.startUnreadNotificationSync);
    const stopUnreadNotificationSync = useNotificationStore((state) => state.stopUnreadNotificationSync);
    const refreshUnreadNotificationCount = useNotificationStore((state) => state.refreshUnreadNotificationCount);
    const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;
    const userRole = user?.role || getUserRole();

    const useBreakpoints = () => {
        const [state, setState] = useState({ md: false });

        useEffect(() => {
            const mdQuery = window.matchMedia('(min-width: 768px)');
            const update = () => setState({ md: mdQuery.matches });
            update();
            mdQuery.addEventListener?.('change', update);
            return () => mdQuery.removeEventListener?.('change', update);
        }, []);

        return state;
    };

    // Apply theme to DOM
    useEffect(() => {
        document.documentElement.setAttribute('data-theme', appTheme);
        if (appTheme === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }, [appTheme]);

    const screens = useBreakpoints();
    const isMobile = !screens.md;

    const { permissions, permissionsLoading, hasPermission, routePermissionRules } = usePermissions(userRole);

    const getImageUrl = (path?: string) => {
        if (!path || path.trim() === '') return '';
        if (path.startsWith('http')) return path;
        return `${FILE_BASE_URL}${path}`;
    };

    const handleLogout = useCallback(async () => {
        const finalizeLogout = (type: 'success' | 'warning', title: string, message: string) => {
            resetAxiosAuthState();
            useAppStore.getState().logout();
            localStorage.removeItem('isLoggedIn');
            clearUserRole();
            clearAppCaches();
            rotateAuthSessionId();
            setPostLoginTarget('/admin/dashboard');
            notify(type, title, message);
            // Use hard redirect to avoid stale guarded routes and suspended lazy trees.
            window.location.replace('/login');
        };

        try {
            await axiosClient.post('/auth/logout');
            finalizeLogout('success', t('common.success'), t('common.logout'));
        } catch {
            finalizeLogout('warning', t('common.warning', 'Warning'), t('common.logout_force_local', 'Network issue detected. You have been signed out locally.'));
        }
    }, [notify, t]);

    const handleLogoutConfirm = useCallback(() => {
        confirm({
            title: t('common.confirm', 'Confirm'),
            content: t('common.logout_confirm', 'Sign out now?'),
            onConfirm: handleLogout,
        });
    }, [confirm, handleLogout, t]);

    const changeLanguage = (lang: 'vi' | 'en') => {
        i18n.changeLanguage(lang);
        setLanguage(lang);
    };

    useEffect(() => {
        notificationService.checkFlash();
    }, []);

    const fetchNotifications = useCallback(async () => {
        if (notificationFetchingRef.current) return;
        notificationFetchingRef.current = true;
        try {
            const data = await notificationApi.getNotifications({ limit: 10, is_read: false });
            if (data && Array.isArray(data) && data.length > 0) {
                setNotifications(
                    data.map((notif: Notification) => ({
                        id: notif.id,
                        type: notif.type,
                        title: notif.title,
                        message: notif.message,
                        time: formatToVietnamTime(notif.created_at),
                        created_at: notif.created_at,
                        module: notif.module,
                        action: notif.action,
                        target_id: notif.target_id,
                        target_name: notif.target_name,
                        metadata: notif.metadata,
                    }))
                );
            } else {
                setNotifications([]);
            }
        } finally {
            notificationFetchingRef.current = false;
        }
    }, []);

    const toHeaderNotification = useCallback((notif: Notification): NotificationItem => ({
        id: notif.id,
        type: notif.type,
        title: notif.title,
        message: notif.message,
        time: formatToVietnamTime(notif.created_at),
        created_at: notif.created_at,
        module: notif.module,
        action: notif.action,
        target_id: notif.target_id,
        target_name: notif.target_name,
        metadata: notif.metadata,
    }), []);

    const refreshNotifications = useCallback(() => {
        fetchNotifications();
    }, [fetchNotifications]);

    useAsyncInit(async () => {
        refreshNotifications();
        startUnreadNotificationSync();
        notificationService.checkFlash();
    });

    useEffect(() => {
        let mounted = true;

        const unsubscribe = notificationStream.subscribe((payload) => {
            if (!mounted) return;
            setNotifications((prev) => {
                if (prev.some((n) => n.id === payload.id)) {
                    return prev;
                }
                return [toHeaderNotification(payload), ...prev].slice(0, 10);
            });
        });

        const handleFocus = () => refreshNotifications();
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                refreshNotifications();
            }
        };

        window.addEventListener('focus', handleFocus);
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            mounted = false;
            unsubscribe();
            stopUnreadNotificationSync();
            window.removeEventListener('focus', handleFocus);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [refreshNotifications, stopUnreadNotificationSync, toHeaderNotification]);

    useEffect(() => {
        let mounted = true;
        const ping = async () => {
            if (pingFetchingRef.current) return;
            pingFetchingRef.current = true;
            try {
                await axiosClient.get('/health/keep-alive');
            } catch (err) {
                if (mounted) {
                    console.warn('Keep-alive ping failed', err);
                }
            } finally {
                pingFetchingRef.current = false;
            }
        };
        const interval = setInterval(ping, 60_000);
        ping();
        return () => {
            mounted = false;
            clearInterval(interval);
        };
    }, []);

    useEffect(() => {
        if (permissions === null || permissionsLoading) return;
        if (!location.pathname.startsWith('/admin')) return;
        if (location.pathname === '/unauthorized') return;

        const rule = routePermissionRules.find((r) => r.pattern.test(location.pathname));
        if (!rule) return;

        const roleAllowed = !rule.roles || (userRole && rule.roles.includes(userRole as typeof rule.roles[number]));
        const permissionAllowed = !rule.permission || hasPermission(rule.permission);

        if (!roleAllowed || !permissionAllowed) {
            navigate('/unauthorized', { replace: true });
        }
    }, [hasPermission, location.pathname, navigate, permissions, permissionsLoading, routePermissionRules, userRole]);

    const resolveNotificationRoute = (notif: NotificationItem): string => {
        if (!notif.module) return '/admin/notifications';
        if (notif.module === 'devices') {
            if (notif.action !== 'delete' && notif.target_id) {
                return `/admin/srl/devices/${notif.target_id}`;
            }
            return '/admin/srl/devices';
        }
        if (notif.module === 'brands') return '/admin/cmp/brands';
        if (notif.module === 'categories') return '/admin/cmp/categories';
        if (notif.module === 'employees') return '/admin/hrm/employees';
        if (notif.module === 'prompts') return '/admin/settings/prompts';
        return '/admin/notifications';
    };

    const handleNotificationClick = async (notif: NotificationItem) => {
        try {
            // Mark as read in background
            await notificationApi.markAsRead(notif.id);
            // Optimistically remove from list
            setNotifications(prev => prev.filter(n => n.id !== notif.id));
            // Update count
            void refreshUnreadNotificationCount();
        } catch (error) {
            console.error('Failed to mark notification as read:', error);
        }

        // Navigation logic
        const route = resolveNotificationRoute(notif);
        if (route !== location.pathname) {
            setActiveMenu(null);
            setNotificationDrawerOpen(false);
            navigate(route);
        }
    };

    const getNotificationContent = (notif: NotificationItem) => {
        if (notif.metadata?.title_translation_key && i18n.exists(notif.metadata.title_translation_key)) {
            const title = t(notif.metadata.title_translation_key, notif.metadata.title_translation_params);
            const baseMessage = notif.metadata.translation_key && i18n.exists(notif.metadata.translation_key)
                ? t(notif.metadata.translation_key, notif.metadata.translation_params)
                : notif.message;

            const firstChange = Array.isArray(notif.metadata.changes) ? notif.metadata.changes[0] : undefined;
            const detail = firstChange
                ? ` ${firstChange.field}: ${firstChange.from ?? '-'} -> ${firstChange.to ?? '-'}`
                : '';

            return { title, message: `${baseMessage}${detail}`.trim() };
        }

        if (notif.module && notif.action) {
            const resourceKey = `admin.notifications.module_${notif.module}`;
            const actionKeyTitle = `admin.notifications.crud.${notif.action}_title`;
            const actionKeyMsg = `admin.notifications.crud.${notif.action}_message`;

            if (i18n.exists(resourceKey) && i18n.exists(actionKeyTitle)) {
                const resourceName = t(resourceKey);
                const title = t(actionKeyTitle, { resource: resourceName });
                let message = t(actionKeyMsg, { resource: resourceName });

                if (notif.target_name) {
                    message = `${message} (${notif.target_name})`;
                }

                return { title, message };
            }
        }
        return { title: notif.title, message: notif.message };
    };

    const renderNotificationItems = () => {
        if (!notifications.length) {
            return <div className="admin-layout-empty">{t('admin.layout.no_notifications')}</div>;
        }
        return (
            <div className="admin-layout-notification-list">
                {notifications.map((notif) => {
                    const content = getNotificationContent(notif);
                    const timeDisplay = notif.created_at
                        ? formatToVietnamTime(notif.created_at)
                        : notif.time;

                    return (
                        <button
                            key={notif.id}
                            type="button"
                            className="admin-layout-notification-item"
                            onClick={() => handleNotificationClick(notif)}
                        >
                            <span className={`admin-layout-notification-icon ${notif.type}`}>
                                {notif.type === 'success' && <CheckCircle2 size={16} />}
                                {notif.type === 'error' && <AlertTriangle size={16} />}
                                {notif.type === 'warning' && <AlertTriangle size={16} />}
                                {notif.type === 'info' && <Info size={16} />}
                            </span>
                            <div>
                                <div className="admin-layout-notification-title">{content.title}</div>
                                <div className="admin-layout-notification-message">{content.message}</div>
                                <div className="admin-layout-notification-time">{timeDisplay}</div>
                            </div>
                        </button>
                    );
                })}
                <button
                    type="button"
                    className="admin-layout-notification-mark"
                    onClick={() => {
                        navigate('/admin/notifications');
                        setActiveMenu(null);
                        setNotificationDrawerOpen(false);
                    }}
                >
                    {t('admin.notifications.view_all', 'Xem tất cả thông báo')}
                </button>
            </div>
        );
    };

    const userMenuItems = useMemo(
        () => [
            { key: 'profile', label: t('common.profile'), icon: <User size={16} />, onClick: () => navigate('/admin/profile') },
            { key: 'client', label: t('common.client_view'), icon: <Laptop size={16} />, onClick: () => navigate('/client/dashboard') },
            { key: 'logout', label: t('common.logout'), icon: <LogOut size={16} />, onClick: handleLogoutConfirm, danger: true },
        ],
        [handleLogoutConfirm, navigate, t]
    );

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setActiveMenu(null);
            }
        };

        if (activeMenu) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [activeMenu]);

    return (
        <div className={`admin-layout ${isMobile ? 'is-mobile' : ''}`}>
            {contextHolder}
            <AppSidebar
                isMobile={isMobile}
                collapsed={collapsed}
                drawerOpen={drawerOpen}
                onCloseDrawer={() => setDrawerOpen(false)}
                selectedKey={location.pathname}
                t={(key: string, defaultValue?: string) => {
                    if (defaultValue !== undefined) {
                        return t(key, { defaultValue });
                    }
                    return t(key);
                }}
                userRole={userRole}
                hasPermission={hasPermission}
                onNavigate={(key) => {
                    navigate(key);
                    if (isMobile) setDrawerOpen(false);
                }}
            />
            <div className="admin-layout-main">
                <header className="admin-layout-header">
                    <Button
                        variant="text"
                        className="admin-layout-toggle"
                        onClick={() => {
                            if (isMobile) {
                                setDrawerOpen(!drawerOpen);
                            } else {
                                setCollapsed(!collapsed);
                            }
                        }}
                    >
                        {isMobile ? <Menu size={18} /> : collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
                    </Button>

                    <div className="admin-layout-actions" ref={menuRef}>
                        <Button
                            variant="text"
                            onClick={() => navigate('/admin/help')}
                            className="admin-layout-icon-button"
                            title={t('admin.layout.help.title')}
                        >
                            <HelpCircle size={18} />
                        </Button>

                        {isMobile ? (
                            <Badge count={unreadNotificationCount} className="admin-layout-badge">
                                <Button
                                    variant="text"
                                    className="admin-layout-icon-button"
                                    onClick={() => setNotificationDrawerOpen(true)}
                                >
                                    <Bell size={18} />
                                </Button>
                            </Badge>
                        ) : (
                            <div className="admin-layout-menu">
                                <Badge count={unreadNotificationCount} className="admin-layout-badge">
                                    <Button
                                        variant="text"
                                        className="admin-layout-icon-button"
                                        onClick={() => setActiveMenu(activeMenu === 'notifications' ? null : 'notifications')}
                                    >
                                        <Bell size={18} />
                                    </Button>
                                </Badge>
                                {activeMenu === 'notifications' && (
                                    <div className="admin-layout-dropdown">
                                        <div className="admin-layout-dropdown-title">{t('admin.notifications.title')}</div>
                                        {renderNotificationItems()}
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="admin-layout-menu">
                            <Button
                                variant="text"
                                className="admin-layout-icon-button"
                                onClick={() => setActiveMenu(activeMenu === 'settings' ? null : 'settings')}
                            >
                                <Settings size={18} />
                            </Button>
                            {activeMenu === 'settings' && (
                                <div className="admin-layout-dropdown">
                                    <div className="admin-layout-setting-row">
                                        <Globe size={16} />
                                        <span>{t('common.language')}</span>
                                        <div className="admin-layout-segment">
                                            <button
                                                type="button"
                                                className={`seg-item ${language === 'vi' ? 'is-active' : ''}`}
                                                onClick={() => changeLanguage('vi')}
                                                aria-label="Vietnamese"
                                            >
                                                VI
                                            </button>
                                            <button
                                                type="button"
                                                className={`seg-item ${language === 'en' ? 'is-active' : ''}`}
                                                onClick={() => changeLanguage('en')}
                                                aria-label="English"
                                            >
                                                EN
                                            </button>
                                        </div>
                                    </div>
                                    <div className="admin-layout-setting-row">
                                        {appTheme === 'dark' ? <Moon size={16} /> : <Sun size={16} />}
                                        <span>{t('common.theme')}</span>
                                        <Switch
                                            checked={appTheme === 'dark'}
                                            onChange={(checked) => setTheme(checked ? 'dark' : 'light')}
                                        />
                                    </div>
                                    {/* TODO: báo cáo tổng hợp — tạm ẩn */}
                                    {/* <button
                                        type="button"
                                        className="admin-layout-setting-row admin-layout-setting-link"
                                        onClick={() => {
                                            setActiveMenu(null);
                                            navigate('/admin/settings/reports');
                                        }}
                                    >
                                        <BarChart3 size={16} />
                                        <span>{t('admin.reports.menu', 'Báo cáo tổng hợp')}</span>
                                    </button> */}
                                </div>
                            )}
                        </div>

                        <div className="admin-layout-menu">
                            <button
                                type="button"
                                className="admin-layout-avatar"
                                onClick={() => setActiveMenu(activeMenu === 'user' ? null : 'user')}
                            >
                                <Avatar
                                    src={user?.avatar && user.avatar.trim() ? getImageUrl(user.avatar) : undefined}
                                    fallback={(user?.full_name || user?.email || 'U').slice(0, 2).toUpperCase()}
                                    size={34}
                                />
                            </button>
                            {activeMenu === 'user' && (
                                <div className="admin-layout-dropdown">
                                    {userMenuItems.map((item) => (
                                        <button
                                            key={item.key}
                                            type="button"
                                            className={`admin-layout-menu-item ${item.danger ? 'is-danger' : ''}`}
                                            onClick={() => {
                                                item.onClick();
                                                setActiveMenu(null);
                                            }}
                                        >
                                            {item.icon}
                                            <span>{item.label}</span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </header>

                {isMobile && (
                    <div className={`admin-layout-drawer ${notificationDrawerOpen ? 'is-open' : ''}`}>
                        <div
                            className="admin-layout-drawer-overlay"
                            onClick={() => setNotificationDrawerOpen(false)}
                        />
                        <div className="admin-layout-drawer-panel">
                            <div className="admin-layout-drawer-header">
                                <h3>{t('admin.notifications.title')}</h3>
                                <Button
                                    variant="text"
                                    onClick={() => setNotificationDrawerOpen(false)}
                                >
                                    {t('common.close', 'Close')}
                                </Button>
                            </div>
                            {renderNotificationItems()}
                        </div>
                    </div>
                )}

                <main className="admin-layout-content">
                    <AppBreadcrumb />
                    <Outlet />
                </main>
            </div>
            <ScrollToTop />
        </div>
    );
};

export default AdminLayout;
