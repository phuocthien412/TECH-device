import React, { useState, useEffect } from 'react';
import { Layout, Menu, theme, Button, Space, Breadcrumb, Dropdown, Grid, Drawer, Typography, Tooltip, Badge } from 'antd';

const { Text } = Typography;
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import { LaptopOutlined, LogoutOutlined, SearchOutlined, GlobalOutlined, MenuOutlined, AppstoreOutlined, RocketOutlined, UserOutlined, ClockCircleOutlined, FileTextOutlined } from '@ant-design/icons';
import { TeamOutlined } from '@ant-design/icons';
import { SearchContext } from '../context/SearchContext';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../../store/useAppStore';
import { Switch } from 'antd';
import { getUserRole, clearUserRole } from '../../utils/auth';
import '../../styles/client-responsive.css';
import Footer from './Footer';
import SearchInput from '../common/SearchInput';
import { usePermissions } from '../../hooks/usePermissions';
import type { Device, ApiResponse } from '../../types/adminDevice';

const { Header, Content } = Layout;

const ClientLayout: React.FC = () => {
    const {
        token: { colorBgContainer, borderRadiusLG },
    } = theme.useToken();
    const navigate = useNavigate();
    const location = useLocation();
    const { notify } = useNotify();
    const [searchText, setSearchText] = useState('');
    const [mobileMenuVisible, setMobileMenuVisible] = useState(false);
    const [userRole] = useState(getUserRole());
    const { permissionsLoading, hasPermission } = usePermissions(userRole);
    const { t, i18n } = useTranslation();
    const { language, setLanguage } = useAppStore();
    const screens = Grid.useBreakpoint();
    const [expiringCount, setExpiringCount] = useState(0);
    const [expiringBadgeHidden, setExpiringBadgeHidden] = useState(false);

    const canSeeAdmin = !permissionsLoading && hasPermission('configs.manage');
    const canSeeExpiring = !permissionsLoading && hasPermission('client.expiring.view');
    const canSeeOverview = !permissionsLoading && hasPermission('client.overview.view');
    const canSeeProducts = !permissionsLoading && hasPermission('client.products.view');
    const canSeeCustomers = !permissionsLoading && hasPermission('client.customers.view');

    if (location.pathname === '/client/expiring' && !expiringBadgeHidden) {
        setExpiringBadgeHidden(true);
    }

    const handleLogout = async () => {
        try {
            await axiosClient.post('/auth/logout');
            localStorage.removeItem('isLoggedIn');
            clearUserRole(); // Clear user role on logout
            notify('success', t('client.layout.logout') + ' ' + t('common.success'));
            navigate('/login');
        } catch {
            notify('error', t('client.layout.logout') + ' ' + t('common.error'));
        }
    };

    const handleSearch = (value: string) => {
        const query = value.trim();
        if (query) {
            navigate(`/client/search?q=${encodeURIComponent(query)}`);
        } else {
            navigate('/client/search');
        }
    };

    const handleMenuClick = ({ key }: { key: string }) => {
        navigate(key);
        setMobileMenuVisible(false);
    };

    const changeLanguage = (lang: 'vi' | 'en') => {
        i18n.changeLanguage(lang);
        setLanguage(lang);
    };

    // Helper to calculate days remaining
    const getDaysRemaining = (endDateValue: string): number | null => {
        if (!endDateValue) return null;
        const parseDateSafe = (value: string): Date | null => {
            if (!value) return null;
            const iso = new Date(value);
            if (!Number.isNaN(iso.getTime())) return iso;
            const parts = value.split(/[/-]/).map((p) => Number(p));
            if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
                const [a, b, c] = parts;
                const day = a > 12 ? a : b;
                const month = a > 12 ? b : a;
                const year = c;
                const parsed = new Date(Date.UTC(year, month - 1, day));
                if (!Number.isNaN(parsed.getTime())) return parsed;
            }
            return null;
        };
        const end = parseDateSafe(endDateValue);
        if (!end) return null;
        const today = new Date();
        const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
        const diffMs = end.getTime() - todayUTC;
        return Math.floor(diffMs / (1000 * 60 * 60 * 24));
    };

    const getSpecValue = (record: Device, key: string): string => {
        const rawValue = record.specs?.[key];
        if (rawValue === null || rawValue === undefined) return '';
        if (typeof rawValue === 'string') return rawValue;
        if (typeof rawValue === 'number') return String(rawValue);
        if (Array.isArray(rawValue)) return rawValue.join(', ');
        return String(rawValue);
    };

    const fetchExpiringCount = async () => {
        try {
            // Fetch a sufficient number of devices to check for expiring ones
            const response = await axiosClient.get<ApiResponse<Device[]>>('/cmp/devices', {
                params: { skip: 0, limit: 1000 }
            });
            const apiResponse = response as unknown as ApiResponse<Device[]>;
            if (apiResponse.success && Array.isArray(apiResponse.data)) {
                const count = apiResponse.data.filter(device => {
                    const end = getSpecValue(device, 'End Date') || getSpecValue(device, 'end_date');
                    const days = getDaysRemaining(end);
                    // Check if expiring (e.g. <= 90 days) or expired (< 0)
                    // Assuming we want to notify for anything that would be in the "Expiring" list
                    return days !== null && days <= 90;
                }).length;
                setExpiringCount(count);
            }
        } catch (error) {
            console.error('Failed to fetch expiring count', error);
        }
    };

    useEffect(() => {
        if (!canSeeExpiring) return;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        fetchExpiringCount();
        const interval = setInterval(fetchExpiringCount, 60000 * 5); // Refresh every 5 mins
        return () => clearInterval(interval);
    }, [canSeeExpiring]);

    const languageMenu = {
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
                            onClick={(_, e) => e.stopPropagation()}
                        />
                    </Space>
                ),
            },
        ],
    };

    const menuItems = [
        {
            key: '/client/dashboard',
            label: t('client.layout.menu_dashboard'),
            icon: <AppstoreOutlined />,
        },
        ...(canSeeOverview ? [{
            key: '/client/overview',
            label: t('client.layout.menu_overview', 'Tổng quan'),
            icon: <FileTextOutlined />,
        }] : []),
        ...(canSeeProducts ? [{
            key: '/client/products',
            label: t('client.layout.menu_products'),
            icon: <LaptopOutlined />,
        }] : []),
        ...(canSeeCustomers ? [{
            key: '/client/customers',
            label: t('client.layout.menu_customers'),
            icon: <TeamOutlined />,
        }] : []),
        ...(canSeeExpiring ? [{
            key: '/client/expiring',
            label: (
                <Space>
                    {t('client.layout.menu_expiring', 'Sắp hết hạn')}
                    {expiringCount > 0 && !expiringBadgeHidden && <Badge dot color="red" />}
                </Space>
            ),
            icon: <ClockCircleOutlined />,
        }] : []),
        // {
        //     key: '/client/search',
        //     label: t('client.layout.menu_search'),
        //     icon: <SearchOutlined />,
        // },
        // // Profile link giữ ở header, không cần trong menu bên trái
    ];

    return (
        <SearchContext.Provider value={{ searchText, setSearchText }}>
            <Layout style={{ minHeight: '100vh' }}>
                <Header style={{
                    display: 'flex',
                    alignItems: 'center',
                    background: colorBgContainer,
                    padding: screens.xs ? '0 16px' : '0 24px',
                    boxShadow: '0 2px 8px #f0f1f2',
                    height: 64,
                    position: 'sticky',
                    top: 0,
                    zIndex: 1000
                }}>
                    <div className="demo-logo" style={{
                        marginRight: screens.md ? 48 : 16,
                        whiteSpace: 'nowrap',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                    }}>
                        <img
                            src="/images/customer-logo.png"
                            alt="Customer Logo"
                            style={{
                                height: screens.xs ? 32 : 40,
                                objectFit: 'contain'
                            }}
                        />
                    </div>

                    {/* Desktop Menu */}
                    {screens.lg && (
                        <Menu
                            theme="light"
                            mode="horizontal"
                            selectedKeys={[location.pathname]}
                            items={menuItems}
                            onClick={handleMenuClick}
                            style={{ flex: 1, borderBottom: 'none' }}
                        />
                    )}

                    {/* Search Input */}
                    {screens.md && (
                        <SearchInput
                            placeholder={t('client.layout.search_placeholder')}
                            prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
                            value={searchText}
                            onChange={setSearchText}
                            onSearch={handleSearch}
                            style={{
                                width: screens.lg ? 300 : 200,
                                marginRight: 16,
                                borderRadius: '6px'
                            }}
                            allowClear
                            suffix={
                                searchText && (
                                    <Text type="secondary" style={{ fontSize: '10px' }}>
                                        {t('client.layout.search_hint')}
                                    </Text>
                                )
                            }
                        />
                    )}

                    <Space size={screens.xs ? 'small' : 'middle'}>
                        {/* Language Dropdown */}
                        <Dropdown menu={languageMenu} placement="bottomRight" trigger={['click']}>
                            <Button icon={<GlobalOutlined />} size={screens.xs ? 'small' : 'middle'} />
                        </Dropdown>

                        {/* Profile Button */}
                        <Button
                            icon={<UserOutlined />}
                            size={screens.xs ? 'small' : 'middle'}
                            onClick={() => navigate('/client/profile')}
                        >
                        </Button>

                        {/* Admin Portal Button - chỉ hiện khi role có quyền */}
                        {screens.sm && canSeeAdmin && (
                            <Tooltip title={t('client.layout.admin_portal')}>
                                <Button
                                    type="primary"
                                    ghost
                                    onClick={() => navigate('/admin/dashboard')}
                                    size={screens.xs ? 'small' : 'middle'}
                                    icon={<RocketOutlined />}
                                />
                            </Tooltip>
                        )}

                        {/* Logout Button */}
                        <Button
                            type="text"
                            danger
                            icon={<LogoutOutlined />}
                            onClick={handleLogout}
                            size={screens.xs ? 'small' : 'middle'}
                        >
                            {screens.md && t('client.layout.logout')}
                        </Button>

                        {/* Mobile Menu Toggle */}
                        {!screens.lg && (
                            <Button
                                type="text"
                                icon={<MenuOutlined />}
                                onClick={() => setMobileMenuVisible(true)}
                                size={screens.xs ? 'small' : 'middle'}
                            />
                        )}
                    </Space>
                </Header>

                {/* Mobile Search - Sticky below header */}
                {!screens.md && (
                    <div style={{
                        padding: '8px 16px',
                        background: colorBgContainer,
                        borderBottom: '1px solid #f0f0f0',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
                        position: 'sticky',
                        top: 64,
                        zIndex: 999
                    }}>
                        <SearchInput
                            placeholder={t('client.layout.search_placeholder')}
                            prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
                            value={searchText}
                            onChange={setSearchText}
                            onSearch={handleSearch}
                            size="middle"
                            style={{
                                borderRadius: '20px'
                            }}
                            allowClear
                        />
                    </div>
                )}

                <Content style={{ padding: screens.xs ? '16px' : screens.md ? '24px 32px' : '24px 48px' }}>
                    <div
                        style={{
                            background: colorBgContainer,
                            minHeight: 280,
                            padding: screens.xs ? 16 : 24,
                            borderRadius: borderRadiusLG,
                        }}
                    >
                        {/* Hide default breadcrumb for pages with custom breadcrumb */}
                        {!location.pathname.includes('/products/') && (
                            <Breadcrumb
                                style={{ marginBottom: 16 }}
                                items={[
                                    {
                                        title: <Link to="/client/dashboard">{t('client.layout.home')}</Link>
                                    },
                                    ...location.pathname.split('/').filter(i => i && i !== 'client').map((item, index, arr) => {
                                        const url = `/client/${arr.slice(0, index + 1).join('/')}`;
                                        // Map path segments to translation keys
                                        const breadcrumbKey = `client.layout.breadcrumb.${item}`;
                                        const breadcrumbLabel = t(breadcrumbKey) !== breadcrumbKey ? t(breadcrumbKey) : item.charAt(0).toUpperCase() + item.slice(1);
                                        return {
                                            title: index === arr.length - 1 ? breadcrumbLabel : <Link to={url}>{breadcrumbLabel}</Link>
                                        };
                                    })
                                ]}
                            />
                        )}
                        <Outlet />
                    </div>
                </Content>

                <Footer />

                {/* Mobile Menu Drawer */}
                <Drawer
                    title="Menu"
                    placement="right"
                    onClose={() => setMobileMenuVisible(false)}
                    open={mobileMenuVisible}
                    size="default"
                    styles={{ body: { width: 280 } }}
                >
                    <Menu
                        mode="vertical"
                        selectedKeys={[location.pathname]}
                        items={[
                            ...menuItems,
                            // Show admin portal menu item only for users with admin access
                            ...(canSeeAdmin ? [{
                                key: '/admin/dashboard',
                                label: t('client.layout.admin_portal'),
                                icon: <RocketOutlined />
                            }] : [])
                        ]}
                        onClick={handleMenuClick}
                        style={{ border: 'none' }}
                    />
                </Drawer>
            </Layout>
        </SearchContext.Provider>
    );
};

export default ClientLayout;
