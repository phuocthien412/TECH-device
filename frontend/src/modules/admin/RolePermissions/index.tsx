import React, { useEffect, useMemo, useState } from 'react';
import { Edit, Plus, Trash2, Shield, Lock } from 'lucide-react';
import axiosClient from '../../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import type { PermissionKey, RoleItem } from '../../../types/admin';
import '../../../styles/admin/role-permission/admin-role-permissions.css';
import Card from '../../../components/ui/Card';
import Tag from '../../../components/ui/Tag';
import Divider from '../../../components/ui/Divider';
import Spinner from '../../../components/ui/Spinner';
import { notificationService } from '../../../services/notificationService';
import { useAppStore } from '../../../store/useAppStore';
import RoleFormModal from './components/RoleFormModal';
import PermissionGroup from './components/PermissionGroup';
import type { RoleFormState, RoleFormErrors } from './components/RoleFormModal';

type PermissionNode = { key: PermissionKey; children?: PermissionKey[] };

const systemKeys: (PermissionKey | PermissionNode)[] = [
    'configs.manage',
    'prompts.manage',
    {
        key: 'email.manage',
        children: ['configs.notifications.manage', 'configs.notifications.test', 'smtp.manage', 'expiry.email.manage'],
    },
    'settings.export',
    'settings.backup',
    'maintenance.manage',
];

const hrKeys: (PermissionKey | PermissionNode)[] = [
    {
        key: 'employees.manage',
        children: ['employees.create', 'employees.edit', 'employees.delete'],
    },
    {
        key: 'departments.manage',
        children: ['departments.create', 'departments.edit', 'departments.delete'],
    },
];

const assetKeys: (PermissionKey | PermissionNode)[] = [
    {
        key: 'devices.manage',
        children: ['devices.create', 'devices.edit', 'devices.delete', 'devices.expiring.manage'],
    },
    {
        key: 'cmp.devices.manage',
        children: ['cmp.devices.create', 'cmp.devices.edit', 'cmp.devices.delete', 'cmp.comparison.manage'],
    },
    {
        key: 'brands.manage',
        children: ['brands.create', 'brands.edit', 'brands.delete'],
    },
    {
        key: 'categories.manage',
        children: ['categories.create', 'categories.edit', 'categories.delete'],
    },
];

const serviceKeys: (PermissionKey | PermissionNode)[] = [
    {
        key: 'customers.manage',
        children: ['customers.create', 'customers.edit', 'customers.delete'],
    },
    {
        key: 'service.calendar.manage',
        children: ['service.calendar.create', 'service.calendar.delete'],
    },
];

const clientKeys: PermissionKey[] = [
    'client.overview.view',
    'client.products.view',
    'client.customers.view',
    'client.expiring.view',
    'client.comparison.view',
];

