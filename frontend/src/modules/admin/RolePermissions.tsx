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
  Divider,
  Modal,
  Form,
  Input,
} from 'antd';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import type { PermissionKey, RoleItem } from '../../types/admin';
import '../../styles/admin-role-permissions.css';

const { Paragraph, Text, Title } = Typography;

const adminKeys: PermissionKey[] = [
  'configs.manage',
  'devices.manage',
  'devices.expiring.manage',
  'brands.manage',
  'categories.manage',
  'customers.manage',
  'roles.manage',
];

const clientKeys: PermissionKey[] = [
  'client.overview.view',
  'client.products.view',
  'client.customers.view',
  'client.expiring.view',
];


const RolePermissions: React.FC = () => {
  const { t } = useTranslation();
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedRoleKey, setSelectedRoleKey] = useState<string | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [editForm] = Form.useForm();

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
      message.error(t('admin.role_permissions.msg.fetch_error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoles();
  }, [t]);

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
      message.success(t('admin.role_permissions.msg.create_success'));
      setCreateModalOpen(false);
      form.resetFields();
      await loadRoles();
      setSelectedRoleKey(values.key);
    } catch (error: any) {
      if (error?.errorFields) {
        return;
      }
      console.error('Create role failed', error);
      message.error(t('admin.role_permissions.msg.create_error'));
    } finally {
      setSaving(false);
    }
  };

  const handleOpenEdit = (role: RoleItem) => {
    editForm.setFieldsValue({
      key: role.key,
      name: role.name,
      description: role.description,
    });
    setEditModalOpen(true);
  };

  const handleEditRole = async () => {
    try {
      const values = await editForm.validateFields();
      setSaving(true);
      await axiosClient.put(`/roles/${values.key}`, {
        name: values.name,
        description: values.description,
      });
      message.success(t('admin.role_permissions.msg.save_success'));
      setEditModalOpen(false);
      await loadRoles();
      setSelectedRoleKey(values.key);
    } catch (error: any) {
      if (error?.errorFields) return;
      console.error('Edit role failed', error);
      message.error(t('admin.role_permissions.msg.save_error'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRole = async (roleKey: string) => {
    setSaving(true);
    try {
      await axiosClient.delete(`/roles/${roleKey}`);
      message.success(t('admin.role_permissions.msg.delete_success'));
      await loadRoles();
      if (selectedRoleKey === roleKey) {
        setSelectedRoleKey(roles.find((r) => r.key !== roleKey)?.key || null);
      }
    } catch (error) {
      console.error('Delete role failed', error);
      message.error(t('admin.role_permissions.msg.delete_error'));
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
      console.log('Toggling permission:', { perm, checked, nextPerms });
      await axiosClient.put(`/roles/${selectedRole.key}`, { permissions: nextPerms });
      message.success(t('admin.role_permissions.msg.save_success'));
      await loadRoles();
      setSelectedRoleKey(selectedRole.key);
      // Trigger event to notify AdminLayout to reload permissions
      window.dispatchEvent(new CustomEvent('rolePermissionsUpdated', {
        detail: { roleKey: selectedRole.key, permissions: nextPerms }
      }));
      console.log('Permission update event dispatched');
    } catch (error) {
      console.error('Update role permission failed', error);
      message.error(t('admin.role_permissions.msg.save_error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="role-permissions-container">
      <Row gutter={[16, 16]}>
        <Col xs={24} md={8}>
          <Card
            title={t('admin.role_permissions.role_list')}
            extra={
              <Button type="primary" size="small" onClick={() => setCreateModalOpen(true)}>
                {t('admin.role_permissions.create_role')}
              </Button>
            }
            loading={loading}
          >
            <div className="role-list">
              {roles.map((role) => (
                <div
                  key={role.key}
                  className={`role-list-item ${selectedRoleKey === role.key ? 'selected' : ''}`}
                  onClick={() => setSelectedRoleKey(role.key)}
                >
                  <div className="role-list-item-meta">
                    <div style={{ marginBottom: 4 }}>
                      <Space wrap>
                        <Tag color="blue">{role.key}</Tag>
                        <Text strong>{role.name}</Text>
                      </Space>
                    </div>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {role.description || t('admin.role_permissions.no_description')}
                    </Text>
                  </div>
                  {role.key !== 'admin' && (
                    <div className="role-list-item-actions">
                      <Button
                        type="link"
                        size="small"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenEdit(role);
                        }}
                      >
                        {t('common.edit')}
                      </Button>
                      <Popconfirm
                        title={t('admin.role_permissions.delete_role_confirm')}
                        onConfirm={(e) => {
                          e?.stopPropagation?.();
                          handleDeleteRole(role.key);
                        }}
                      >
                        <Button type="link" danger size="small">
                          {t('common.delete')}
                        </Button>
                      </Popconfirm>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </Col>

        <Col xs={24} md={16}>
          <Card
            title={
              <Space>
                <Title level={4} style={{ margin: 0 }}>
                  {t('admin.role_permissions.permissions_for')}
                </Title>
                {selectedRole && (
                  <Tag color="blue">{selectedRole.name || selectedRole.key}</Tag>
                )}
              </Space>
            }
            loading={loading || saving}
          >
            {!selectedRole && <Text>{t('admin.role_permissions.select_role_hint')}</Text>}
            {selectedRole && (
              <>
                <Paragraph type="secondary">
                  {t('admin.role_permissions.toggle_hint')} <strong>{selectedRole.name || selectedRole.key}</strong>
                </Paragraph>
                <Divider style={{ margin: '12px 0' }} />
                <div style={{ display: 'grid', gap: 24 }}>
                  {/* Admin Portal Group */}
                  <div>
                    <Divider orientation="left" style={{ borderColor: '#d9d9d9', color: '#1890ff' }}>
                      {t('admin.role_permissions.groups.admin_portal')}
                    </Divider>
                    <div style={{ display: 'grid', gap: 12 }}>
                      {adminKeys.map((key) => {
                        const normalized = key.split('.').join('_');
                        const labelKey = `admin.role_permissions.features.${normalized}_label`;
                        const descKey = `admin.role_permissions.features.${normalized}_desc`;
                        return (
                          <div key={key} className="permission-row">
                            <div className="permission-info">
                              <Text className="permission-label">{t(labelKey as any)}</Text>
                              <div className="permission-desc">{t(descKey as any)}</div>
                            </div>
                            <Switch
                              checked={selectedRole.permissions?.includes(key)}
                              onChange={(checked) => togglePermission(key, checked)}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Client Portal Group */}
                  <div>
                    <Divider orientation="left" style={{ borderColor: '#d9d9d9', color: '#52c41a' }}>
                      {t('admin.role_permissions.groups.client_portal')}
                    </Divider>
                    <div style={{ display: 'grid', gap: 12 }}>
                      {clientKeys.map((key) => {
                        const normalized = key.split('.').join('_');
                        const labelKey = `admin.role_permissions.features.${normalized}_label`;
                        const descKey = `admin.role_permissions.features.${normalized}_desc`;
                        return (
                          <div key={key} className="permission-row">
                            <div className="permission-info">
                              <Text className="permission-label">{t(labelKey as any)}</Text>
                              <div className="permission-desc">{t(descKey as any)}</div>
                            </div>
                            <Switch
                              checked={selectedRole.permissions?.includes(key)}
                              onChange={(checked) => togglePermission(key, checked)}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </>
            )}
          </Card>
        </Col>
      </Row>
      <Modal
        title={t('admin.role_permissions.edit_role')}
        open={editModalOpen}
        onOk={handleEditRole}
        confirmLoading={saving}
        onCancel={() => setEditModalOpen(false)}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
      >
        <Form layout="vertical" form={editForm}>
          <Form.Item label={t('admin.role_permissions.role_key')} name="key">
            <Input disabled />
          </Form.Item>
          <Form.Item
            label={t('admin.role_permissions.role_name')}
            name="name"
            rules={[{ required: true, message: t('admin.role_permissions.msg.name_required') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item label={t('admin.role_permissions.role_description')} name="description">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        title={t('admin.role_permissions.create_modal_title')}
        open={createModalOpen}
        onOk={handleCreateRole}
        confirmLoading={saving}
        onCancel={() => setCreateModalOpen(false)}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
      >
        <Form layout="vertical" form={form}>
          <Form.Item
            label={t('admin.role_permissions.key_label')}
            name="key"
            rules={[
              { required: true, message: t('admin.role_permissions.key_required') },
              { pattern: /^[a-z0-9_-]+$/, message: t('admin.role_permissions.key_pattern') },
            ]}
          >
            <Input placeholder={t('admin.role_permissions.key_placeholder')} />
          </Form.Item>
          <Form.Item
            label={t('admin.role_permissions.name_label')}
            name="name"
            rules={[{ required: true, message: t('admin.role_permissions.name_required') }]}
          >
            <Input placeholder={t('admin.role_permissions.name_placeholder')} />
          </Form.Item>
          <Form.Item label={t('admin.role_permissions.desc_label')} name="description">
            <Input.TextArea rows={3} placeholder={t('admin.role_permissions.desc_placeholder')} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default RolePermissions;
