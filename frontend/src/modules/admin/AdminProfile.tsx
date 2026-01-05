import React, { useEffect, useState, useRef } from 'react';
import { Form, Input, Button, Card, Typography, message, Spin, Upload, Avatar, Row, Col, Tag, Space } from 'antd';
import type { UploadProps } from 'antd';
import { UserOutlined, LockOutlined, SaveOutlined, UploadOutlined, DeleteOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import axios, { AxiosError } from 'axios';
import { useAppStore } from '../../store/useAppStore';
import { notificationService } from '../../services/notificationService';
import { useTranslation } from 'react-i18next';
import '../../styles/admin-profile.css';

import { UserRole } from '../../types/auth';
import type { ProfileFormValues, ApiResponse, UserData } from '../../types/adminProfile';

const { Title } = Typography;

const AdminProfile: React.FC = () => {
    const { user, login } = useAppStore();
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [avatarPreview, setAvatarPreview] = useState<string | undefined>(undefined); // For preview when uploading
    const [form] = Form.useForm<ProfileFormValues>();
    const { t } = useTranslation();
    const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;
    const avatarWrapRef = useRef<HTMLDivElement | null>(null);
    const [avatarSize, setAvatarSize] = useState<number>(96);
    const [roleNames, setRoleNames] = useState<Record<string, string>>({});

    const getImageUrl = (path?: string) => {
        if (!path || path.trim() === '') return '';
        if (path.startsWith('http')) return path;
        return `${FILE_BASE_URL}${path}`;
    };

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                setLoading(true);
                const response = await axiosClient.get<ApiResponse<UserData>, ApiResponse<UserData>>('/users/me');
                // axiosClient interceptor returns response.data from axios, which is the APIResponse object
                // So response is already APIResponse<UserData>, and response.data is UserData
                const userData = response.data;
                form.setFieldsValue({
                    full_name: userData.full_name,
                    email: userData.email,
                    avatar: userData.avatar
                });

                // Update store with data from database
                if (user && userData) {
                    login({
                        ...user,
                        full_name: userData.full_name ?? user.full_name ?? '',
                        avatar: userData.avatar ?? user.avatar,
                        role: userData.role ?? user.role
                    });
                }
            } catch (error) {
                console.error('Failed to fetch profile:', error);
                message.error(t('admin.profile.fetch_error'));
            } finally {
                setLoading(false);
            }
        };

        const fetchRoles = async () => {
            try {
                const res = await axiosClient.get('/roles');
                const list = (res as any).data as { key: string; name?: string }[];
                const map: Record<string, string> = {};
                list?.forEach((r) => {
                    if (r?.key) {
                        map[r.key] = r.name || r.key;
                    }
                });
                setRoleNames(map);
            } catch (error) {
                console.error('Failed to fetch role names', error);
            }
        };

        fetchProfile();
        fetchRoles();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // Only run once on mount

    // Make avatar responsive depending on container width
    useEffect(() => {
        const updateSize = () => {
            const w = avatarWrapRef.current?.offsetWidth || 320;
            // choose avatar size based on container width, clamp between 56 and 144
            const calculated = Math.max(56, Math.min(144, Math.floor(w * 0.28)));
            setAvatarSize(calculated);
        };

        updateSize();
        const ro = new (window).ResizeObserver(() => updateSize());
        if (avatarWrapRef.current) ro.observe(avatarWrapRef.current);
        return () => ro.disconnect();
    }, []);

    const handleAvatarUpload: UploadProps['customRequest'] = async (options) => {
        const { file, onError, onSuccess } = options;
        const formData = new FormData();
        formData.append('file', file as Blob);
        setUploadingAvatar(true);
        try {
            const uploadRes = await axiosClient.post('/uploads/images', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            const uploadedPath = uploadRes?.data?.url;
            if (!uploadedPath) {
                throw new Error('No upload url returned');
            }
            form.setFieldsValue({ avatar: uploadedPath });
            setAvatarPreview(uploadedPath);

            // Update store immediately so AdminLayout shows new avatar
            if (user) {
                login({
                    ...user,
                    avatar: uploadedPath
                });
            }

            message.success(t('admin.profile.avatar_upload_success'));
            onSuccess?.(uploadRes, new XMLHttpRequest());
        } catch (error) {
            console.error('Avatar upload failed:', error);
            message.error(t('admin.profile.avatar_upload_failed'));
            onError?.(error as Error);
        } finally {
            setUploadingAvatar(false);
        }
    };

    const handleRemoveAvatar = () => {
        setAvatarPreview(undefined);
        form.setFieldsValue({ avatar: '' });

        // Update store immediately so AdminLayout shows removed avatar
        if (user) {
            login({
                ...user,
                avatar: undefined
            });
        }
    };

    const onFinish = async (values: ProfileFormValues) => {
        setSubmitting(true);
        try {
            const updateData: Partial<UserData> = {
                full_name: values.full_name
            };

            if (values.password) {
                if (values.password !== values.confirm_password) {
                    notificationService.alert(t('common.error'), t('admin.profile.password_mismatch'), 'error');
                    setSubmitting(false);
                    return;
                }
            }

            if (values.avatar !== undefined) {
                updateData.avatar = values.avatar;
            }

            const requestPayload: Partial<UserData & { password?: string; old_password?: string }> = {
                ...updateData
            };

            if (values.password) {
                requestPayload.password = values.password;
                requestPayload.old_password = values.old_password;
            }

            const response = await axiosClient.put<ApiResponse<UserData>, ApiResponse<UserData>>('/users/me', requestPayload);
            const updatedUser = response.data; // response is already APIResponse, so .data is UserData

            // Update store with latest data from database
            if (user && updatedUser) {
                const newAvatar = updatedUser.avatar ?? values.avatar ?? user.avatar;
                login({
                    ...user,
                    full_name: updatedUser.full_name ?? user.full_name ?? '',
                    avatar: newAvatar,
                    role: updatedUser.role ?? user.role
                });
                setAvatarPreview(undefined); // Clear preview after successful save
            } else if (!updatedUser) {
                console.error("API returned null data for updated user");
            }

            notificationService.alert(t('common.success'), t('admin.profile.update_success'), 'success');
            form.setFieldsValue({ password: '' });
            form.setFieldsValue({ confirm_password: '' });
            form.setFieldsValue({ old_password: '' });
        } catch (err: unknown) {
            console.error('Update error:', err);
            let errorMessage = t('admin.profile.update_error');
            if (axios.isAxiosError(err)) {
                const axiosErr = err as AxiosError<{ detail?: string }>;
                const detail = axiosErr.response?.data?.detail;
                if (detail === 'Current password is required to change password') {
                    errorMessage = t('admin.profile.current_password_required');
                } else if (detail === 'Current password is incorrect') {
                    errorMessage = t('admin.profile.current_password_incorrect');
                } else {
                    errorMessage = detail ?? errorMessage;
                }
            }
            notificationService.alert(t('common.error'), errorMessage, 'error');
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) return <Spin size="large" className="admin-profile-spinner" />;

    return (
        <div className="admin-profile-container">
            <Space align="center" size="middle" style={{ marginBottom: 8 }}>
                <Title level={2} className="admin-profile-title" style={{ margin: 0 }}>
                    {t('admin.profile.title')}
                </Title>
                {user?.role && (
                    <Tag color="blue" style={{ fontSize: 12, padding: '2px 8px' }}>
                        {roleNames[user.role] || user.role}
                    </Tag>
                )}
            </Space>
            <Card>
                <Form
                    form={form}
                    layout="vertical"
                    onFinish={onFinish}
                >
                    <Form.Item name="avatar" hidden>
                        <Input />
                    </Form.Item>

                    <Form.Item label={t('admin.profile.avatar_label')}>
                        <div ref={avatarWrapRef} className="admin-profile-avatar-wrapper">
                            <Row gutter={[12, 12]} align="middle" className="admin-profile-avatar-row">
                                <Col xs={24} sm={8} md={6} className="admin-profile-avatar-col">
                                    <Avatar
                                        size={avatarSize}
                                        src={(() => {
                                            const avatarPath = avatarPreview || user?.avatar;
                                            return avatarPath && avatarPath.trim() ? getImageUrl(avatarPath) : undefined;
                                        })()}
                                        icon={<UserOutlined />}
                                    />
                                </Col>
                                <Col xs={24} sm={16} md={18}>
                                    <div className="admin-profile-avatar-controls">
                                        <div className="admin-profile-avatar-buttons">
                                            <Upload
                                                accept="image/*"
                                                showUploadList={false}
                                                customRequest={handleAvatarUpload}
                                                disabled={uploadingAvatar}
                                            >
                                                <Button icon={<UploadOutlined />} loading={uploadingAvatar}>
                                                    {t('admin.profile.upload_avatar')}
                                                </Button>
                                            </Upload>
                                            {(avatarPreview || user?.avatar) ? (
                                                <Button
                                                    type="link"
                                                    danger
                                                    icon={<DeleteOutlined />}
                                                    onClick={handleRemoveAvatar}
                                                    disabled={uploadingAvatar}
                                                >
                                                    {t('admin.profile.remove_avatar')}
                                                </Button>
                                            ) : (
                                                <Typography.Text type="secondary" className="admin-profile-avatar-hint">
                                                    {t('admin.profile.avatar_hint')}
                                                </Typography.Text>
                                            )}
                                        </div>
                                    </div>
                                </Col>
                            </Row>
                        </div>
                    </Form.Item>

                    <Form.Item label={t('admin.profile.email_label')}>
                        <Input disabled value={user?.email} prefix={<UserOutlined />} />
                    </Form.Item>

                    <Form.Item
                        name="full_name"
                        label={t('admin.profile.full_name_label')}
                        rules={[{ required: true, message: t('admin.profile.full_name_required') }]}
                    >
                        <Input prefix={<UserOutlined />} placeholder={t('admin.profile.full_name_placeholder')} />
                    </Form.Item>

                    <Typography.Title level={5} className="admin-profile-password-section">
                        {t('admin.profile.password_section_title')}
                    </Typography.Title>
                    <Typography.Text type="secondary" className="admin-profile-password-hint">
                        {t('admin.profile.password_section_hint')}
                    </Typography.Text>

                    <Form.Item
                        name="old_password"
                        label={t('admin.profile.current_password_label')}
                        dependencies={['password']}
                        rules={[
                            { min: 6, message: t('admin.profile.password_min_length') },
                            ({ getFieldValue }) => ({
                                validator(_, value) {
                                    if (getFieldValue('password') && !value) {
                                        return Promise.reject(new Error(t('admin.profile.current_password_required')));
                                    }
                                    return Promise.resolve();
                                },
                            }),
                        ]}
                    >
                        <Input.Password
                            prefix={<LockOutlined />}
                            placeholder={t('admin.profile.current_password_placeholder')}
                        />
                    </Form.Item>

                    <Form.Item
                        name="password"
                        label={t('admin.profile.new_password_label')}
                        dependencies={['old_password']}
                        rules={[
                            { min: 6, message: t('admin.profile.password_min_length') },
                            ({ getFieldValue }) => ({
                                validator(_, value) {
                                    if (getFieldValue('old_password') && !value) {
                                        return Promise.reject(new Error(t('admin.profile.new_password_required')));
                                    }
                                    return Promise.resolve();
                                },
                            }),
                        ]}
                    >
                        <Input.Password
                            prefix={<LockOutlined />}
                            placeholder={t('admin.profile.new_password_placeholder')}
                        />
                    </Form.Item>

                    <Form.Item
                        name="confirm_password"
                        label={t('admin.profile.confirm_password_label')}
                        dependencies={['password']}
                        rules={[
                            ({ getFieldValue }) => ({
                                validator(_, value) {
                                    if (!value || getFieldValue('password') === value) {
                                        return Promise.resolve();
                                    }
                                    return Promise.reject(new Error(t('admin.profile.confirm_password_mismatch')));
                                },
                            }),
                        ]}
                    >
                        <Input.Password
                            prefix={<LockOutlined />}
                            placeholder={t('admin.profile.confirm_password_placeholder')}
                        />
                    </Form.Item>

                    <Form.Item className="admin-profile-submit-button">
                        <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={submitting} block>
                            {t('admin.profile.submit')}
                        </Button>
                    </Form.Item>
                </Form>
            </Card>
        </div>
    );
};

export default AdminProfile;
