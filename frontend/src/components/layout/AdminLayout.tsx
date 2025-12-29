// src/components/layout/AdminLayout.tsx
// Version: 1.2 - Admin Layout with CMP Menu
import React, { useState } from 'react';
import { Layout, Menu, Button, theme, Avatar, Dropdown, Switch, Space, Breadcrumb, Drawer, Grid } from 'antd';
import {
    MenuFoldOutlined,
    MenuUnfoldOutlined,
    UserOutlined,
    DashboardOutlined,
    LaptopOutlined,
    TeamOutlined,
    LogoutOutlined,
    GlobalOutlined,
    SettingOutlined
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useNotify } from '../../hooks/useNotify';
import axiosClient from '../../api/axiosClient';
import { useAppStore } from '../../store/useAppStore';

const { Header, Sider, Content } = Layout;

const AdminLayout: React.FC = () => {
    const [collapsed, setCollapsed] = useState(false);
    const {
        token: { colorBgContainer, borderRadiusLG },
    } = theme.useToken();
    const screens = Grid.useBreakpoint();

    const navigate = useNavigate();
    const location = useLocation();
    const { notify, contextHolder } = useNotify();
    const { t, i18n } = useTranslation();
    const { theme: appTheme, setTheme, language, setLanguage } = useAppStore();

    // Menu Items
    const menuItems = [
        {
            key: '/admin/dashboard',
            icon: <DashboardOutlined />,
            label: t('common.dashboard'),
        },
        {
            key: '/admin/hrm/employees',
            icon: <TeamOutlined />,
            label: t('common.hrm'),
        },
        {
            key: 'cmp',
            icon: <LaptopOutlined />,
            label: t('common.cmp'),
            children: [
                { key: '/admin/cmp/devices', label: 'Devices' },
                { key: '/admin/cmp/brands', label: 'Brands' },
                { key: '/admin/cmp/categories', label: 'Categories' },
            ]
        },
        {
            key: 'settings',
            icon: <SettingOutlined />,
            label: 'Settings',
            children: [
                { key: '/admin/settings/prompts', label: 'AI Prompts' },
            ]
        },
    ];

    // Xử lý Logout
    const handleLogout = async () => {
        try {
            await axiosClient.post('/auth/logout');
            notify('success', t('common.success'), t('common.logout'));
            setTimeout(() => navigate('/login'), 500);
        } catch (error) {
            notify('error', t('common.error'));
        }
    };

    const userMenu = {
        items: [
            { key: '1', label: t('common.profile'), icon: <UserOutlined /> },
            { key: 'client', label: 'Client View', icon: <LaptopOutlined />, onClick: () => navigate('/client/dashboard') },
            { key: '2', label: t('common.logout'), icon: <LogoutOutlined />, onClick: handleLogout, danger: true },
        ],
    };

    const changeLanguage = (lang: 'vi' | 'en') => {
        i18n.changeLanguage(lang);
        setLanguage(lang);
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
                    title="NEXUS CORE"
                    placement="left"
                    onClose={() => setCollapsed(true)}
                    open={!collapsed}
                    styles={{ body: { padding: 0 } }}
                >
                    <Menu
                        theme="light"
                        mode="inline"
                        defaultSelectedKeys={[location.pathname]}
                        defaultOpenKeys={['cmp']}
                        items={menuItems}
                        onClick={({ key }) => {
                            navigate(key);
                            setCollapsed(true);
                        }}
                    />
                </Drawer>
            ) : (
                <Sider trigger={null} collapsible collapsed={collapsed}>
                    <div style={{ height: 32, margin: 16, background: 'rgba(255, 255, 255, 0.2)', textAlign: 'center', color: '#fff', lineHeight: '32px', fontWeight: 'bold' }}>
                        {collapsed ? 'NC' : 'NEXUS CORE'}
                    </div>
                    <Menu
                        theme="dark"
                        mode="inline"
                        defaultSelectedKeys={[location.pathname]}
                        defaultOpenKeys={['cmp']}
                        items={menuItems}
                        onClick={({ key }) => navigate(key)}
                    />
                </Sider>
            )}
            <Layout>
                <Header style={{ padding: 0, background: colorBgContainer, display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingRight: 24 }}>
                    <Button
                        type="text"
                        icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                        onClick={() => setCollapsed(!collapsed)}
                        style={{ fontSize: '16px', width: 64, height: 64 }}
                    />

                    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                        <Dropdown menu={settingsMenu} trigger={['click']} placement="bottomRight">
                            <Button icon={<SettingOutlined />} type="text" />
                        </Dropdown>
                        <Dropdown menu={userMenu}>
                            <div style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
                                <Avatar icon={<UserOutlined />} />
                                <span>Admin User</span>
                            </div>
                        </Dropdown>
                    </div>
                </Header>
                <Content
                    style={{
                        margin: '24px 16px',
                        padding: 24,
                        minHeight: 280,
                        background: colorBgContainer,
                        borderRadius: borderRadiusLG,
                    }}
                >
                    <Breadcrumb style={{ marginBottom: 16 }}>
                        <Breadcrumb.Item>
                            <Link to="/admin/dashboard">Home</Link>
                        </Breadcrumb.Item>
                        {location.pathname.split('/').filter(i => i && i !== 'admin').map((item, index, arr) => {
                            const url = `/admin/${arr.slice(0, index + 1).join('/')}`;
                            return (
                                <Breadcrumb.Item key={index} style={{ textTransform: 'capitalize' }}>
                                    {index === arr.length - 1 ? (
                                        item
                                    ) : (
                                        <Link to={url}>{item}</Link>
                                    )}
                                </Breadcrumb.Item>
                            );
                        })}
                    </Breadcrumb>
                    <Outlet />
                </Content>
            </Layout>
        </Layout>
    );
};

export default AdminLayout;
