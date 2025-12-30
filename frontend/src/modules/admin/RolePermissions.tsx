// src/modules/admin/RolePermissions.tsx
// UI: danh sách role bên trái, chọn role để chỉnh quyền bên phải
import React, { useEffect, useMemo, useState } from 'react';
import {
  Card,
  Switch,
  Typography,
  Space,
  Button,
  Tag,
  message,
  Popconfirm,
  Row,
  Col,
  List,
  Divider,
  Modal,
  Form,
  Input,
} from 'antd';
import axiosClient from '../../api/axiosClient';

type PermissionKey =
  | 'users.manage'
  | 'employees.manage'
  | 'devices.manage'
  | 'brands.manage'
  | 'categories.manage'
  | 'uploads.manage'
  | 'configs.manage'
  | 'notifications.manage'
  | 'roles.manage';

interface RoleItem {
  _id?: string;
  key: string;
  name: string;
  description?: string;
  permissions: PermissionKey[];
}

const { Paragraph, Text, Title } = Typography;

const features: { key: PermissionKey; label: string; desc?: string }[] = [
  { key: 'users.manage', label: 'Quản lý người dùng', desc: 'Danh sách, đổi trạng thái, đổi role' },
  { key: 'employees.manage', label: 'Nhân viên', desc: 'Tạo/cập nhật hồ sơ nhân viên' },
  { key: 'devices.manage', label: 'Thiết bị', desc: 'Danh sách & chỉnh sửa thiết bị CMP' },
  { key: 'brands.manage', label: 'Thương hiệu', desc: 'Quản lý brand' },
  { key: 'categories.manage', label: 'Danh mục', desc: 'Quản lý category' },
  { key: 'uploads.manage', label: 'Uploads', desc: 'Upload file, asset' },
  { key: 'configs.manage', label: 'Cấu hình hệ thống', desc: 'System config & stats' },
  { key: 'notifications.manage', label: 'Thông báo', desc: 'Xem/đọc thông báo' },
  { key: 'roles.manage', label: 'Quản trị role', desc: 'Tạo/sửa/xóa role' },
];

