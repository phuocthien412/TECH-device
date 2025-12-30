// src/modules/client/ClientProfile.tsx
// Trang hồ sơ client: xem và cập nhật tên, avatar, mật khẩu
import React, { useEffect, useState } from 'react';
import { Card, Form, Input, Button, Avatar, Upload, Typography, Row, Col, message, Tag, Space } from 'antd';
import { UserOutlined, UploadOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import type { UploadProps } from 'antd';

interface UserProfile {
  _id?: string;
  email: string;
  full_name?: string;
  role?: string;
  avatar?: string;
  is_active?: boolean;
}

const { Title, Paragraph } = Typography;
const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  return `${FILE_BASE_URL}${path}`;
};

const ClientProfile: React.FC = () => {
  const [form] = Form.useForm();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const fetchProfile = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/users/me');
      const data = (res as any).data as UserProfile;
      setProfile(data);
      form.setFieldsValue({
        full_name: data.full_name,
        email: data.email,
        avatar: data.avatar,
      });
    } catch (error) {
      console.error('Fetch profile failed', error);
      message.error('Không tải được hồ sơ');
    } finally {
      setLoading(false);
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

  useEffect(() => {
    fetchProfile();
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
      message.success('Cập nhật avatar thành công');
      onSuccess?.(uploadRes, new XMLHttpRequest());
    } catch (err) {
      console.error('Avatar upload failed:', err);
      message.error('Tải avatar thất bại');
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
      message.success('Cập nhật hồ sơ thành công');
      fetchProfile();
    } catch (error: any) {
      console.error('Update profile failed', error);
      message.error(error?.response?.data?.detail || 'Cập nhật thất bại');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <Card loading={loading} style={{ marginBottom: 16 }}>
        <Space align="center" style={{ marginBottom: 4 }}>
          <Title level={3} style={{ margin: 0 }}>Hồ sơ cá nhân</Title>
          {profile?.role && (
            <Tag color={roleColor(profile.role)} style={{ fontSize: 12, padding: '2px 8px' }}>
              {profile.role}
            </Tag>
          )}
        </Space>
        <Paragraph type="secondary" style={{ marginBottom: 16 }}>
          Xem và cập nhật thông tin của bạn.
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
                  Đổi avatar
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
              <Form.Item label="Email" name="email">
                <Input disabled />
              </Form.Item>
              <Form.Item
                label="Họ và tên"
                name="full_name"
                rules={[{ required: true, message: 'Nhập họ tên' }]}
              >
                <Input placeholder="Họ và tên" />
              </Form.Item>
              <Form.Item label="Avatar" name="avatar" hidden>
                <Input />
              </Form.Item>
              <Row gutter={12}>
                <Col span={12}>
                  <Form.Item label="Mật khẩu hiện tại" name="old_password">
                    <Input.Password placeholder="Để trống nếu không đổi" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="Mật khẩu mới" name="password">
                    <Input.Password placeholder="Để trống nếu không đổi" />
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item>
                <Button type="primary" htmlType="submit" loading={saving}>
                  Lưu thay đổi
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
