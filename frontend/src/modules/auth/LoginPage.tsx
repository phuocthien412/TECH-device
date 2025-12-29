// src/modules/auth/LoginPage.tsx
// Version: 1.4 - Redesigned UI with Animations & Logo
import React, { useState, useEffect } from 'react';
import { Form, Input, Button, Card, Typography, Layout, theme, Checkbox, Space } from 'antd';
import { UserOutlined, LockOutlined, ReloadOutlined } from '@ant-design/icons';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { loadCaptchaEnginge, LoadCanvasTemplate, validateCaptcha } from 'react-simple-captcha';
import axiosClient from '../../api/axiosClient';
import { notificationService } from '../../services/notificationService';
import { useAppStore } from '../../store/useAppStore';
import { setUserRole, hasAdminAccess, type UserRole } from '../../utils/auth';
import type { AuthResponse } from '../../types/auth';
import '../../styles/auth.css';

interface LoginFormData {
    email: string;
    password: string;
    remember_me?: boolean;
    captcha: string;
}

interface LoginApiResponse {
    success: boolean;
    message?: string;
    data: AuthResponse;
}

const { Title, Text } = Typography;
const { Content, Footer } = Layout;

const LoginPage: React.FC = () => {
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const { t } = useTranslation();
    const {
        token: { colorPrimary },
    } = theme.useToken();

    const { login } = useAppStore();

    useEffect(() => {
        loadCaptchaEnginge(6);
    }, []);

    const onFinish = async (values: LoginFormData) => {
        if (loading) return;
        
        // Validate CAPTCHA
        if (!validateCaptcha(values.captcha)) {
            notificationService.alert('Error', 'CAPTCHA không đúng!', 'error');
            loadCaptchaEnginge(6); // Reload captcha
            return;
        }
        
        setLoading(true);

        try {
            const loginData = {
                email: values.email,
                password: values.password,
                remember_me: values.remember_me || false
            };

            const response: LoginApiResponse = await axiosClient.post('/auth/login', loginData);

            if (!response) {
                throw new Error('No response received from server');
            }

            if (response.success && response.data) {
                localStorage.setItem('isLoggedIn', 'true');

                const authData = response.data;
                const role = authData?.role;

                if (!role) {
                    throw new Error('Invalid response: missing role information');
                }

                // Store user role in localStorage for role-based access control
                setUserRole(role as UserRole);

                // Fetch full user profile including avatar
                try {
                    const profileResponse = await axiosClient.get('/users/me');
                    const userData = profileResponse.data;
                    
                    login({
                        _id: userData._id || 'temp-id',
                        email: userData.email || values.email,
                        full_name: userData.full_name || 'User',
                        role: role,
                        is_active: userData.is_active ?? true,
                        avatar: userData.avatar
                    });
                } catch (profileError) {
                    console.error('Failed to fetch profile:', profileError);
                    // Fallback to basic info if profile fetch fails
                    login({
                        _id: 'temp-id',
                        email: values.email,
                        full_name: 'User',
                        role: role,
                        is_active: true
                    });
                }

                await notificationService.alert('Success', t('login.success_msg'), 'success');

                // Navigate based on role - clients go to client dashboard, others to admin
                const target = hasAdminAccess(role as UserRole) ? '/admin/dashboard' : '/client/dashboard';

                setTimeout(() => {
                    navigate(target);
                }, 1500);
            } else {
                const errorMsg = response?.message || t('common.error') || 'Login failed';
                await notificationService.alert('Error', errorMsg, 'error');
            }
        } catch (error: unknown) {
            console.error('Login error:', error);
            let errorMessage = t('common.error') || 'An unexpected error occurred';
            let isLocked = false;

            if (error && typeof error === 'object' && 'response' in error) {
                const axiosError = error as { response?: { data?: { detail?: string; message?: string }; }; message?: string; };
                errorMessage = axiosError.response?.data?.detail ||
                    axiosError.response?.data?.message ||
                    axiosError.message ||
                    errorMessage;
                const detailText = axiosError.response?.data?.detail || '';
                isLocked = /khóa/i.test(detailText) || /locked/i.test(detailText);
            } else if (error instanceof Error) {
                errorMessage = error.message;
            } else if (typeof error === 'string') {
                errorMessage = error;
            }

            try {
                if (isLocked) {
                    await notificationService.accountLocked(values.email);
                } else {
                    await notificationService.alert('Error', errorMessage, 'error');
                }
            } catch (notificationError) {
                console.error('Failed to show notification:', notificationError);
                alert(`Login Error: ${errorMessage}`);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <Layout className="auth-layout">
            {/* Modern Background with Glassmorphism feel */}
            <div className="auth-background" />
            
            {/* Decorative Elements */}
            <div className="auth-decorative-circle-1" />
            <div className="auth-decorative-circle-2" />

            <Content className="auth-content">
                <div className="animate-fade-in-up auth-header">
                    <div className="auth-logo-container">
                        <img src="/images/aitc.png" alt="AITC Logo" className="auth-logo-img" />
                    </div>
                    <Title level={2} className="auth-subtitle">
                        {t('login.subtitle')}
                    </Title>
                </div>

                <Card
                    className="animate-fade-in-up glass-card auth-card"
                    variant="borderless"
                >
                    <Title level={4} className="auth-title" style={{ color: colorPrimary }}>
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
                            <Input
                                prefix={<UserOutlined style={{ color: 'rgba(0,0,0,.25)' }} />}
                                placeholder={t('login.email_placeholder')}
                                autoComplete="email"
                                className="auth-input"
                            />
                        </Form.Item>

                        <Form.Item
                            name="password"
                            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu!' }]}
                        >
                            <Input.Password
                                prefix={<LockOutlined style={{ color: 'rgba(0,0,0,.25)' }} />}
                                placeholder={t('login.password_placeholder')}
                                autoComplete="current-password"
                                className="auth-input"
                            />
                        </Form.Item>

                        <Form.Item name="remember_me" valuePropName="checked">
                            <Checkbox>Remember me</Checkbox>
                        </Form.Item>

                        <Form.Item
                            name="captcha"
                            rules={[{ required: true, message: 'Vui lòng nhập mã CAPTCHA!' }]}
                        >
                            <Space orientation="vertical" style={{ width: '100%' }}>
                                <div className="auth-captcha-container">
                                    <LoadCanvasTemplate />
                                    <Button 
                                        type="text" 
                                        icon={<ReloadOutlined />} 
                                        onClick={() => loadCaptchaEnginge(6)}
                                        title="Tải lại CAPTCHA"
                                    />
                                </div>
                                <Input
                                    placeholder="Nhập mã CAPTCHA"
                                    className="auth-input"
                                />
                            </Space>
                        </Form.Item>

                        <Form.Item>
                            <Button
                                type="primary"
                                htmlType="submit"
                                block
                                loading={loading}
                                className="auth-submit-button"
                            >
                                {t('login.submit')}
                            </Button>
                        </Form.Item>

                        <div className="auth-footer-text">
                            <Text type="secondary" className="auth-footer-credential">
                                {t('login.default_credential')}
                            </Text>
                            <div>
                                <Text>Don't have an account? </Text>
                                <Link to="/register" className="auth-link">Register now</Link>
                            </div>
                        </div>
                    </Form>
                </Card>
            </Content>
            <Footer className="auth-footer">
                AITC ©2025
            </Footer>
        </Layout>
    );
};

export default LoginPage;
