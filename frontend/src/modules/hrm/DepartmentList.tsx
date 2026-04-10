import React, { useEffect, useMemo, useState, useRef } from 'react';
import { Edit2, Plus, RefreshCw, Layers, Trash2, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import axiosClient from '../../api/axiosClient';
import type { RoleItem } from '../../types/admin';
import Select from '../../components/ui/Select';
import { useNotify } from '../../hooks/useNotify';
import { departmentApi, type Department, type DepartmentCreate, type DepartmentUpdate } from '../../api/departmentApi';
import { SimpleTable, type ColumnType } from '../../components/common/SimpleTable';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { usePermissions } from '../../hooks/usePermissions';
import { useAppStore } from '../../store/useAppStore';
import Tag from '../../components/ui/Tag';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import Empty from '../../components/ui/Empty';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import '../../styles/common/table/simple-table.css';
import '../../styles/admin/hrm/department-list.css';
import HighlightText from '../../components/common/HighlightText';
import SearchActionInput from '../../components/common/SearchActionInput';

const DepartmentList: React.FC = () => {
    const { t } = useTranslation();
    const { notify, contextHolder } = useNotify();
    const { confirm } = useConfirmPopup();
    const { user } = useAppStore();
    const { hasPermission } = usePermissions(user?.role || null);

    const [departments, setDepartments] = useState<Department[]>([]);
    const [loading, setLoading] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [editingDept, setEditingDept] = useState<Department | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    // Form state
    const [formName, setFormName] = useState('');
    const [formDesc, setFormDesc] = useState('');
    const [formErrors, setFormErrors] = useState<{ name?: string }>({});

    const [roleModalVisible, setRoleModalVisible] = useState(false);
    const [roles, setRoles] = useState<RoleItem[]>([]);
    const [rolesLoading, setRolesLoading] = useState(false);
    const [selectedDeptForRoles, setSelectedDeptForRoles] = useState<Department | null>(null);
    const [roleToAssign, setRoleToAssign] = useState<string>('');
    const hasInitialized = useRef(false);

    useEffect(() => {
        if (!hasInitialized.current) {
            hasInitialized.current = true;
            fetchDepartments();
        }
    }, []);

    const fetchDepartments = async () => {
        setLoading(true);
        try {
            const data = await departmentApi.getAll();
            setDepartments(data);
        } catch (error) {
            console.error(error);
            notify('error', t('common.error'), t('hrm.departments.fetch_error', 'Failed to fetch departments'));
        } finally {
            setLoading(false);
        }
    };

    const fetchRoles = async () => {
        setRolesLoading(true);
        try {
            const res = await axiosClient.get('/roles');
            setRoles((res as any).data || []);
        } catch (error) {
            console.error(error);
            notify('error', t('common.error'), t('hrm.departments.fetch_roles_error', 'Failed to fetch roles'));
        } finally {
            setRolesLoading(false);
        }
    };

    const handleOpenCreate = () => {
        setEditingDept(null);
        setFormName('');
        setFormDesc('');
        setFormErrors({});
        setModalVisible(true);
    };

    const handleOpenEdit = (dept: Department) => {
        setEditingDept(dept);
        setFormName(dept.name);
        setFormDesc(dept.description || '');
        setFormErrors({});
        setModalVisible(true);
    };

    const handleOpenManageRoles = (dept: Department) => {
        setSelectedDeptForRoles(dept);
        setRoleToAssign('');
        fetchRoles();
        setRoleModalVisible(true);
    };

    const handleDelete = (dept: Department) => {
        confirm({
            title: t('common.confirm_delete'),
            content: t('hrm.departments.delete_confirm', { name: dept.name }),
            onConfirm: async () => {
                try {
                    await departmentApi.delete(dept._id);
                    notify('success', t('common.success'), t('hrm.departments.delete_success', 'Department deleted'));
                    fetchDepartments();
                } catch (error) {
                    notify('error', t('common.error'), t('hrm.departments.delete_error', 'Failed to delete department'));
                }
            }
        });
    };

    const handleSubmit = async () => {
        if (!formName.trim()) {
            setFormErrors({ name: t('common.required', 'Required') });
            return;
        }

        setSubmitting(true);
        try {
            if (editingDept) {
                const payload: DepartmentUpdate = {
                    name: formName,
                    description: formDesc
                };
                await departmentApi.update(editingDept._id, payload);
                notify('success', t('common.success'), t('hrm.departments.update_success', 'Department updated'));
            } else {
                const payload: DepartmentCreate = {
                    name: formName,
                    description: formDesc
                    // code is auto-generated
                };
                await departmentApi.create(payload);
                notify('success', t('common.success'), t('hrm.departments.create_success', 'Department created'));
            }
            setModalVisible(false);
            fetchDepartments();
        } catch (error: any) {
            notify('error', t('common.error'), error?.response?.data?.detail || t('common.error_occurred'));
        } finally {
            setSubmitting(false);
        }
    };

    const handleAssignRole = async () => {
        if (!selectedDeptForRoles || !roleToAssign) return;
        setSubmitting(true);
        try {
            await axiosClient.put(`/roles/${roleToAssign}`, {
                department_id: selectedDeptForRoles._id
            });
            notify('success', t('common.success'), t('hrm.departments.role_assigned', 'Role assigned successfully'));
            setRoleToAssign('');
            await fetchRoles();
            fetchDepartments(); // Update counts
        } catch (error) {
            notify('error', t('common.error'), t('hrm.departments.role_assign_error', 'Failed to assign role'));
        } finally {
            setSubmitting(false);
        }
    };

    const handleRemoveRole = async (roleKey: string) => {
        setSubmitting(true);
        try {
            await axiosClient.put(`/roles/${roleKey}`, {
                department_id: null
            });
            notify('success', t('common.success'), t('hrm.departments.role_removed', 'Role removed successfully'));
            await fetchRoles();
            fetchDepartments(); // Update counts
        } catch (error) {
            notify('error', t('common.error'), t('hrm.departments.role_remove_error', 'Failed to remove role'));
        } finally {
            setSubmitting(false);
        }
    };

    const filteredDepartments = useMemo(() => {
        const q = searchQuery.toLowerCase().trim();
        if (!q) return departments;
        return departments.filter(d => 
            (d.name || '').toLowerCase().includes(q) ||
            (d.code || '').toLowerCase().includes(q) ||
            (d.description || '').toLowerCase().includes(q)
        );
    }, [departments, searchQuery]);

    const columns: ColumnType<Department>[] = useMemo(() => [
        {
            title: t('hrm.departments.code', 'Code'),
            key: 'code',
            width: 120,
            render: (_, record) => (
                <Tag tone="blue" style={{ fontWeight: 600 }}>
                    <HighlightText text={record.code} query={searchQuery} />
                </Tag>
            ),
        },
        {
            title: t('hrm.departments.name', 'Name'),
            key: 'name',
            width: 250,
            render: (_, record) => (
                <div className="dept-name-cell">
                    <div className="dept-name-icon">
                        <Layers size={18} />
                    </div>
                    <span className="dept-name-text">
                        <HighlightText text={record.name} query={searchQuery} />
                    </span>
                </div>
            ),
        },
        {
            title: t('hrm.departments.description', 'Description'),
            key: 'description',
            render: (_, record) => (
                <span className="dept-desc-text">
                    {record.description || '-'}
                </span>
            ),
        },
        {
            title: t('hrm.departments.role_count', 'Roles'),
            key: 'role_count',
            width: 100,
            render: (_, record) => (
                <div className="dept-role-wrapper">
                    <div className={`dept-status-dot ${(record.role_count || 0) > 0 ? 'active' : 'inactive'}`} />
                    <span className="dept-role-text">
                        {record.role_count || 0} {t('hrm.roles', 'Roles')}
                    </span>
                </div>
            ),
        },
        {
            title: t('hrm.departments.actions', 'Actions'),
            key: 'actions',
            width: 160,
            render: (_, record) => (
                <div className="dept-actions">
                    {hasPermission('departments.edit') && (
                        <Button
                            variant="text"
                            icon={<Users size={16} />}
                            onClick={() => handleOpenManageRoles(record)}
                            title={t('hrm.departments.manage_roles', 'Manage Roles')}
                            className="text-primary"
                        />
                    )}
                    {hasPermission('departments.edit') && (
                        <Button
                            variant="text"
                            icon={<Edit2 size={16} />}
                            onClick={() => handleOpenEdit(record)}
                            title={t('common.edit')}
                        />
                    )}
                    {hasPermission('departments.delete') && (
                        <Button
                            variant="text"
                            icon={<Trash2 size={16} />}
                            className="text-danger"
                            onClick={() => handleDelete(record)}
                            title={t('common.delete')}
                        />
                    )}
                </div>
            )
        }
    ], [t, hasPermission, searchQuery]);

    const assignedRoles = roles.filter(r => r.department_id === selectedDeptForRoles?._id);
    const availableRoles = roles.filter(r => r.key !== 'admin' && r.department_id !== selectedDeptForRoles?._id);

    return (
        <div className="department-container">
            {contextHolder}
            <Card>
                <div className="department-header">
                    <div className="department-header-left">
                        <div className="department-header-icon">
                            <Layers size={24} />
                        </div>
                        <div>
                            <h2 className="department-title">
                                {t('hrm.departments.list_title', 'Department Management')}
                            </h2>
                            <p className="department-subtitle">
                                {t('hrm.department_subtitle', 'Manage departments and organizational structure')}
                            </p>
                        </div>
                    </div>
                    <div className="department-header-actions">
                        <Button
                            variant="secondary"
                            icon={<RefreshCw size={16} />}
                            onClick={fetchDepartments}
                        >
                            {t('common.refresh')}
                        </Button>
                        {hasPermission('departments.create') && (
                            <Button
                                variant="primary"
                                icon={<Plus size={16} />}
                                onClick={handleOpenCreate}
                            >
                                {t('hrm.departments.add', 'Add Department')}
                            </Button>
                        )}
                        <SearchActionInput
                            placeholder={t('hrm.departments.search_placeholder', 'Search departments...')}
                            value={searchQuery}
                            onChange={setSearchQuery}
                            onSearch={() => {}}
                            onClear={() => setSearchQuery('')}
                            size="medium"
                            className="dept-search-input"
                        />
                    </div>
                </div>

                <SimpleTable
                    columns={columns}
                    dataSource={filteredDepartments}
                    loading={loading}
                    rowKey="_id"
                    emptyText={<Empty description={t('hrm.departments.no_departments', 'No departments found')} />}
                />
            </Card>

            <Modal
                title={editingDept ? t('hrm.departments.edit', 'Edit Department') : t('hrm.departments.add', 'Add Department')}
                open={modalVisible}
                onClose={() => setModalVisible(false)}
                onConfirm={handleSubmit}
                confirmText={t('common.save')}
                cancelText={t('common.cancel')}
                loading={submitting}
                width={500}
            >
                <div className="dept-form">
                    {editingDept && (
                        <div className="dept-form-item">
                            <label className="dept-label">
                                {t('hrm.departments.code', 'Code')}
                            </label>
                            <Input value={editingDept.code} disabled />
                        </div>
                    )}
                    <div className="dept-form-item">
                        <label className="dept-label">
                            {t('hrm.departments.name', 'Name')} <span className="dept-required-mark">*</span>
                        </label>
                        <Input
                            value={formName}
                            onChange={(e) => {
                                setFormName(e.target.value);
                                setFormErrors(prev => ({ ...prev, name: undefined }));
                            }}
                            placeholder={t('hrm.departments.name_required', 'Enter department name')}
                            className={formErrors.name ? 'is-error' : ''}
                        />
                        {formErrors.name && <span className="dept-error-text">{formErrors.name}</span>}
                    </div>
                    <div className="dept-form-item">
                        <label className="dept-label">
                            {t('hrm.departments.description', 'Description')}
                        </label>
                        <Input
                            value={formDesc}
                            onChange={(e) => setFormDesc(e.target.value)}
                            placeholder={t('hrm.enter_description', 'Enter description')}
                        />
                    </div>
                </div>
            </Modal>

            <Modal
                title={t('hrm.departments.manage_roles_title', { name: selectedDeptForRoles?.name })}
                open={roleModalVisible}
                onClose={() => setRoleModalVisible(false)}
                footer={null}
                width={600}
            >
                <div className="role-manage-container">
                    <div className="role-add-row">
                        <div className="role-select-wrapper">
                            <label className="dept-label">
                                {t('hrm.departments.add_role_label', 'Add new role to department')}
                            </label>
                            <Select
                                options={availableRoles.map(r => ({
                                    label: `${r.name} (${r.department_id ? t('hrm.departments.assigned_elsewhere', 'Assigned elsewhere') : t('hrm.departments.unassigned', 'Unassigned')})`,
                                    value: r.key
                                }))}
                                value={roleToAssign}
                                onChange={setRoleToAssign}
                                placeholder={t('hrm.departments.add_role_placeholder', 'Select a role to add...')}
                            />
                        </div>
                        <Button
                            variant="primary"
                            icon={<Plus size={16} />}
                            disabled={!roleToAssign || submitting}
                            loading={submitting}
                            onClick={handleAssignRole}
                        >
                            {t('common.add')}
                        </Button>
                    </div>

                    <div>
                        <h4 className="role-list-title">
                            {t('hrm.departments.assigned_roles', 'Assigned Roles')} ({assignedRoles.length})
                        </h4>
                        {rolesLoading ? (
                            <div>Loading...</div>
                        ) : assignedRoles.length > 0 ? (
                            <SimpleTable
                                columns={[
                                    {
                                        title: 'ID',
                                        key: 'key',
                                        render: (_, r) => <Tag>{r.key}</Tag>
                                    },
                                    {
                                        title: t('hrm.departments.role_name', 'Role Name'),
                                        key: 'name',
                                        render: (_, r) => <strong>{r.name}</strong>
                                    },
                                    {
                                        title: t('common.actions'),
                                        key: 'actions',
                                        render: (_, r) => (
                                            <Button
                                                variant="text"
                                                icon={<Trash2 size={14} />}
                                                className="text-danger"
                                                onClick={() => handleRemoveRole(r.key)}
                                                loading={submitting}
                                            />
                                        )
                                    }
                                ]}
                                dataSource={assignedRoles}
                                pagination={false}
                                rowKey="key"
                            />
                        ) : (
                            <Empty description={t('hrm.departments.no_roles_assigned', 'No roles assigned')} />
                        )}
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default DepartmentList;
