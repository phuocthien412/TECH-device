// src/modules/admin/RolePermissions.tsx
// UI: List of roles on the left, selected role's permissions on the right
import React, { useEffect, useMemo, useState } from 'react';
import { Edit, Plus, Trash2, Shield, Lock } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import type { PermissionKey, RoleItem } from '../../types/admin';
import '../../styles/admin-role-permissions.css';
import Card from '../../components/ui/Card';
import Tag from '../../components/ui/Tag';
import Divider from '../../components/ui/Divider';
import Spinner from '../../components/ui/Spinner';
import Switch from '../../components/ui/Switch';
import Modal from '../../components/ui/Modal';
import { notificationService } from '../../services/notificationService';
import { useAppStore } from '../../store/useAppStore';

type PermissionNode = {
  key: PermissionKey;
  children?: PermissionKey[];
};

const adminKeys: (PermissionKey | PermissionNode)[] = [
  'configs.manage',
  {
    key: 'devices.manage',
    children: ['devices.expiring.manage', 'cmp.devices.manage', 'cmp.comparison.manage', 'brands.manage', 'categories.manage']
  },
  'service.calendar.manage',
  'customers.manage',
  'departments.manage',
  'roles.manage',
];

const clientKeys: PermissionKey[] = [
  'client.overview.view',
  'client.products.view',
  'client.customers.view',
  'client.expiring.view',
  'client.comparison.view',
];

type RoleFormState = {
  key: string;
  name: string;
  description: string;
  department_id?: string;
};

type RoleFormErrors = Partial<Record<keyof RoleFormState, string>>;

