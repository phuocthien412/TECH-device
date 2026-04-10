// src/modules/hrm/EmployeeList.tsx
// Version: 2.0 - Custom UI with responsive cards
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, Edit2, Plus, RefreshCw, Users, Layers, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import type { Employee, EmployeeCreate, EmployeeUpdate } from '../../types/employee';
import EmployeeForm from './EmployeeForm';
import EmployeeDetail from './EmployeeDetail';
import { useAppStore } from '../../store/useAppStore';
import { usePermissions } from '../../hooks/usePermissions';
import { SimpleTable, type ColumnType } from '../../components/common/SimpleTable';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Tag from '../../components/ui/Tag';
import Avatar from '../../components/ui/Avatar';
import Empty from '../../components/ui/Empty';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import '../../styles/admin/hrm/hrm-employee-list.css';
import '../../styles/common/table/simple-table.css';
import HighlightText from '../../components/common/HighlightText';
import SearchActionInput from '../../components/common/SearchActionInput';

interface ApiResponse<T> {
    data: T;
    message?: string;
    success?: boolean;
}

interface RoleOption {
    key: string;
    name?: string;
}

interface ApiError {
    response?: {
        data?: {
            detail?: string;
        };
    };
}

type EmployeeFormValues =
    | (EmployeeCreate & { confirm_password?: string })
    | (EmployeeUpdate & { employee_code?: string; email?: string; confirm_password?: string });

type Breakpoints = {
    sm: boolean;
    md: boolean;
    lg: boolean;
    xl: boolean;
};

const useBreakpoints = (): Breakpoints => {
    const [state, setState] = useState<Breakpoints>({
        sm: false,
        md: false,
        lg: false,
        xl: false,
    });

    useEffect(() => {
        const smQuery = window.matchMedia('(min-width: 576px)');
        const mdQuery = window.matchMedia('(min-width: 768px)');
        const lgQuery = window.matchMedia('(min-width: 1024px)');
        const xlQuery = window.matchMedia('(min-width: 1280px)');

        const update = () => {
            setState({
                sm: smQuery.matches,
                md: mdQuery.matches,
                lg: lgQuery.matches,
                xl: xlQuery.matches,
            });
        };

        update();

        smQuery.addEventListener?.('change', update);
        mdQuery.addEventListener?.('change', update);
        lgQuery.addEventListener?.('change', update);
        xlQuery.addEventListener?.('change', update);

        return () => {
            smQuery.removeEventListener?.('change', update);
            mdQuery.removeEventListener?.('change', update);
            lgQuery.removeEventListener?.('change', update);
            xlQuery.removeEventListener?.('change', update);
        };
    }, []);

    return state;
};