const RolePermissions: React.FC = () => {
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedRoleKey, setSelectedRoleKey] = useState<string | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [form] = Form.useForm();

  const selectedRole = useMemo(
    () => roles.find((r) => r.key === selectedRoleKey) || null,
    [roles, selectedRoleKey]
  );

  const loadRoles = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/roles');
      const list = (res as any).data as RoleItem[];
      setRoles(list || []);
      if (!selectedRoleKey && list?.length) {
        setSelectedRoleKey(list[0].key);
      }
    } catch (error) {
      console.error('Fetch roles failed', error);
      message.error('Không tải được danh sách role');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoles();
  }, []);

  const handleCreateRole = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      await axiosClient.post('/roles', {
        key: values.key,
        name: values.name,
        description: values.description,
        permissions: [],
      });
      message.success('Tạo role thành công');
      setCreateModalOpen(false);
      form.resetFields();
      await loadRoles();
      setSelectedRoleKey(values.key);
    } catch (error: any) {
      if (error?.errorFields) {
        return;
      }
      console.error('Create role failed', error);
      message.error('Tạo role thất bại (key có thể đã tồn tại hoặc thiếu quyền)');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRole = async (roleKey: string) => {
    setSaving(true);
    try {
      await axiosClient.delete(`/roles/${roleKey}`);
      message.success('Đã xóa role');
      await loadRoles();
      if (selectedRoleKey === roleKey) {
        setSelectedRoleKey(roles.find((r) => r.key !== roleKey)?.key || null);
      }
    } catch (error) {
      console.error('Delete role failed', error);
      message.error('Xóa role thất bại');
    } finally {
      setSaving(false);
    }
  };

  const togglePermission = async (perm: PermissionKey, checked: boolean) => {
    if (!selectedRole) return;
    setSaving(true);
    try {
      const nextPerms = checked
        ? Array.from(new Set([...(selectedRole.permissions || []), perm]))
        : (selectedRole.permissions || []).filter((p) => p !== perm);
      await axiosClient.put(`/roles/${selectedRole.key}`, { permissions: nextPerms });
      message.success('Đã lưu quyền');
      await loadRoles();
      setSelectedRoleKey(selectedRole.key);
    } catch (error) {
      console.error('Update role permission failed', error);
      message.error('Lưu quyền thất bại');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ padding: 8 }}>
      <Row gutter={[16, 16]}>
        <Col xs={24} md={8}>
          <Card
            title="Danh sách role"
            extra={
              <Button type="primary" size="small" onClick={() => setCreateModalOpen(true)}>
                Tạo role
              </Button>
            }
            loading={loading}
          >
            <List
              dataSource={roles}
              renderItem={(role) => (
                <List.Item
                  style={{
                    cursor: 'pointer',
                    background: selectedRoleKey === role.key ? '#f0f5ff' : undefined,
                    borderRadius: 8,
                    padding: '8px 12px',
                  }}
                  onClick={() => setSelectedRoleKey(role.key)}
                  actions={
                    role.key !== 'admin'
                      ? [
                          <Popconfirm
                            key="del"
                            title="Xóa role?"
                            onConfirm={() => handleDeleteRole(role.key)}
                          >
                            <Button type="link" danger size="small">
                              Xóa
                            </Button>
                          </Popconfirm>,
                        ]
                      : undefined
                  }
                >
                  <List.Item.Meta
                    title={
                      <Space>
                        <Tag color="blue">{role.key}</Tag>
                        <Text strong>{role.name}</Text>
                      </Space>
                    }
                    description={
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {role.description || 'Không có mô tả'}
                      </Text>
                    }
                  />
                </List.Item>
              )}
            />
          </Card>
        </Col>

        <Col xs={24} md={16}>
          <Card
            title={
              <Space>
                <Title level={4} style={{ margin: 0 }}>
                  Quyền role
                </Title>
                {selectedRole && (
                  <Tag color="blue">{selectedRole.name || selectedRole.key}</Tag>
                )}
              </Space>
            }
            loading={loading || saving}
          >
            {!selectedRole && <Text>Chọn một role để chỉnh quyền</Text>}
            {selectedRole && (
              <>
                <Paragraph type="secondary">
                  Bật/tắt quyền cho role <strong>{selectedRole.name || selectedRole.key}</strong>
                </Paragraph>
                <Divider style={{ margin: '12px 0' }} />
                <div style={{ display: 'grid', gap: 12 }}>
                  {features.map((f) => (
                    <div
                      key={f.key}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 12px',
                        border: '1px solid #f0f0f0',
                        borderRadius: 8,
                      }}
                    >
                      <div>
                        <Text strong>{f.label}</Text>
                        {f.desc && (
                          <div style={{ color: '#888', fontSize: 12 }}>{f.desc}</div>
                        )}
                      </div>
                      <Switch
                        checked={selectedRole.permissions?.includes(f.key)}
                        onChange={(checked) => togglePermission(f.key, checked)}
                      />
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>
        </Col>
      </Row>
      <Modal
        title="Tạo role mới"
        open={createModalOpen}
        onOk={handleCreateRole}
        confirmLoading={saving}
        onCancel={() => setCreateModalOpen(false)}
        okText="Tạo"
        cancelText="Hủy"
      >
        <Form layout="vertical" form={form}>
          <Form.Item
            label="Key (viết liền, chữ thường)"
            name="key"
            rules={[
              { required: true, message: 'Nhập key' },
              { pattern: /^[a-z0-9_-]+$/, message: 'Chỉ chữ thường, số, - hoặc _' },
            ]}
          >
            <Input placeholder="vd: it, tech" />
          </Form.Item>
          <Form.Item
            label="Tên hiển thị"
            name="name"
            rules={[{ required: true, message: 'Nhập tên hiển thị' }]}
          >
            <Input placeholder="vd: IT Team" />
          </Form.Item>
          <Form.Item label="Mô tả" name="description">
            <Input.TextArea rows={3} placeholder="Mô tả ngắn cho role" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default RolePermissions;
