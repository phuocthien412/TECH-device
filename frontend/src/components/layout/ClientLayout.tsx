import React, { useEffect, useState } from 'react';
import { Layout, Menu, theme, Button, Space, Breadcrumb, Input, Dropdown, Grid, Drawer, Typography } from 'antd';

const { Text } = Typography;
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import { LaptopOutlined, LogoutOutlined, SearchOutlined, GlobalOutlined, MenuOutlined, AppstoreOutlined, RocketOutlined, UserOutlined } from '@ant-design/icons';
import { SearchContext } from '../context/SearchContext';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../../store/useAppStore';
import { Switch } from 'antd';
import { getUserRole, hasAdminAccess, clearUserRole } from '../../utils/auth';
import '../../styles/client-responsive.css';
import Footer from './Footer';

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
    const [adminAllowed, setAdminAllowed] = useState<boolean>(hasAdminAccess(userRole));
    const { t, i18n } = useTranslation();
    const { language, setLanguage } = useAppStore();
    const screens = Grid.useBreakpoint();

    useEffect(() => {
        const fetchPermissions = async () => {
            if (!userRole || hasAdminAccess(userRole)) {
                setAdminAllowed(hasAdminAccess(userRole));
                return;
            }
            try {
                const res = await axiosClient.get('/roles');
                const list = (res as any).data as { key: string; permissions?: string[] }[];
                const roleDoc = list?.find((r) => r.key === userRole);
                if (roleDoc && Array.isArray(roleDoc.permissions) && roleDoc.permissions.length > 0) {
                    setAdminAllowed(true);
                } else {
                    setAdminAllowed(false);
                }
            } catch (error) {
                console.error('Failed to fetch role permissions', error);
                setAdminAllowed(false);
            }
        };
        fetchPermissions();
    }, [userRole]);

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

    const handleSearchKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            const query = searchText.trim();
            if (query) {
                navigate(`/client/search?q=${encodeURIComponent(query)}`);
            } else {
                navigate('/client/search');
            }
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
        {
            key: '/client/products',
            label: t('client.layout.menu_products'),
            icon: <LaptopOutlined />,
        },
        {
            key: '/client/search',
            label: t('client.layout.menu_search'),
            icon: <SearchOutlined />,
        },
        // Profile link giữ ở header, không cần trong menu bên trái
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
                        <Input
                            placeholder={t('client.layout.search_placeholder')}
                            prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
                            value={searchText}
                            onChange={(e) => setSearchText(e.target.value)}
                            onKeyPress={handleSearchKeyPress}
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
                            {screens.md && t('client.layout.menu_profile')}
                        </Button>
                        
                        {/* Admin Portal Button - chỉ hiện khi role có quyền */}
                        {screens.sm && adminAllowed && (
                            <Button 
                                type="primary" 
                                ghost 
                                onClick={() => navigate('/admin/dashboard')}
                                size={screens.xs ? 'small' : 'middle'}
                            >
                                {screens.md ? t('client.layout.admin_portal') : 'Admin'}
                            </Button>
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
                        <Input
                            placeholder={t('client.layout.search_placeholder')}
                            prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
                            value={searchText}
                            onChange={(e) => setSearchText(e.target.value)}
                            onKeyPress={handleSearchKeyPress}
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
                            ...(adminAllowed ? [{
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