const EmployeeList: React.FC = () => {
    const DELETE_CONFIRM_PHRASE = 'i want to delete this';

    const [employees, setEmployees] = useState<Employee[]>([]);
    const [loading, setLoading] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [detailVisible, setDetailVisible] = useState(false);
    const [selectedEmployeeCode, setSelectedEmployeeCode] = useState<string | null>(null);
    const [roleNames, setRoleNames] = useState<Record<string, string>>({});
    const [searchQuery, setSearchQuery] = useState('');
    const deleteConfirmInputRef = useRef('');
    const initialFetchDone = useRef(false);
    const rolesFetchDone = useRef(false);


    const { notify, contextHolder } = useNotify();
    const { confirm } = useConfirmPopup();
    const { t } = useTranslation();
    const { user: currentUser } = useAppStore();
    const { hasPermission } = usePermissions(currentUser?.role || null);
    const screens = useBreakpoints();
    const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;
    const isManagerUser = currentUser?.role === 'manager';

    const isMobile = !screens.md;
    const isTablet = screens.md && !screens.lg;

    const getImageUrl = useCallback((path?: string) => {
        if (!path || path.trim() === '') return '';
        if (path.startsWith('http')) return path;
        return `${FILE_BASE_URL}${path}`;
    }, [FILE_BASE_URL]);

    const initialsFor = (fullName?: string, email?: string) => {
        const source = (fullName || email || '').trim();
        if (!source) return '?';
        const parts = source.split(' ').filter(Boolean);
        if (parts.length >= 2) {
            return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
        }
        return source.slice(0, 2).toUpperCase();
    };

    const fetchEmployees = React.useCallback(async (isBackground = false) => {
        if (!isBackground) setLoading(true);
        try {
            const response = await axiosClient.get<ApiResponse<Employee[]>>('/employees');
            const data = response as unknown as ApiResponse<Employee[]>;
            const currentEmail = currentUser?.email;
            const filtered = (data.data ?? []).filter((emp) => {
                if (currentEmail && emp.email === currentEmail) return false;
                return true;
            });
            setEmployees(filtered);
        } catch {
            if (!isBackground) {
                notify('error', t('common.error'), t('hrm.fetch_error', 'Unable to fetch employees'));
            }
        } finally {
            if (!isBackground) setLoading(false);
        }
    }, [currentUser?.email, notify, t]);

    useEffect(() => {
        // Initial fetch
        if (!initialFetchDone.current) {
            initialFetchDone.current = true;
            fetchEmployees();
        }

        const streamUrl = `${FILE_BASE_URL || ''}/api/v1/employees/stream`;
        const source = new EventSource(streamUrl, { withCredentials: true });

        source.addEventListener('employees', (event) => {
            const messageEvent = event as MessageEvent<string>;
            if (!messageEvent.data) return;

            try {
                const payload = JSON.parse(messageEvent.data) as { employees?: Employee[] };
                const currentEmail = currentUser?.email;
                const filtered = (payload.employees ?? []).filter((emp) => {
                    if (currentEmail && emp.email === currentEmail) return false;
                    return true;
                });
                setEmployees(filtered);
            } catch (error) {
                console.warn('Invalid employees stream payload', error);
            }
        });

        source.onerror = () => {
            // EventSource auto-reconnect is enabled by browser.
        };

        const fetchRoles = async () => {
            try {
                const res = await axiosClient.get<ApiResponse<RoleOption[]>>('/roles');
                const data = res as unknown as ApiResponse<RoleOption[]>;
                const list = data.data ?? [];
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
        if (!rolesFetchDone.current) {
            rolesFetchDone.current = true;
            fetchRoles();
        }

        return () => {
            source.close();
        };
    }, [FILE_BASE_URL, currentUser?.email, fetchEmployees]);

    const handleSubmit = async (values: EmployeeFormValues) => {
        setSubmitting(true);
        try {
            const { confirm_password, ...restValues } = values as EmployeeFormValues & {
                confirm_password?: string;
            };
            void confirm_password;

            if (editingEmployee) {
                const { employee_code, email, ...rest } = restValues as EmployeeUpdate & {
                    employee_code?: string;
                    email?: string;
                };
                void employee_code;
                void email;
                const payload: EmployeeUpdate = { ...rest };

                if (!payload.password) {
                    delete payload.password;
                }
                if (!payload.role) {
                    payload.role = editingEmployee.role || 'staff';
                }

                await axiosClient.put(`/employees/${editingEmployee.employee_code}`, payload);
                notify('success', t('common.success'), t('hrm.update_success', 'Employee updated'));
            } else {
                const payload = restValues as EmployeeCreate;
                if (!payload.role) {
                    payload.role = 'staff';
                }
                await axiosClient.post('/employees', payload);
                notify('success', t('common.success'), t('hrm.create_success', 'Employee created'));
            }
            setModalVisible(false);
            setEditingEmployee(null);
            fetchEmployees();
        } catch (error: unknown) {
            const apiError = error as ApiError;
            notify('error', t('common.error'), apiError.response?.data?.detail || t('hrm.submit_error', 'Something went wrong'));
        } finally {
            setSubmitting(false);
        }
    };

    const openCreateModal = () => {
        setEditingEmployee(null);
        setModalVisible(true);
    };

    const openEditModal = (record: Employee) => {
        setEditingEmployee(record);
        setModalVisible(true);
    };

    const openDetailModal = (employeeCode: string) => {
        setSelectedEmployeeCode(employeeCode);
        setDetailVisible(true);
    };

    const openDeleteModal = useCallback((record: Employee) => {
        deleteConfirmInputRef.current = '';

        confirm({
            title: t('hrm.confirm_delete_employee_title', 'Delete employee'),
            content: (
                <div>
                    <p style={{ margin: '0 0 8px 0' }}>
                        {t('hrm.confirm_delete_employee_message', 'You are deleting {{name}}. This action cannot be undone.', {
                            name: record.full_name || record.employee_code,
                        })}
                    </p>
                    <p style={{ margin: '0 0 10px 0', fontWeight: 600 }}>
                        {t('hrm.delete_type_phrase_instruction', 'Type "{{phrase}}" to confirm deletion.', {
                            phrase: DELETE_CONFIRM_PHRASE,
                        })}
                    </p>
                    <input
                        type="text"
                        defaultValue=""
                        onChange={(event) => {
                            deleteConfirmInputRef.current = event.target.value;
                        }}
                        placeholder={t('hrm.delete_type_phrase_placeholder', 'Enter confirmation phrase')}
                        style={{
                            width: '100%',
                            padding: '8px 10px',
                            borderRadius: 8,
                            border: '1px solid #d1d5db',
                            fontSize: 14,
                        }}
                    />
                </div>
            ),
            okType: 'danger',
            okText: t('common.delete', 'Delete'),
            onConfirm: async () => {
                const typed = deleteConfirmInputRef.current.trim().toLowerCase();
                if (typed !== DELETE_CONFIRM_PHRASE) {
                    notify('error', t('common.error'), t('hrm.delete_phrase_mismatch', 'Confirmation phrase does not match'));
                    throw new Error('Delete confirmation phrase mismatch');
                }

                try {
                    await axiosClient.delete(`/employees/${record.employee_code}`);
                    notify('success', t('common.success'), t('hrm.delete_success', 'Employee deleted'));
                    await fetchEmployees();
                } catch (error: unknown) {
                    const apiError = error as ApiError;
                    notify('error', t('common.error'), apiError.response?.data?.detail || t('hrm.delete_error', 'Failed to delete employee'));
                    throw error;
                }
            },
        });
    }, [confirm, fetchEmployees, notify, t]);

    const filteredEmployees = useMemo(() => {
        const q = searchQuery.toLowerCase().trim();
        if (!q) return employees;
        return employees.filter(emp => {
            return (emp.full_name || '').toLowerCase().includes(q) ||
                (emp.email || '').toLowerCase().includes(q) ||
                (emp.employee_code || '').toLowerCase().includes(q) ||
                (emp.department || '').toLowerCase().includes(q) ||
                (emp.position || '').toLowerCase().includes(q);
        });
    }, [employees, searchQuery]);

    const columns: ColumnType<Employee>[] = useMemo(() => {
        const cols: ColumnType<Employee>[] = [
            {
                title: t('hrm.code'),
                key: 'employee_code',
                width: 100,
                render: (_, record) => (
                    <Tag tone="blue" className="hrm-employee-list-code-cell">
                        <HighlightText text={record.employee_code} query={searchQuery} />
                    </Tag>
                ),
            },
            {
                title: t('hrm.avatar'),
                key: 'avatar',
                width: 60,
                render: (_, record) => (
                    <Avatar
                        size={42}
                        src={record.avatar ? getImageUrl(record.avatar) : undefined}
                        fallback={initialsFor(record.full_name, record.email)}
                    />
                ),
            },
            {
                title: t('hrm.name'),
                key: 'full_name',
                render: (_, record) => (
                    <div className="hrm-employee-list-name-content">
                        <div className="hrm-employee-list-name-text">
                            <HighlightText text={record.full_name || ''} query={searchQuery} />
                        </div>
                    </div>
                ),
            },
        ];

        if (screens.md) {
            cols.push({
                title: t('hrm.email'),
                key: 'email',
                render: (_, record) => (
                    <HighlightText text={record.email || ''} query={searchQuery} />
                ),
            });
        }

        if (screens.lg) {
            cols.push({
                title: t('hrm.role'),
                key: 'role',
                render: (_, record) => (
                    <Tag tone="purple" className="hrm-employee-list-role-tag">
                        {roleNames[record.role || ''] || record.role || 'staff'}
                    </Tag>
                ),
            });
        }

        if (screens.xl) {
            cols.push({
                title: t('hrm.department'),
                key: 'department',
                render: (_, record) => (
                    record.department ? (
                        <div className="hrm-dept-wrapper">
                            <div className="hrm-dept-icon">
                                <Layers size={16} />
                            </div>
                            <span className="hrm-dept-text">{record.department}</span>
                        </div>
                    ) : (
                        <span className="hrm-dept-empty">-</span>
                    )
                ),
            });
        }

        cols.push({
            title: t('hrm.status'),
            key: 'is_active',
            render: (_, record) => (
                <Tag tone={record.is_active ? 'green' : 'red'} className="hrm-employee-list-status-tag">
                    {record.is_active ? t('hrm.active') : t('hrm.inactive')}
                </Tag>
            ),
        });

        cols.push({
            title: t('hrm.actions'),
            key: 'actions',
            width: 100,
            render: (_, record) => (
                <div className="hrm-employee-list-action-cell">
                    <Button
                        variant="text"
                        icon={<Eye size={16} />}
                        onClick={() => openDetailModal(record.employee_code)}
                        className="hrm-employee-list-view-button"
                    />
                    {hasPermission('employees.edit') && !(isManagerUser && record.role === 'admin') && (
                        <Button
                            variant="text"
                            icon={<Edit2 size={16} />}
                            onClick={() => openEditModal(record)}
                            className="hrm-employee-list-edit-button"
                        />
                    )}
                    {hasPermission('employees.delete') && !(isManagerUser && record.role === 'admin') && (
                        <Button
                            variant="text"
                            icon={<Trash2 size={16} />}
                            onClick={() => openDeleteModal(record)}
                            className="hrm-employee-list-delete-button"
                        />
                    )}
                </div>
            ),
        });

        return cols;
    }, [t, screens, roleNames, isManagerUser, hasPermission, getImageUrl, openDeleteModal, searchQuery]);

    const nextEmployeeCode = useMemo(() => {
        const codes = employees
            .map((e) => e.employee_code)
            .filter((code) => code && /^NV\d+$/.test(code));

        if (codes.length === 0) return 'NV001';

        const maxId = codes.reduce((max, code) => {
            const num = parseInt(code.replace('NV', ''), 10);
            return num > max ? num : max;
        }, 0);

        return `NV${String(maxId + 1).padStart(3, '0')}`;
    }, [employees]);

    return (
        <div
            className={
                isMobile
                    ? 'hrm-employee-list-container hrm-employee-list-container-mobile'
                    : isTablet
                        ? 'hrm-employee-list-container hrm-employee-list-container-tablet'
                        : 'hrm-employee-list-container'
            }
        >
            {contextHolder}
            <Card className="hrm-employee-list-card">
                <div
                    className={
                        isMobile
                            ? 'hrm-employee-list-card-header hrm-employee-list-card-header-mobile'
                            : 'hrm-employee-list-card-header'
                    }
                >
                    <div className="hrm-employee-list-header-content">
                        <div className="hrm-employee-list-title-icon-wrapper">
                            <Users size={24} className="hrm-employee-list-title-icon" />
                        </div>
                        <div>
                            <h2
                                className={
                                    isMobile
                                        ? 'hrm-employee-list-card-title hrm-employee-list-card-title-mobile'
                                        : 'hrm-employee-list-card-title'
                                }
                            >
                                {t('hrm.title')}
                            </h2>
                            <p className="hrm-employee-list-card-subtitle">
                                {t('hrm.subtitle', 'Manage employee accounts and roles')}
                            </p>
                        </div>
                    </div>
                    <div
                        className={
                            isMobile
                                ? 'hrm-employee-list-card-extra hrm-employee-list-card-extra-mobile'
                                : 'hrm-employee-list-card-extra'
                        }
                    >
                        <Button
                            variant="secondary"
                            icon={<RefreshCw size={16} />}
                            onClick={() =>
                                confirm({
                                    title: t('common.confirm', 'Confirm'),
                                    content: t('hrm.confirm_refresh', 'Reload employee list?'),
                                    onConfirm: () => fetchEmployees(),
                                })
                            }
                            size={isMobile ? 'small' : 'medium'}
                        >
                            {!isMobile && t('common.refresh')}
                        </Button>
                        {hasPermission('employees.create') && (
                            <Button
                                variant="primary"
                                icon={<Plus size={16} />}
                                onClick={openCreateModal}
                                size={isMobile ? 'small' : 'medium'}
                            >
                                {isMobile ? t('common.add') : t('hrm.add_employee')}
                            </Button>
                        )}
                        <SearchActionInput
                            placeholder={t('hrm.search_placeholder', 'Search employees...')}
                            value={searchQuery}
                            onChange={setSearchQuery}
                            onSearch={() => {}}
                            onClear={() => setSearchQuery('')}
                            size={isMobile ? 'small' : 'medium'}
                            className="hrm-employee-search"
                        />
                    </div>
                </div>

                <SimpleTable
                    columns={columns}
                    dataSource={filteredEmployees}
                    loading={loading}
                    rowKey="employee_code"
                    pagination={{ pageSize: 10 }}
                    emptyText={<Empty description={t('hrm.empty_state', 'No employees found')} />}
                />
            </Card>

            <EmployeeForm
                visible={modalVisible}
                onCancel={() => {
                    setModalVisible(false);
                    setEditingEmployee(null);
                }}
                onSubmit={handleSubmit}
                initialValues={editingEmployee}
                loading={submitting}
                nextEmployeeCode={nextEmployeeCode}
            />

            <EmployeeDetail
                visible={detailVisible}
                onCancel={() => {
                    setDetailVisible(false);
                    setSelectedEmployeeCode(null);
                }}
                employeeCode={selectedEmployeeCode}
            />
        </div>
    );
};

export default EmployeeList;
