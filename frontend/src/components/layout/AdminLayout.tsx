import React, { useState, useEffect, useCallback } from 'react';
import { Layout, Menu, Button, theme, Avatar, Dropdown, Switch, Space, Breadcrumb, Drawer, Grid, Badge, Typography } from 'antd';
import {
    MenuFoldOutlined,
    MenuUnfoldOutlined,
    UserOutlined,
    DashboardOutlined,
    LaptopOutlined,
    TeamOutlined,
    LogoutOutlined,
    GlobalOutlined,
    SettingOutlined,
    BellOutlined,
    QuestionCircleOutlined,
    CheckCircleOutlined,
    InfoCircleOutlined,
    ExclamationCircleOutlined,
    SafetyCertificateOutlined,
    AppstoreOutlined
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useNotify } from '../../hooks/useNotify';
import axiosClient from '../../api/axiosClient';
import { useAppStore } from '../../store/useAppStore';
import { clearUserRole, getUserRole, USER_ROLES } from '../../utils/auth';
import { notificationService } from '../../services/notificationService';
import { notificationApi } from '../../api/notificationApi';
const { Header, Sider, Content } = Layout;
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

    const getImageUrl = (path?: string) => {
        if (!path || path.trim() === '') return '';
        if (path.startsWith('http')) return path;
        return `${FILE_BASE_URL}${path}`;
    };

    // Menu Items
    const menuItems = [
        {
            key: '/admin/dashboard',
            icon: <DashboardOutlined />,
            label: t('common.dashboard'),
        },
        {
            key:'/admin/cmp/overview',
            icon: <AppstoreOutlined />,
            label: t('admin.overview.menu', 'Tổng quan'),
        },
        {
            key: '/admin/notifications',
            icon: <BellOutlined />,
            label: t('admin.notifications.title'),
        },
        /*
        {
            key: '/admin/users',
            icon: <UserOutlined />,
            label: t('common.users'),
        },
        */
        {
            key: '/admin/cmp/customers',
            icon: <UserOutlined />,
            label: t('common.customers'),
        },
        {
            key: 'cmp',
            icon: <LaptopOutlined />,
            label: t('common.cmp'),
            children: [
                { key: '/admin/cmp/devices', label: t('common.devices') },
                { key: '/admin/cmp/expiring', label: t('admin.expiring.menu') },
                { key: '/admin/cmp/brands', label: t('common.brands') },
                { key: '/admin/cmp/categories', label: t('common.categories') },
            ]
        },
        {
            key: '/admin/hrm/employees',
            icon: <TeamOutlined />,
            label: t('common.hrm'),
        },
        {
            key: '/admin/settings/roles',
            icon: <SafetyCertificateOutlined />,
            label: t('admin.role_permissions.title'),
        },
        {
            key: 'settings',
            icon: <SettingOutlined />,
            label: t('common.settings'),
            children: [
                { key: '/admin/settings/prompts', label: t('common.ai_prompts') },
            ]
        },
    ];

    const filteredMenuItems = menuItems
        .map((item) => {
            // Only show HRM and Role Permissions to ADMIN and MANAGER
            const isManagerOrAdmin = userRole === USER_ROLES.ADMIN || userRole === USER_ROLES.MANAGER;
            
            if (!isManagerOrAdmin && (item.key === '/admin/hrm/employees' || item.key === '/admin/settings/roles')) {
                return null;
            }
            
            if (userRole === USER_ROLES.STAFF) {
                if (item.key === '/admin/users' || item.key === 'settings') {
                    return null;
                }
                if (item.children) {
                    const children = item.children.filter((child) => child.key !== '/admin/settings/prompts');
                    return { ...item, children };
                }
            }
            return item;
        })
        .filter((item): item is (typeof menuItems)[number] => item !== null);

    // Xử lý Logout
    const handleLogout = async () => {
        try {
            await axiosClient.post('/auth/logout');
            clearUserRole(); // Clear user role on logout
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
            // console.log('Fetched notifications:', data); // Debug log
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

    // Fetch notifications on mount and set up polling (schedule fetch asynchronously to avoid
    // calling setState synchronously inside the effect body which can trigger cascading renders)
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
        }, 30000); // Poll every 30 seconds

        return () => {
            mounted = false;
            clearTimeout(initialTimer);
            clearInterval(interval);
        };
    }, [fetchNotifications, fetchUnreadCount]);

    // Keep-alive ping to maintain session and SSOT freshness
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
        const interval = setInterval(ping, 60_000); // every 60s
        ping();
        return () => {
            mounted = false;
            clearInterval(interval);
        };
    }, []);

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
            {!screens.md ? (
                <Drawer
                    placement="left"
                    onClose={() => setDrawerOpen(false)}
                    open={drawerOpen}
                    styles={{ body: { padding: 0 } }}
                >
                    <Menu
                        theme="light"
                        mode="inline"
                        defaultSelectedKeys={[location.pathname]}
                        defaultOpenKeys={['cmp']}
                        items={filteredMenuItems}
                        onClick={({ key }) => {
                            navigate(key);
                            setDrawerOpen(false);
                        }}
                    />
                </Drawer>
            ) : (
                <Sider trigger={null} collapsible collapsed={collapsed}>
                    <div style={{ height: 48, margin: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {collapsed ? (
                            <img src="/images/customer-logo.png" alt="NC" style={{ height: 28, objectFit: 'contain' }} />
                        ) : (
                            <img src="/images/customer-logo.png" alt="AITC" style={{ height: 36, objectFit: 'contain' }} />
                        )}
                    </div>
                    <Menu
                        theme="dark"
                        mode="inline"
                        defaultSelectedKeys={[location.pathname]}
                        defaultOpenKeys={['cmp']}
                        items={filteredMenuItems}
                        onClick={({ key }) => navigate(key)}
                    />
                </Sider>
            )}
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
                    <Breadcrumb
                        style={{ marginBottom: 16 }}
                        items={[
                            {
                                title: <Link to="/admin/dashboard">{t('admin.layout.breadcrumb.home')}</Link>,
                            },
                            ...location.pathname.split('/').filter(i => i && i !== 'admin').map((item, index, arr) => {
                                const url = `/admin/${arr.slice(0, index + 1).join('/')}`;
                                const isLast = index === arr.length - 1;

                                // Map path segments to translation keys
                                // Handle nested paths like hrm/employees, cmp/devices, settings/prompts
                                let breadcrumbKey = `admin.layout.breadcrumb.${item}`;

                                // Special handling for nested paths
                                if (index > 0) {
                                    const parent = arr[index - 1];
                                    if (parent === 'hrm' && item === 'employees') {
                                        breadcrumbKey = 'admin.layout.breadcrumb.employees';
                                    } else if (parent === 'cmp') {
                                        if (item === 'devices') {
                                            breadcrumbKey = 'admin.layout.breadcrumb.devices';
                                        } else if (item === 'brands') {
                                            breadcrumbKey = 'admin.layout.breadcrumb.brands';
                                        } else if (item === 'categories') {
                                            breadcrumbKey = 'admin.layout.breadcrumb.categories';
                                        } else if (item === 'manual') {
                                            breadcrumbKey = 'admin.layout.breadcrumb.manual_device';
                                        } else if (item === 'customers') {
                                            breadcrumbKey = 'admin.layout.breadcrumb.customers';
                                        }
                                    } else if (parent === 'settings' && item === 'prompts') {
                                        breadcrumbKey = 'admin.layout.breadcrumb.prompts';
                                    } else if (parent === 'settings' && item === 'roles') {
                                        breadcrumbKey = 'admin.layout.breadcrumb.roles';
                                    }
                                }

                                const breadcrumbLabel = t(breadcrumbKey) !== breadcrumbKey
                                    ? t(breadcrumbKey)
                                    : item.charAt(0).toUpperCase() + item.slice(1).replace(/_/g, ' ');

                                return {
                                    title: isLast ? (
                                        <span>{breadcrumbLabel}</span>
                                    ) : (
                                        <Link to={url}>{breadcrumbLabel}</Link>
                                    ),
                                };
                            }),
                        ]}
                    />
                    <Outlet />
                </Content>
            </Layout>
        </Layout>
    );
};

export default AdminLayout;