const EMPTY_FORM: RoleFormState = { key: '', name: '', description: '' };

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
    const [createForm, setCreateForm] = useState<RoleFormState>(EMPTY_FORM);
    const [editForm, setEditForm] = useState<RoleFormState>(EMPTY_FORM);
    const [createErrors, setCreateErrors] = useState<RoleFormErrors>({});
    const [editErrors, setEditErrors] = useState<RoleFormErrors>({});
    const roleFetchingRef = React.useRef(false);
    const deptFetchingRef = React.useRef(false);

    const filteredRoles = useMemo(() => {
        if (!user?.role) return roles;
        return roles.filter((r) => r.key !== user.role);
    }, [roles, user?.role]);

    const selectedRole = useMemo(
        () => filteredRoles.find((r) => r.key === selectedRoleKey) || null,
        [filteredRoles, selectedRoleKey]
    );

    const loadRoles = async () => {
        if (roleFetchingRef.current) return;
        roleFetchingRef.current = true;
        setLoading(true);
        try {
            const res = await axiosClient.get('/roles');
            const list = (res as any).data as RoleItem[];
            setRoles(list || []);
            const available = user?.role ? list.filter((r) => r.key !== user.role) : list;
            if (!selectedRoleKey && available?.length) {
                setSelectedRoleKey(available[0].key);
            } else if (selectedRoleKey && user?.role && selectedRoleKey === user.role) {
                setSelectedRoleKey(available?.length ? available[0].key : null);
            }
        } catch (error) {
            console.error('Fetch roles failed', error);
            notificationService.alert(t('admin.role_permissions.msg.fetch_error'), t('admin.role_permissions.msg.fetch_error'), 'error');
        } finally {
            setLoading(false);
            roleFetchingRef.current = false;
        }
    };

    const loadDepartments = async () => {
        if (deptFetchingRef.current) return;
        deptFetchingRef.current = true;
        try {
            const res = await axiosClient.get('/departments');
            setDepartments((res as any).data || []);
        } catch (error) {
            console.error('Fetch departments failed', error);
        } finally {
            deptFetchingRef.current = false;
        }
    };

    useEffect(() => { loadRoles(); loadDepartments(); }, [t, user?.role]);

    const validateRole = (values: RoleFormState, isCreate: boolean): RoleFormErrors => {
        const nextErrors: RoleFormErrors = {};
        if (isCreate) {
            if (!values.key.trim()) nextErrors.key = t('admin.role_permissions.key_required');
            else if (!/^[a-z0-9_-]+$/.test(values.key)) nextErrors.key = t('admin.role_permissions.key_pattern');
        }
        if (!values.name.trim()) nextErrors.name = t('admin.role_permissions.name_required');
        return nextErrors;
    };

    const handleFormChange = (formSetter: React.Dispatch<React.SetStateAction<RoleFormState>>, errorSetter: React.Dispatch<React.SetStateAction<RoleFormErrors>>) =>
        (field: keyof RoleFormState, value: string) => {
            formSetter((prev) => ({ ...prev, [field]: value }));
            errorSetter((prev) => ({ ...prev, [field]: undefined }));
        };

    const handleCreateRole = async () => {
        const nextErrors = validateRole(createForm, true);
        if (Object.keys(nextErrors).length) { setCreateErrors(nextErrors); return; }
        try {
            setSaving(true);
            await axiosClient.post('/roles', { key: createForm.key, name: createForm.name, description: createForm.description, department_id: createForm.department_id, permissions: [] });
            notificationService.alert(t('admin.role_permissions.msg.create_success'), t('admin.role_permissions.msg.create_success'), 'success');
            const newKey = createForm.key;
            setCreateModalOpen(false);
            setCreateForm(EMPTY_FORM);
            setCreateErrors({});
            await loadRoles();
            setSelectedRoleKey(newKey);
        } catch (error: any) {
            console.error('Create role failed', error);
            notificationService.alert(t('admin.role_permissions.msg.create_error'), t('admin.role_permissions.msg.create_error'), 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleOpenEdit = (role: RoleItem) => {
        setEditForm({ key: role.key, name: role.name || '', description: role.description || '', department_id: role.department_id });
        setEditErrors({});
        setEditModalOpen(true);
    };

    const handleEditRole = async () => {
        const nextErrors = validateRole(editForm, false);
        if (Object.keys(nextErrors).length) { setEditErrors(nextErrors); return; }
        try {
            setSaving(true);
            await axiosClient.put(`/roles/${editForm.key}`, { name: editForm.name, description: editForm.description, department_id: editForm.department_id });
            notificationService.alert(t('admin.role_permissions.msg.save_success'), t('admin.role_permissions.msg.save_success'), 'success');
            setEditModalOpen(false);
            await loadRoles();
            setSelectedRoleKey(editForm.key);
        } catch (error: any) {
            console.error('Edit role failed', error);
            notificationService.alert(t('admin.role_permissions.msg.save_error'), t('admin.role_permissions.msg.save_error'), 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteRole = async (roleKey: string) => {
        const result = await notificationService.confirm(t('admin.role_permissions.delete_role_confirm'), t('admin.role_permissions.delete_role_confirm'));
        if (!result.isConfirmed) return;
        setSaving(true);
        try {
            await axiosClient.delete(`/roles/${roleKey}`);
            notificationService.alert(t('admin.role_permissions.msg.delete_success'), t('admin.role_permissions.msg.delete_success'), 'success');
            await loadRoles();
            if (selectedRoleKey === roleKey) {
                const available = user?.role ? roles.filter((r) => r.key !== user.role && r.key !== roleKey) : roles.filter((r) => r.key !== roleKey);
                setSelectedRoleKey(available.length > 0 ? available[0].key : null);
            }
        } catch (error) {
            console.error('Delete role failed', error);
            notificationService.alert(t('admin.role_permissions.msg.delete_error'), t('admin.role_permissions.msg.delete_error'), 'error');
        } finally {
            setSaving(false);
        }
    };

    const togglePermission = async (perm: PermissionKey, checked: boolean) => {
        if (!selectedRole) return;
        setSaving(true);
        try {
            // Find children of perm if it is a parent node across all groups
            const allKeys = [...systemKeys, ...hrKeys, ...assetKeys, ...serviceKeys];
            const parentNode = allKeys.find(
                (k): k is PermissionNode => typeof k === 'object' && k.key === perm
            );
            const affectedKeys: PermissionKey[] = parentNode?.children
                ? [perm, ...parentNode.children]
                : [perm];

            const nextPerms = checked
                ? Array.from(new Set([...(selectedRole.permissions || []), ...affectedKeys]))
                : (selectedRole.permissions || []).filter((p) => !affectedKeys.includes(p));
            await axiosClient.put(`/roles/${selectedRole.key}`, { permissions: nextPerms });
            notificationService.alert(t('admin.role_permissions.msg.save_success'), t('admin.role_permissions.msg.save_success'), 'success');
            await loadRoles();
            setSelectedRoleKey(selectedRole.key);
            window.dispatchEvent(new CustomEvent('rolePermissionsUpdated', { detail: { roleKey: selectedRole.key, permissions: nextPerms } }));
        } catch (error) {
            console.error('Update role permission failed', error);
            notificationService.alert(t('admin.role_permissions.msg.save_error'), t('admin.role_permissions.msg.save_error'), 'error');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="role-permissions-container">
            <div className="role-permissions-grid">
                {/* Role list */}
                <Card
                    title={
                        <div className="role-permission-title-wrapper">
                            <div className="role-permission-title-icon"><Shield size={20} /></div>
                            <div><h3>{t('admin.role_permissions.role_list')}</h3></div>
                        </div>
                    }
                    className="role-card"
                    extra={
                        <button type="button" className="ui-button ui-button-primary role-add-button" onClick={() => setCreateModalOpen(true)} title={t('admin.role_permissions.create_role')}>
                            <Plus size={20} />
                        </button>
                    }
                >
                    {loading ? (
                        <div className="role-loading"><Spinner size={28} /></div>
                    ) : (
                        <div className="role-list">
                            {filteredRoles.map((role) => (
                                <div key={role.key} className={`role-list-item ${selectedRoleKey === role.key ? 'selected' : ''}`} onClick={() => setSelectedRoleKey(role.key)}>
                                    <div className="role-list-item-meta">
                                        <div className="role-list-item-header">
                                            <Tag tone="blue">{role.key}</Tag>
                                            <span className="role-list-item-name">{role.name}</span>
                                        </div>
                                        <span className="role-list-item-desc">{role.description || t('admin.role_permissions.no_description')}</span>
                                    </div>
                                    {role.key !== 'admin' && (
                                        <div className="role-list-item-actions">
                                            <button type="button" className="role-link-button" onClick={(e) => { e.stopPropagation(); handleOpenEdit(role); }} title={t('common.edit')}>
                                                <Edit size={16} />
                                            </button>
                                            <button type="button" className="role-link-button danger" onClick={(e) => { e.stopPropagation(); handleDeleteRole(role.key); }} title={t('common.delete')}>
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </Card>

                {/* Permissions panel */}
                <Card
                    title={
                        <div className="role-permission-title-wrapper">
                            <div className="role-permission-title-icon"><Lock size={20} /></div>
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
                    {(loading || saving) && <div className="role-saving"><Spinner size={24} /></div>}
                    {!selectedRole && <span>{t('admin.role_permissions.select_role_hint')}</span>}
                    {selectedRole && (
                        <>
                            <p className="role-permissions-hint">
                                {t('admin.role_permissions.toggle_hint')} <strong>{selectedRole.name || selectedRole.key}</strong>
                            </p>
                            <Divider className="role-divider" />
                            <div className="role-permissions-groups">
                                <PermissionGroup
                                    title={t('admin.role_permissions.groups.system', 'Quản trị Hệ thống')}
                                    titleClass="admin"
                                    keys={systemKeys}
                                    activePermissions={selectedRole.permissions || []}
                                    onToggle={togglePermission}
                                />
                                <PermissionGroup
                                    title={t('admin.role_permissions.groups.hr', 'Quản trị Nhân sự & Phòng ban')}
                                    titleClass="admin"
                                    keys={hrKeys}
                                    activePermissions={selectedRole.permissions || []}
                                    onToggle={togglePermission}
                                />
                                <PermissionGroup
                                    title={t('admin.role_permissions.groups.assets', 'Quản lý Tài sản & Thiết bị')}
                                    titleClass="admin"
                                    keys={assetKeys}
                                    activePermissions={selectedRole.permissions || []}
                                    onToggle={togglePermission}
                                />
                                <PermissionGroup
                                    title={t('admin.role_permissions.groups.services', 'Dịch vụ & Khách hàng')}
                                    titleClass="admin"
                                    keys={serviceKeys}
                                    activePermissions={selectedRole.permissions || []}
                                    onToggle={togglePermission}
                                />
                                <PermissionGroup
                                    title={t('admin.role_permissions.groups.client_portal')}
                                    titleClass="client"
                                    keys={clientKeys}
                                    activePermissions={selectedRole.permissions || []}
                                    onToggle={togglePermission}
                                />
                            </div>
                        </>
                    )}
                </Card>
            </div>

            <RoleFormModal
                mode="edit"
                open={editModalOpen}
                form={editForm}
                errors={editErrors}
                departments={departments}
                saving={saving}
                onChange={handleFormChange(setEditForm, setEditErrors)}
                onConfirm={handleEditRole}
                onClose={() => setEditModalOpen(false)}
            />
            <RoleFormModal
                mode="create"
                open={createModalOpen}
                form={createForm}
                errors={createErrors}
                departments={departments}
                saving={saving}
                onChange={handleFormChange(setCreateForm, setCreateErrors)}
                onConfirm={handleCreateRole}
                onClose={() => setCreateModalOpen(false)}
            />
        </div>
    );
};

export default RolePermissions;
