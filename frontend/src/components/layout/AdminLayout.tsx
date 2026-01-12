import React, { useState, useEffect, useCallback } from 'react';
import { Layout, Button, theme, Avatar, Dropdown, Switch, Space, Drawer, Grid, Badge, Typography } from 'antd';
import {
    MenuFoldOutlined,
    MenuUnfoldOutlined,
    UserOutlined,
    LogoutOutlined,
    GlobalOutlined,
    SettingOutlined,
    BellOutlined,
    QuestionCircleOutlined,
    CheckCircleOutlined,
    InfoCircleOutlined,
    ExclamationCircleOutlined,
    LaptopOutlined,
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useNotify } from '../../hooks/useNotify';
import axiosClient from '../../api/axiosClient';
import { useAppStore } from '../../store/useAppStore';
import { clearUserRole, getUserRole } from '../../utils/auth';
import { notificationService } from '../../services/notificationService';
import { notificationApi } from '../../api/notificationApi';
import { usePermissions } from '../../hooks/usePermissions';
import AppSidebar from './AppSidebar';
import AppBreadcrumb from './AppBreadcrumb';
import ScrollToTop from '../common/ScrollToTop';
const { Header, Content } = Layout;
const { Text } = Typography;

const AdminLayout: React.FC = () => {
    const [collapsed, setCollapsed] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false); // mobile left menu drawer
    const [notificationDrawerOpen, setNotificationDrawerOpen] = useState(false);
    const [notifications, setNotifications] = useState<Array<{ id: string; type: 'success' | 'error' | 'warning' | 'info'; title: string; message: string; time: string }>>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const {
        token: { colorBgContainer, borderRadiusLG },
    } = theme.useToken();
    const screens = Grid.useBreakpoint();
    const isMobile = !screens.md;

    const navigate = useNavigate();
    const location = useLocation();
    const { notify, contextHolder } = useNotify();
    const { t, i18n } = useTranslation();
    const { user, theme: appTheme, setTheme, language, setLanguage } = useAppStore();
    const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;
    const userRole = user?.role || getUserRole();
    
    // Sử dụng hook usePermissions từ AppSidebar
    const { permissions, permissionsLoading, hasPermission, routePermissionRules } = usePermissions(userRole);

    const getImageUrl = (path?: string) => {
        if (!path || path.trim() === '') return '';
        if (path.startsWith('http')) return path;
        return `${FILE_BASE_URL}${path}`;
    };

    // Xử lý Logout
    const handleLogout = async () => {
        try {
            await axiosClient.post('/auth/logout');
            clearUserRole();
            notify('success', t('common.success'), t('common.logout'));
            setTimeout(() => navigate('/login'), 500);
        } catch {
            notify('error', t('common.error'));
        }
    };

    const userMenu = {
        items: [
            { key: 'profile', label: t('common.profile'), icon: <UserOutlined />, onClick: () => navigate('/admin/profile') },
            { key: 'client', label: t('common.client_view'), icon: <LaptopOutlined />, onClick: () => navigate('/client/dashboard') },
            { key: 'logout', label: t('common.logout'), icon: <LogoutOutlined />, onClick: handleLogout, danger: true },
        ],
    };

    const changeLanguage = (lang: 'vi' | 'en') => {
        i18n.changeLanguage(lang);
        setLanguage(lang);
    };

    // Check flash messages on mount
    useEffect(() => {
        notificationService.checkFlash();
    }, []);

    // Fetch notifications
    const fetchNotifications = useCallback(async () => {
        try {
            const data = await notificationApi.getNotifications({ limit: 10, is_read: false });
            if (data && Array.isArray(data) && data.length > 0) {
                setNotifications(
                    data.map((notif) => ({
                        id: notif.id,
                        type: notif.type,
                        title: notif.title,
                        message: notif.message,
                        time: new Date(notif.created_at).toLocaleString(),
                    }))
                );
            } else {
                setNotifications([]);
            }
        } catch (err) {
            console.error('Failed to fetch notifications:', err);
            setNotifications([]);
        }
    }, []);

    // Fetch unread count
    const fetchUnreadCount = useCallback(async () => {
        try {
            const count = await notificationApi.getUnreadCount();
            setUnreadCount(count);
        } catch (err) {
            console.error('Failed to fetch unread count:', err);
            setUnreadCount(0);
        }
    }, []);

    // Fetch notifications on mount and set up polling
    useEffect(() => {
        let mounted = true;
        const initialTimer = setTimeout(() => {
            if (mounted) {
                fetchNotifications();
                fetchUnreadCount();
            }
        }, 0);

        const interval = setInterval(() => {
            if (mounted) {
                fetchNotifications();
                fetchUnreadCount();
            }
        }, 30000);

        return () => {
            mounted = false;
            clearTimeout(initialTimer);
            clearInterval(interval);
        };
    }, [fetchNotifications, fetchUnreadCount]);

    // Keep-alive ping
    useEffect(() => {
        let mounted = true;
        const ping = async () => {
            try {
                await axiosClient.get('/health/keep-alive');
            } catch (err) {
                if (mounted) {
                    console.warn('Keep-alive ping failed', err);
                }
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

    // Notification menu handlers
    const handleNotificationClick = async (notificationId: string) => {
        try {
            await notificationApi.markAsRead(notificationId);
            fetchNotifications(); // Refresh list
            fetchUnreadCount(); // Refresh count
        } catch (error) {
            console.error('Failed to mark notification as read:', error);
        }
    };

    const handleMarkAllRead = async () => {
        try {
            await notificationApi.markAllAsRead();
            fetchNotifications();
            fetchUnreadCount();
        } catch (error) {
            console.error('Failed to mark all as read:', error);
        }
    };

    // Notification menu
    const notificationMenu = {
        items: notifications.length > 0 ? [
            ...notifications.map((notif) => ({
                key: notif.id,
                label: (
                    <div
                        style={{ padding: '8px 0', cursor: 'pointer' }}
                        onClick={() => handleNotificationClick(notif.id)}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                            {notif.type === 'success' && <CheckCircleOutlined style={{ color: '#52c41a' }} />}
                            {notif.type === 'error' && <ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />}
                            {notif.type === 'warning' && <ExclamationCircleOutlined style={{ color: '#faad14' }} />}
                            {notif.type === 'info' && <InfoCircleOutlined style={{ color: '#1890ff' }} />}
                            <Text strong>{notif.title}</Text>
                        </div>
                        <Text type="secondary" style={{ fontSize: 12 }}>{notif.message}</Text>
                        <div style={{ fontSize: 11, color: '#999', marginTop: 4 }}>{notif.time}</div>
                    </div>
                ),
            })),
            {
                key: 'mark-all-read',
                label: (
                    <div
                        style={{ padding: '8px 0', cursor: 'pointer', textAlign: 'center', borderTop: '1px solid #f0f0f0', marginTop: 8, paddingTop: 8 }}
                        onClick={handleMarkAllRead}
                    >
                        <Text type="secondary" style={{ fontSize: 12 }}>Mark all as read</Text>
                    </div>
                ),
            }
        ] : [{
            key: 'no-notifications',
            label: <Text type="secondary">{t('admin.layout.no_notifications')}</Text>,
            disabled: true,
        }],
    };

    const renderNotificationItems = () => {
        if (!notifications.length) {
            return <Text type="secondary">{t('admin.layout.no_notifications')}</Text>;
        }
        return (
            <Space orientation="vertical" style={{ width: '100%' }}>
                {notifications.map((notif) => (
                    <div
                        key={notif.id}
                        style={{ padding: '8px 0', cursor: 'pointer', borderBottom: '1px solid #f0f0f0' }}
                        onClick={() => handleNotificationClick(notif.id)}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                            {notif.type === 'success' && <CheckCircleOutlined style={{ color: '#52c41a' }} />}
                            {notif.type === 'error' && <ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />}
                            {notif.type === 'warning' && <ExclamationCircleOutlined style={{ color: '#faad14' }} />}
                            {notif.type === 'info' && <InfoCircleOutlined style={{ color: '#1890ff' }} />}
                            <Text strong>{notif.title}</Text>
                        </div>
                        <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>{notif.message}</Text>
                        <div style={{ fontSize: 11, color: '#999', marginTop: 4 }}>{notif.time}</div>
                    </div>
                ))}
                <Button type="link" onClick={handleMarkAllRead} block style={{ padding: 0 }}>
                    {t('admin.notifications.mark_all_read') || 'Mark all as read'}
                </Button>
            </Space>
        );
    };


    const settingsMenu = {
        items: [
            {
                key: 'lang',
                label: (
                    <Space>
                        <GlobalOutlined />
                        <span>{t('common.language')}</span>
                        <Switch
                            checkedChildren="EN"
                            unCheckedChildren="VI"
                            checked={language === 'en'}
                            onChange={(checked) => changeLanguage(checked ? 'en' : 'vi')}
                            onClick={(_, e) => e.stopPropagation()} // Prevent dropdown close
                        />
                    </Space>
                ),
            },
            {
                key: 'theme',
                label: (
                    <Space>
                        <SettingOutlined />
                        <span>{t('common.theme')}</span>
                        <Switch
                            checkedChildren={t('common.dark')}
                            unCheckedChildren={t('common.light')}
                            checked={appTheme === 'dark'}
                            onChange={(checked) => setTheme(checked ? 'dark' : 'light')}
                            onClick={(_, e) => e.stopPropagation()} // Prevent dropdown close
                        />
                    </Space>
                ),
            }
        ]
    };

    return (
        <Layout style={{ minHeight: '100vh' }}>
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
            <Layout>
                <Header style={{ padding: 0, background: colorBgContainer, display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingRight: isMobile ? 12 : 24, paddingLeft: isMobile ? 8 : 0 }}>
                    <Button
                        type="text"
                        icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                        onClick={() => {
                            if (isMobile) {
                                setDrawerOpen(!drawerOpen);
                            } else {
                                setCollapsed(!collapsed);
                            }
                        }}
                        style={{ fontSize: '16px', width: isMobile ? 48 : 64, height: isMobile ? 48 : 64 }}
                    />

                    <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 8 : 16 }}>
                        <Button
                            icon={<QuestionCircleOutlined />}
                            type="text"
                            onClick={() => navigate('/admin/help')}
                            title={t('admin.layout.help.title')}
                        />
                        {isMobile ? (
                            <Badge count={unreadCount} size="small">
                                <Button icon={<BellOutlined />} type="text" onClick={() => setNotificationDrawerOpen(true)} />
                            </Badge>
                        ) : (
                            <Dropdown menu={notificationMenu} trigger={['click']} placement="bottomRight">
                                <Badge count={unreadCount} size="small">
                                    <Button icon={<BellOutlined />} type="text" />
                                </Badge>
                            </Dropdown>
                        )}
                        <Dropdown menu={settingsMenu} trigger={['click']} placement="bottomRight">
                            <Button icon={<SettingOutlined />} type="text" />
                        </Dropdown>
                        <Dropdown menu={userMenu}>
                            <div style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
                                <Avatar
                                    src={user?.avatar && user.avatar.trim() ? getImageUrl(user.avatar) : undefined}
                                    icon={<UserOutlined />}
                                />
                            </div>
                        </Dropdown>
                    </div>
                </Header>
                <Drawer
                    placement="right"
                    size="default"
                    title={t('admin.notifications.title')}
                    open={notificationDrawerOpen}
                    onClose={() => setNotificationDrawerOpen(false)}
                    styles={{ body: { padding: 16 } }}
                >
                    {renderNotificationItems()}
                </Drawer>
                <Content
                    style={{
                        margin: '24px 16px',
                        padding: 24,
                        minHeight: 280,
                        background: colorBgContainer,
                        borderRadius: borderRadiusLG,
                    }}
                >
                    <AppBreadcrumb />
                    <Outlet />
                </Content>
            </Layout>
            <ScrollToTop />
        </Layout>
    );
};

export default AdminLayout;