const RolePermissions: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAppStore();
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [departments, setDepartments] = useState<{ _id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedRoleKey, setSelectedRoleKey] = useState<string | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [createForm, setCreateForm] = useState<RoleFormState>({
    key: '',
    name: '',
    description: ''
  });
  const [editForm, setEditForm] = useState<RoleFormState>({
    key: '',
    name: '',
    description: ''
  });
  const [createErrors, setCreateErrors] = useState<RoleFormErrors>({});
  const [editErrors, setEditErrors] = useState<RoleFormErrors>({});

  // Filter out current user's role from the list
  const filteredRoles = useMemo(() => {
    if (!user?.role) return roles;
    return roles.filter((r) => r.key !== user.role);
  }, [roles, user?.role]);

  const selectedRole = useMemo(
    () => filteredRoles.find((r) => r.key === selectedRoleKey) || null,
    [filteredRoles, selectedRoleKey]
  );

  const loadRoles = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/roles');
      const list = (res as any).data as RoleItem[];
      setRoles(list || []);
      // Filter out current user's role when selecting default
      const availableRoles = user?.role ? list.filter((r) => r.key !== user.role) : list;
      if (!selectedRoleKey && availableRoles?.length) {
        setSelectedRoleKey(availableRoles[0].key);
      } else if (selectedRoleKey && user?.role && selectedRoleKey === user.role) {
        // If currently selected role is the user's own role, switch to first available
        if (availableRoles?.length) {
          setSelectedRoleKey(availableRoles[0].key);
        } else {
          setSelectedRoleKey(null);
        }
      }
    } catch (error) {
      console.error('Fetch roles failed', error);
      notificationService.alert(
        t('admin.role_permissions.msg.fetch_error'),
        t('admin.role_permissions.msg.fetch_error'),
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  const loadDepartments = async () => {
    try {
      const res = await axiosClient.get('/departments');
      setDepartments((res as any).data || []);
    } catch (error) {
      console.error('Fetch departments failed', error);
    }
  };

  useEffect(() => {
    loadRoles();
    loadDepartments();
  }, [t, user?.role]);

  const validateRole = (values: RoleFormState, isCreate: boolean): RoleFormErrors => {
    const nextErrors: RoleFormErrors = {};
    if (isCreate) {
      if (!values.key.trim()) {
        nextErrors.key = t('admin.role_permissions.key_required');
      } else if (!/^[a-z0-9_-]+$/.test(values.key)) {
        nextErrors.key = t('admin.role_permissions.key_pattern');
      }
    }
    if (!values.name.trim()) {
      nextErrors.name = t('admin.role_permissions.name_required');
    }
    return nextErrors;
  };

  const handleCreateRole = async () => {
    const nextErrors = validateRole(createForm, true);
    if (Object.keys(nextErrors).length) {
      setCreateErrors(nextErrors);
      return;
    }
    try {
      setSaving(true);
      await axiosClient.post('/roles', {
        key: createForm.key,
        name: createForm.name,
        description: createForm.description,
        department_id: createForm.department_id,
        permissions: [],
      });
      notificationService.alert(
        t('admin.role_permissions.msg.create_success'),
        t('admin.role_permissions.msg.create_success'),
        'success'
      );
      setCreateModalOpen(false);
      setCreateForm({ key: '', name: '', description: '' });
      setCreateErrors({});
      await loadRoles();
      setSelectedRoleKey(createForm.key);
    } catch (error: any) {
      console.error('Create role failed', error);
      notificationService.alert(
        t('admin.role_permissions.msg.create_error'),
        t('admin.role_permissions.msg.create_error'),
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleOpenEdit = (role: RoleItem) => {
    setEditForm({
      key: role.key,
      name: role.name || '',
      description: role.description || '',
      department_id: role.department_id
    });
    setEditErrors({});
    setEditModalOpen(true);
  };

  const handleEditRole = async () => {
    const nextErrors = validateRole(editForm, false);
    if (Object.keys(nextErrors).length) {
      setEditErrors(nextErrors);
      return;
    }
    try {
      setSaving(true);
      await axiosClient.put(`/roles/${editForm.key}`, {
        name: editForm.name,
        description: editForm.description,
        department_id: editForm.department_id,
      });
      notificationService.alert(
        t('admin.role_permissions.msg.save_success'),
        t('admin.role_permissions.msg.save_success'),
        'success'
      );
      setEditModalOpen(false);
      await loadRoles();
      setSelectedRoleKey(editForm.key);
    } catch (error: any) {
      console.error('Edit role failed', error);
      notificationService.alert(
        t('admin.role_permissions.msg.save_error'),
        t('admin.role_permissions.msg.save_error'),
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRole = async (roleKey: string) => {
    const result = await notificationService.confirm(
      t('admin.role_permissions.delete_role_confirm'),
      t('admin.role_permissions.delete_role_confirm')
    );
    if (!result.isConfirmed) return;

    setSaving(true);
    try {
      await axiosClient.delete(`/roles/${roleKey}`);
      notificationService.alert(
        t('admin.role_permissions.msg.delete_success'),
        t('admin.role_permissions.msg.delete_success'),
        'success'
      );
      await loadRoles();
      if (selectedRoleKey === roleKey) {
        const availableRoles = user?.role ? roles.filter((r) => r.key !== user.role && r.key !== roleKey) : roles.filter((r) => r.key !== roleKey);
        setSelectedRoleKey(availableRoles.length > 0 ? availableRoles[0].key : null);
      }
    } catch (error) {
      console.error('Delete role failed', error);
      notificationService.alert(
        t('admin.role_permissions.msg.delete_error'),
        t('admin.role_permissions.msg.delete_error'),
        'error'
      );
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
      notificationService.alert(
        t('admin.role_permissions.msg.save_success'),
        t('admin.role_permissions.msg.save_success'),
        'success'
      );
      await loadRoles();
      setSelectedRoleKey(selectedRole.key);
      window.dispatchEvent(new CustomEvent('rolePermissionsUpdated', {
        detail: { roleKey: selectedRole.key, permissions: nextPerms }
      }));
    } catch (error) {
      console.error('Update role permission failed', error);
      notificationService.alert(
        t('admin.role_permissions.msg.save_error'),
        t('admin.role_permissions.msg.save_error'),
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="role-permissions-container">
      <div className="role-permissions-grid">
        <Card
          title={
            <div className="role-permission-title-wrapper">
              <div className="role-permission-title-icon">
                <Shield size={20} />
              </div>
              <div>
                <h3>{t('admin.role_permissions.role_list')}</h3>
              </div>
            </div>
          }
          className="role-card"
          extra={
            <button
              type="button"
              className="ui-button ui-button-primary role-add-button"
              onClick={() => setCreateModalOpen(true)}
              title={t('admin.role_permissions.create_role')}
            >
              <Plus size={20} />
            </button>
          }
        >
          {loading ? (
            <div className="role-loading">
              <Spinner size={28} />
            </div>
          ) : (
            <div className="role-list">
              {filteredRoles.map((role) => (
                <div
                  key={role.key}
                  className={`role-list-item ${selectedRoleKey === role.key ? 'selected' : ''}`}
                  onClick={() => setSelectedRoleKey(role.key)}
                >
                  <div className="role-list-item-meta">
                    <div className="role-list-item-header">
                      <Tag tone="blue">{role.key}</Tag>
                      <span className="role-list-item-name">{role.name}</span>
                    </div>
                    <span className="role-list-item-desc">
                      {role.description || t('admin.role_permissions.no_description')}
                    </span>
                  </div>
                  {role.key !== 'admin' && (
                    <div className="role-list-item-actions">
                      <button
                        type="button"
                        className="role-link-button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenEdit(role);
                        }}
                        title={t('common.edit')}
                      >
                        <Edit size={16} />
                      </button>
                      <button
                        type="button"
                        className="role-link-button danger"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteRole(role.key);
                        }}
                        title={t('common.delete')}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card
          title={
            <div className="role-permission-title-wrapper">
              <div className="role-permission-title-icon">
                <Lock size={20} />
              </div>
              <div>
                <div className="ui-space">
                  <h3>{t('admin.role_permissions.permissions_for', 'Permissions')}</h3>
                  {selectedRole && <Tag tone="blue">{selectedRole.name || selectedRole.key}</Tag>}
                </div>
              </div>
            </div>
          }
          className="permissions-card"
        >
          {(loading || saving) && (
            <div className="role-saving">
              <Spinner size={24} />
            </div>
          )}
          {!selectedRole && <span>{t('admin.role_permissions.select_role_hint')}</span>}
          {selectedRole && (
            <>
              <p className="role-permissions-hint">
                {t('admin.role_permissions.toggle_hint')} <strong>{selectedRole.name || selectedRole.key}</strong>
              </p>
              <Divider className="role-divider" />
              <div className="role-permissions-groups">
                <div>
                  <div className="permission-group-title admin">
                    {t('admin.role_permissions.groups.admin_portal')}
                  </div>
                  <div className="permission-list">
                    {adminKeys.map((item) => {
                      const isNode = typeof item === 'object';
                      const permKey = isNode ? item.key : item;
                      const normalized = permKey.split('.').join('_');
                      const labelKey = `admin.role_permissions.features.${normalized}_label`;
                      const descKey = `admin.role_permissions.features.${normalized}_desc`;

                      return (
                        <div key={permKey} className="permission-group">
                          <div className="permission-row">
                            <div className="permission-info">
                              <span className="permission-label">{t(labelKey as any)}</span>
                              <div className="permission-desc">{t(descKey as any)}</div>
                            </div>
                            <Switch
                              checked={selectedRole.permissions?.includes(permKey) ?? false}
                              onChange={(checked) => togglePermission(permKey, checked)}
                            />
                          </div>
                          {isNode && item.children && item.children.length > 0 && (
                            <div className="permission-children">
                              {item.children.map((childKey) => {
                                const childNormalized = childKey.split('.').join('_');
                                const childLabelKey = `admin.role_permissions.features.${childNormalized}_label`;
                                const childDescKey = `admin.role_permissions.features.${childNormalized}_desc`;
                                return (
                                  <div key={childKey} className="permission-row permission-child">
                                    <div className="permission-info">
                                      <span className="permission-label">{t(childLabelKey as any)}</span>
                                      <div className="permission-desc">{t(childDescKey as any)}</div>
                                    </div>
                                    <Switch
                                      checked={selectedRole.permissions?.includes(childKey) ?? false}
                                      onChange={(checked) => togglePermission(childKey, checked)}
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="permission-group-title client">
                    {t('admin.role_permissions.groups.client_portal')}
                  </div>
                  <div className="permission-list">
                    {clientKeys.map((key) => {
                      const normalized = key.split('.').join('_');
                      const labelKey = `admin.role_permissions.features.${normalized}_label`;
                      const descKey = `admin.role_permissions.features.${normalized}_desc`;
                      return (
                        <div key={key} className="permission-row">
                          <div className="permission-info">
                            <span className="permission-label">{t(labelKey as any)}</span>
                            <div className="permission-desc">{t(descKey as any)}</div>
                          </div>
                          <Switch
                            checked={selectedRole.permissions?.includes(key) ?? false}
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
      </div>

      <Modal
        title={t('admin.role_permissions.edit_role')}
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        onConfirm={handleEditRole}
        confirmText={t('common.save')}
        cancelText={t('common.cancel')}
        loading={saving}
      >
        <div className="role-form">
          <label className="role-form-label">{t('admin.role_permissions.role_key')}</label>
          <input className="role-form-input" value={editForm.key} disabled />

          <label className="role-form-label">{t('admin.role_permissions.role_name')}</label>
          <input
            className={`role-form-input ${editErrors.name ? 'is-error' : ''}`}
            value={editForm.name}
            onChange={(e) => {
              setEditForm((prev) => ({ ...prev, name: e.target.value }));
              if (editErrors.name) setEditErrors((prev) => ({ ...prev, name: undefined }));
            }}
          />
          {editErrors.name && <span className="role-form-error">{editErrors.name}</span>}

          <label className="role-form-label">{t('admin.role_permissions.role_description')}</label>
          <textarea
            className="role-form-textarea"
            rows={3}
            value={editForm.description}
            onChange={(e) => setEditForm((prev) => ({ ...prev, description: e.target.value }))}
          />


          <label className="role-form-label">{t('hrm.department', 'Department')}</label>
          <select
            className="role-form-input"
            value={editForm.department_id || ''}
            onChange={(e) => setEditForm(prev => ({ ...prev, department_id: e.target.value || undefined }))}
          >
            <option value="">{t('common.none', 'None')}</option>
            {departments.map(d => (
              <option key={d._id} value={d._id}>{d.name}</option>
            ))}
          </select>
        </div>
      </Modal>

      <Modal
        title={t('admin.role_permissions.create_modal_title')}
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onConfirm={handleCreateRole}
        confirmText={t('common.save')}
        cancelText={t('common.cancel')}
        loading={saving}
      >
        <div className="role-form">
          <label className="role-form-label">{t('admin.role_permissions.key_label')}</label>
          <input
            className={`role-form-input ${createErrors.key ? 'is-error' : ''}`}
            value={createForm.key}
            onChange={(e) => {
              setCreateForm((prev) => ({ ...prev, key: e.target.value }));
              if (createErrors.key) setCreateErrors((prev) => ({ ...prev, key: undefined }));
            }}
            placeholder={t('admin.role_permissions.key_placeholder')}
          />
          {createErrors.key && <span className="role-form-error">{createErrors.key}</span>}

          <label className="role-form-label">{t('admin.role_permissions.name_label')}</label>
          <input
            className={`role-form-input ${createErrors.name ? 'is-error' : ''}`}
            value={createForm.name}
            onChange={(e) => {
              setCreateForm((prev) => ({ ...prev, name: e.target.value }));
              if (createErrors.name) setCreateErrors((prev) => ({ ...prev, name: undefined }));
            }}
            placeholder={t('admin.role_permissions.name_placeholder')}
          />
          {createErrors.name && <span className="role-form-error">{createErrors.name}</span>}

          <label className="role-form-label">{t('admin.role_permissions.desc_label')}</label>
          <textarea
            className="role-form-textarea"
            rows={3}
            value={createForm.description}
            onChange={(e) => setCreateForm((prev) => ({ ...prev, description: e.target.value }))}
            placeholder={t('admin.role_permissions.desc_placeholder')}
          />


          <label className="role-form-label">{t('hrm.department', 'Department')}</label>
          <select
            className="role-form-input"
            value={createForm.department_id || ''}
            onChange={(e) => setCreateForm(prev => ({ ...prev, department_id: e.target.value || undefined }))}
          >
            <option value="">{t('common.none', 'None')}</option>
            {departments.map(d => (
              <option key={d._id} value={d._id}>{d.name}</option>
            ))}
          </select>
        </div>
      </Modal>
    </div>
  );
};

export default RolePermissions;
