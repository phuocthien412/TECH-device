// src/modules/auth/LoginPage.tsx
// Version: 1.3 - Login Page with SweetAlert & i18n
import React, { useState } from 'react';
import { Form, Input, Button, Card, Typography, Layout, theme, Checkbox } from 'antd';
import { UserOutlined, LockOutlined, LoginOutlined } from '@ant-design/icons';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axiosClient from '../../api/axiosClient';
import { notificationService } from '../../services/notificationService';
import type { AuthResponse } from '../../types/auth';

const { Title, Text } = Typography;
const { Content, Footer } = Layout;

const LoginPage: React.FC = () => {
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const { t } = useTranslation();
    const {
        token: { colorPrimary },
    } = theme.useToken();

    const onFinish = async (values: any) => {
        setLoading(true);
        try {
            const loginData = {
                email: values.email,
                password: values.password,
                remember_me: values.remember_me
            };

            const response = await axiosClient.post<any, AuthResponse>('/auth/login', loginData);

            if (response) {
                localStorage.setItem('isLoggedIn', 'true');
                notificationService.alert('Success', t('login.success_msg'), 'success');

                // @ts-ignore
                const role = response.role;
                const target = role === 'admin' ? '/admin/dashboard' : '/client/dashboard';

                setTimeout(() => {
                    navigate(target);
                }, 1500);
            }
        } catch (error: any) {
            console.error('Login error:', error);
            notificationService.alert('Error', error.response?.data?.detail || t('common.error'), 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Layout style={{ minHeight: '100vh' }}>
            <Content
                style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    flexDirection: 'column',
                }}
            >
                <div style={{ marginBottom: 32, textAlign: 'center' }}>
                    <div
                        style={{
                            width: 64,
                            height: 64,
                            background: colorPrimary,
                            borderRadius: '50%',
                            margin: '0 auto 16px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <LoginOutlined style={{ fontSize: 32, color: '#fff' }} />
                    </div>
                    <Title level={2} style={{ margin: 0 }}>
                        NEXUS CORE
                    </Title>
                    <Text type="secondary">{t('login.subtitle')}</Text>
                </div>

                <Card
                    style={{ width: 400, boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                    bordered={false}
                >
                    <Title level={4} style={{ textAlign: 'center', marginBottom: 24 }}>
                        {t('login.title')}
                    </Title>
                    <Form
                        name="login_form"
                        initialValues={{ remember: true }}
                        onFinish={onFinish}
                        layout="vertical"
                        size="large"
                    >
                        <Form.Item
                            name="email"
                            rules={[
                                { required: true, message: 'Vui lòng nhập Email!' },
                                { type: 'email', message: 'Email không hợp lệ!' },
                            ]}
                        >
                            <Input prefix={<UserOutlined />} placeholder={t('login.email_placeholder')} />
                        </Form.Item>

                        <Form.Item
                            name="password"
                            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu!' }]}
                        >
                            <Input.Password prefix={<LockOutlined />} placeholder={t('login.password_placeholder')} />
                        </Form.Item>

                        <Form.Item name="remember_me" valuePropName="checked">
                            <Checkbox>Remember me</Checkbox>
                        </Form.Item>

                        <Form.Item>
                            <Button type="primary" htmlType="submit" block loading={loading}>
                                {t('login.submit')}
                            </Button>
                        </Form.Item>

                        <div style={{ textAlign: 'center' }}>
                            <Text type="secondary" style={{ fontSize: 12 }}>
                                {t('login.default_credential')}
                            </Text>
                            <div style={{ marginTop: 12 }}>
                                <Text>Don't have an account? </Text>
                                <Link to="/register">Register now</Link>
                            </div>
                        </div>
                    </Form>
                </Card>
            </Content>
            <Footer style={{ textAlign: 'center' }}>
                Nexus Core ©2025 Created by DeepMind Agent
            </Footer>
        </Layout>
    );
};

export default LoginPage;
