// src/modules/auth/RegisterPage.tsx
// Version: 1.2 - Redesigned UI with Animations & Logo
import React, { useState, useEffect } from 'react';
import { Form, Input, Button, Card, Typography, Layout, Space } from 'antd';
import { UserOutlined, LockOutlined, MailOutlined, ReloadOutlined } from '@ant-design/icons';
import { useNavigate, Link } from 'react-router-dom';
import { loadCaptchaEnginge, LoadCanvasTemplate, validateCaptcha } from 'react-simple-captcha';
import axiosClient from '../../api/axiosClient';
import { notificationService } from '../../services/notificationService';
import '../../styles/auth.css';

interface RegisterFormData {
    full_name: string;
    email: string;
    password: string;
    confirm_password: string;
    captcha: string;
}

const { Title, Text } = Typography;
const { Content, Footer } = Layout;

const RegisterPage: React.FC = () => {
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        loadCaptchaEnginge(6);
    }, []);


    const onFinish = async (values: RegisterFormData) => {
        if (values.password !== values.confirm_password) {
            notificationService.alert('Error', 'Passwords do not match!', 'error');
            return;
        }

        // Validate CAPTCHA
        if (!validateCaptcha(values.captcha)) {
            notificationService.alert('Error', 'CAPTCHA không đúng!', 'error');
            loadCaptchaEnginge(6); // Reload captcha
            return;
        }

        setLoading(true);
        try {
            const registerData = {
                email: values.email,
                password: values.password,
                full_name: values.full_name,
                role: 'client' // Default role for new registrations
            };

            await axiosClient.post('/auth/register', registerData);
            notificationService.alert('Success', 'Registration Successful. Please login.', 'success');

            setTimeout(() => {
                navigate('/login');
            }, 2000);
        } catch (error: unknown) {
            console.error('Register error:', error);
            let errorMessage = 'Something went wrong';
            
            if (error && typeof error === 'object' && 'response' in error) {
                const axiosError = error as { response?: { data?: { detail?: string }; }; };
                errorMessage = axiosError.response?.data?.detail || errorMessage;
            } else if (error instanceof Error) {
                errorMessage = error.message;
            }
            
            notificationService.alert('Error', errorMessage, 'error');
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
                        Create Account
                    </Title>
                </div>

                <Card
                    className="animate-fade-in-up glass-card auth-card"
                    bordered={false}
                >
                    <Form
                        name="register_form"
                        onFinish={onFinish}
                        layout="vertical"
                        size="large"
                    >
                        <Form.Item
                            name="full_name"
                            rules={[{ required: true, message: 'Please input your full name!' }]}
                        >
                            <Input
                                prefix={<UserOutlined style={{ color: 'rgba(0,0,0,.25)' }} />}
                                placeholder="Full Name"
                                className="auth-input"
                            />
                        </Form.Item>

                        <Form.Item
                            name="email"
                            rules={[
                                { required: true, message: 'Please input your email!' },
                                { type: 'email', message: 'Invalid email!' },
                            ]}
                        >
                            <Input
                                prefix={<MailOutlined style={{ color: 'rgba(0,0,0,.25)' }} />}
                                placeholder="Email"
                                className="auth-input"
                            />
                        </Form.Item>

                        <Form.Item
                            name="password"
                            rules={[{ required: true, message: 'Please input your password!' }]}
                        >
                            <Input.Password
                                prefix={<LockOutlined style={{ color: 'rgba(0,0,0,.25)' }} />}
                                placeholder="Password"
                                className="auth-input"
                            />
                        </Form.Item>

                        <Form.Item
                            name="confirm_password"
                            rules={[{ required: true, message: 'Please confirm your password!' }]}
                        >
                            <Input.Password
                                prefix={<LockOutlined style={{ color: 'rgba(0,0,0,.25)' }} />}
                                placeholder="Confirm Password"
                                className="auth-input"
                            />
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
                                Register
                            </Button>
                        </Form.Item>

                        <div className="auth-footer-text">
                            <Text>Already have an account? </Text>
                            <Link to="/login" className="auth-link">Login now</Link>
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

export default RegisterPage;
