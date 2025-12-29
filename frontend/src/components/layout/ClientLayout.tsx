import React from 'react';
import { Layout, Menu, theme, Button, Space, Breadcrumb } from 'antd';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import { LaptopOutlined, LogoutOutlined } from '@ant-design/icons';

const { Header, Content, Footer } = Layout;

const ClientLayout: React.FC = () => {
    const {
        token: { colorBgContainer, borderRadiusLG },
    } = theme.useToken();
    const navigate = useNavigate();
    const location = useLocation();
    const { notify } = useNotify();

    const handleLogout = async () => {
        try {
            await axiosClient.post('/auth/logout');
            localStorage.removeItem('isLoggedIn');
            notify('success', 'Logged out successfully');
            navigate('/login');
        } catch (error) {
            notify('error', 'Logout failed');
        }
    };

    const menuItems = [
        {
            key: '/client/dashboard',
            label: 'Dashboard',
        },
        {
            key: '/client/products',
            label: 'Products',
            icon: <LaptopOutlined />,
        },
        {
            key: '/client/compare',
            label: 'Compare',
        }
    ];

    return (
        <Layout style={{ minHeight: '100vh' }}>
            <Header style={{ display: 'flex', alignItems: 'center', background: colorBgContainer, padding: '0 24px', boxShadow: '0 2px 8px #f0f1f2' }}>
                <div className="demo-logo" style={{ marginRight: 48, fontWeight: 'bold', fontSize: 18 }}>
                    NEXUS PORTAL
                </div>
                <Menu
                    theme="light"
                    mode="horizontal"
                    selectedKeys={[location.pathname]}
                    items={menuItems}
                    onClick={({ key }) => navigate(key)}
                    style={{ flex: 1, borderBottom: 'none' }}
                />
                <Space>
                    {/* Check if user is admin/staff - For now, simple check or rely on backend protection. 
                        Ideally, decode token or check user profile. 
                        Let's assume we can check localStorage 'userRole' if we saved it, or just show it and let backend block.
                        Better: Check if we have a way to know role. 
                        For now, let's just show it. Or better, check if we can get user info.
                    */}
                    <Button type="primary" ghost onClick={() => navigate('/admin/dashboard')}>
                        Admin Portal
                    </Button>
                    <Button type="text" danger icon={<LogoutOutlined />} onClick={handleLogout}>
                        Logout
                    </Button>
                </Space>
            </Header>
            <Content style={{ padding: '24px 48px' }}>
                <div
                    style={{
                        background: colorBgContainer,
                        minHeight: 280,
                        padding: 24,
                        borderRadius: borderRadiusLG,
                    }}
                >
                    <Breadcrumb style={{ marginBottom: 16 }}>
                        <Breadcrumb.Item>
                            <Link to="/client/dashboard">Home</Link>
                        </Breadcrumb.Item>
                        {location.pathname.split('/').filter(i => i && i !== 'client').map((item, index, arr) => {
                            const url = `/client/${arr.slice(0, index + 1).join('/')}`;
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
                </div>
            </Content>
            <Footer style={{ textAlign: 'center' }}>
                Nexus Portal ©{new Date().getFullYear()} Created by Antigravity
            </Footer>
        </Layout>
    );
};

export default ClientLayout;
