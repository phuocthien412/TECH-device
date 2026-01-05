import React, { useEffect, useState } from 'react';
import { Card, Form, Input, Button, Avatar, Upload, Typography, Row, Col, message, Tag, Space } from 'antd';
import { UserOutlined, UploadOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import type { UploadProps } from 'antd';
import { useTranslation } from 'react-i18next';
import type { ApiResponse, ClientUserProfile } from '../../types/client';

const { Title, Paragraph } = Typography;
const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  return `${FILE_BASE_URL}${path}`;
};

const ClientProfile: React.FC = () => {
  const [form] = Form.useForm();
  const [profile, setProfile] = useState<ClientUserProfile | null>(null);
  const [roleNames, setRoleNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const { t } = useTranslation();

  const fetchProfile = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get<ApiResponse<ClientUserProfile>>('/users/me');
      const data = (res as unknown as ApiResponse<ClientUserProfile>).data;
      setProfile(data);
      form.setFieldsValue({
        full_name: data.full_name,
        email: data.email,
        avatar: data.avatar,
      });
    } catch (error) {
      console.error('Fetch profile failed', error);
      message.error(t('client.profile.error_update'));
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
      console.error('Fetch roles failed', error);
    }
  };

  const roleColor = (role?: string) => {
    if (!role) return 'default';
    const key = role.toLowerCase();
    if (key === 'admin') return 'red';
    if (key === 'manager') return 'blue';
    if (key === 'staff') return 'purple';
    return 'green';
  };

  const roleLabel = (role?: string) => {
    if (!role) return t('common.na');
    const humanName = roleNames[role];
    if (humanName) return humanName;
    const key = role.toLowerCase();
    if (key === 'admin') return t('hrm.role_admin');
    if (key === 'manager') return t('hrm.role_manager');
    if (key === 'staff') return t('hrm.role_staff');
    return role;
  };

  useEffect(() => {
    fetchProfile();
    fetchRoles();
  }, []);

  const handleAvatarUpload: UploadProps['customRequest'] = async (options) => {
    const { file, onSuccess, onError } = options;
    const formData = new FormData();
    formData.append('file', file as Blob);
    setUploading(true);
    try {
      const uploadRes = await axiosClient.post('/uploads/images', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const uploadedPath = (uploadRes as any)?.data?.url;
      if (!uploadedPath) throw new Error('No upload url returned');
      form.setFieldsValue({ avatar: uploadedPath });
      setProfile((prev) => (prev ? { ...prev, avatar: uploadedPath } : prev));
      message.success(t('client.profile.upload_avatar_success'));
      onSuccess?.(uploadRes, new XMLHttpRequest());
    } catch (err) {
      console.error('Avatar upload failed:', err);
      message.error(t('client.profile.upload_avatar_error'));
      const uploadError = err instanceof Error ? err : new Error(String(err));
      onError?.(uploadError);
    } finally {
      setUploading(false);
    }
  };

  const onFinish = async (values: any) => {
    setSaving(true);
    try {
      const payload: any = {};
      if (values.full_name) payload.full_name = values.full_name;
      if (values.avatar) payload.avatar = values.avatar;
      if (values.password) {
        payload.password = values.password;
        payload.old_password = values.old_password;
      }
      await axiosClient.put('/users/me', payload);
      message.success(t('client.profile.success_update'));
      fetchProfile();
      // Clear password fields
      form.setFieldsValue({
        old_password: '',
        password: '',
        confirm_password: ''
      });
    } catch (error: any) {
      console.error('Update profile failed', error);
      message.error(error?.response?.data?.detail || t('client.profile.error_update'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <Card loading={loading} style={{ marginBottom: 16 }}>
        <Space align="center" style={{ marginBottom: 4 }}>
          <Title level={3} style={{ margin: 0 }}>{t('client.profile.title')}</Title>
          {profile?.role && (
            <Tag color={roleColor(profile.role)} style={{ fontSize: 12, padding: '2px 8px' }}>
              {roleLabel(profile.role)}
            </Tag>
          )}
        </Space>
        <Paragraph type="secondary" style={{ marginBottom: 16 }}>
          {t('client.profile.subtitle')}
        </Paragraph>
        <Row gutter={16} align="middle">
          <Col xs={24} sm={8} style={{ textAlign: 'center' }}>
            <Avatar
              size={100}
              src={profile?.avatar ? getImageUrl(profile.avatar) : undefined}
              icon={<UserOutlined />}
            />
            <div style={{ marginTop: 12 }}>
              <Upload
                accept="image/*"
                showUploadList={false}
                customRequest={handleAvatarUpload}
                disabled={uploading}
              >
                <Button icon={<UploadOutlined />} loading={uploading}>
                  {t('client.profile.change_avatar')}
                </Button>
              </Upload>
            </div>
          </Col>
          <Col xs={24} sm={16}>
            <Form
              form={form}
              layout="vertical"
              onFinish={onFinish}
              initialValues={{ email: profile?.email }}
            >
              <Form.Item label={t('client.profile.email')} name="email">
                <Input disabled />
              </Form.Item>
              <Form.Item
                label={t('client.profile.full_name')}
                name="full_name"
                rules={[{ required: true, message: t('client.profile.full_name_required') }]}
              >
                <Input placeholder={t('client.profile.full_name')} />
              </Form.Item>
              <Form.Item label="Avatar" name="avatar" hidden>
                <Input />
              </Form.Item>
              <Row gutter={12}>
                <Col xs={24} sm={12}>
                  <Form.Item label={t('client.profile.current_password')} name="old_password">
                    <Input.Password placeholder={t('client.profile.password_placeholder')} />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item label={t('client.profile.new_password')} name="password">
                    <Input.Password placeholder={t('client.profile.password_placeholder')} />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item
                    label={t('client.profile.confirm_password')}
                    name="confirm_password"
                    dependencies={['password']}
                    rules={[
                      ({ getFieldValue }) => ({
                        validator(_, value) {
                          if (!value || getFieldValue('password') === value) {
                            return Promise.resolve();
                          }
                          return Promise.reject(new Error(t('client.profile.password_mismatch')));
                        },
                      }),
                    ]}
                  >
                    <Input.Password placeholder={t('client.profile.password_placeholder')} />
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item>
                <Button type="primary" htmlType="submit" loading={saving}>
                  {t('client.profile.save_changes')}
                </Button>
              </Form.Item>
            </Form>
          </Col>
        </Row>
      </Card>
    </div>
  );
};

export default ClientProfile;
