// src/modules/auth/RegisterPage.tsx
// Version: 1.1 - Registration Page with SweetAlert
import React, { useState } from 'react';
import { Form, Input, Button, Card, Typography, Layout, theme } from 'antd';
import { UserOutlined, LockOutlined, MailOutlined, UserAddOutlined } from '@ant-design/icons';
import { useNavigate, Link } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import { notificationService } from '../../services/notificationService';

const { Title, Text } = Typography;
const { Content, Footer } = Layout;

const RegisterPage: React.FC = () => {
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const {
        token: { colorPrimary },
    } = theme.useToken();

    const onFinish = async (values: any) => {
        if (values.password !== values.confirm_password) {
            notificationService.alert('Error', 'Passwords do not match!', 'error');
            return;
        }

        setLoading(true);
        try {
            const registerData = {
                email: values.email,
                password: values.password,
                full_name: values.full_name,
                role: 'client' // Default role
            };

            await axiosClient.post('/auth/register', registerData);
            notificationService.alert('Success', 'Registration Successful. Please login.', 'success');

            setTimeout(() => {
                navigate('/login');
            }, 2000);
        } catch (error: any) {
            console.error('Register error:', error);
            notificationService.alert('Error', error.response?.data?.detail || 'Something went wrong', 'error');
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
                        <UserAddOutlined style={{ fontSize: 32, color: '#fff' }} />
                    </div>
                    <Title level={2} style={{ margin: 0 }}>
                        Create Account
                    </Title>
                    <Text type="secondary">Join Nexus Core today</Text>
                </div>

                <Card
                    style={{ width: 400, boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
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
                            <Input prefix={<UserOutlined />} placeholder="Full Name" />
                        </Form.Item>

                        <Form.Item
                            name="email"
                            rules={[
                                { required: true, message: 'Please input your email!' },
                                { type: 'email', message: 'Invalid email!' },
                            ]}
                        >
                            <Input prefix={<MailOutlined />} placeholder="Email" />
                        </Form.Item>

                        <Form.Item
                            name="password"
                            rules={[{ required: true, message: 'Please input your password!' }]}
                        >
                            <Input.Password prefix={<LockOutlined />} placeholder="Password" />
                        </Form.Item>

                        <Form.Item
                            name="confirm_password"
                            rules={[{ required: true, message: 'Please confirm your password!' }]}
                        >
                            <Input.Password prefix={<LockOutlined />} placeholder="Confirm Password" />
                        </Form.Item>

                        <Form.Item>
                            <Button type="primary" htmlType="submit" block loading={loading}>
                                Register
                            </Button>
                        </Form.Item>

                        <div style={{ textAlign: 'center' }}>
                            <Text>Already have an account? </Text>
                            <Link to="/login">Login now</Link>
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

export default RegisterPage;
