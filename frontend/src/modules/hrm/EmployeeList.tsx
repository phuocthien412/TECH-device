// src/modules/hrm/EmployeeList.tsx
// Version: 1.5 - Modern Responsive Employee List with Mobile Support
import React, { useEffect, useMemo, useState } from 'react';
import { Table, Button, Space, Card, Tag, Tooltip, Avatar, Typography, Grid } from 'antd';
import { PlusOutlined, EditOutlined, ReloadOutlined, EyeOutlined, UserOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useTranslation } from 'react-i18next';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import type { Employee, EmployeeCreate, EmployeeUpdate } from '../../types/employee';
import EmployeeForm from './EmployeeForm';
import EmployeeDetail from './EmployeeDetail';
import { useAppStore } from '../../store/useAppStore';
import AppPagination from '../../components/common/AppPagination';
import '../../styles/hrm-employee-list.css';
const { Text } = Typography;
const { useBreakpoint } = Grid;

interface ApiResponse<T> {
    data: T;
    message?: string;
    success?: boolean;
}

interface ApiError {
    response?: {
        data?: {
            detail?: string;
        };
    };
}

type EmployeeFormValues = EmployeeCreate & Partial<EmployeeUpdate> & { confirm_password?: string };

const EmployeeList: React.FC = () => {
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [loading, setLoading] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [detailVisible, setDetailVisible] = useState(false);
    const [selectedEmployeeCode, setSelectedEmployeeCode] = useState<string | null>(null);
    const [roleNames, setRoleNames] = useState<Record<string, string>>({});
    const [pagination, setPagination] = useState({ current: 1, pageSize: 10 });

    const { notify, contextHolder } = useNotify();
    const { t } = useTranslation();
    const screens = useBreakpoint();
    const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;
    const { user: currentUser } = useAppStore();
    const isManagerUser = currentUser?.role === 'manager';

    const isMobile = !screens.md;
    const isTablet = screens.md && !screens.lg;

    const getImageUrl = (path?: string) => {
        if (!path || path.trim() === '') return '';
        if (path.startsWith('http')) return path;
        return `${FILE_BASE_URL}${path}`;
    };

    const fetchEmployees = async () => {
        setLoading(true);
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
            notify('error', t('common.error'), 'Không thể lấy danh sách nhân viên');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchEmployees();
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
        fetchRoles();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleSubmit = async (values: EmployeeFormValues) => {
        setSubmitting(true);
        try {
            const { confirm_password, ...restValues } = values as EmployeeFormValues & {
                confirm_password?: string;
            };
            // Remove confirm_password from values
            void confirm_password;

            if (editingEmployee) {
                const { employee_code, email, ...rest } = restValues as EmployeeUpdate & {
                    employee_code?: string;
                    email?: string;
                };
                // Remove employee_code and email from payload (immutable fields)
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
                notify('success', t('common.success'), 'Cập nhật nhân viên thành công');
            } else {
                const payload = restValues as EmployeeCreate;
                if (!payload.role) {
                    payload.role = 'staff';
                }
                await axiosClient.post('/employees', payload);
                notify('success', t('common.success'), 'Thêm nhân viên thành công');
            }
            setModalVisible(false);
            setEditingEmployee(null);
            fetchEmployees();
        } catch (error: unknown) {
            const apiError = error as ApiError;
            notify('error', t('common.error'), apiError.response?.data?.detail || 'Có lỗi xảy ra');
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

    const columns: ColumnsType<Employee> = [
        {
            title: t('hrm.code'),
            dataIndex: 'employee_code',
            key: 'employee_code',
            width: isMobile ? 80 : 100,
            fixed: isMobile ? undefined : 'left',
            render: (text: string) => <Tag color="blue" className="hrm-employee-list-code-cell">{text}</Tag>,
        },
        {
            title: t('hrm.name'),
            dataIndex: 'full_name',
            key: 'full_name',
            width: isMobile ? 200 : isTablet ? 220 : 260,
            render: (_: string, record) => (
                <Space size={isMobile ? 8 : 12} className={isMobile ? 'hrm-employee-list-name-cell hrm-employee-list-name-cell-mobile' : 'hrm-employee-list-name-cell'}>
                    <Avatar
                        size={isMobile ? 36 : 46}
                        src={record.avatar ? getImageUrl(record.avatar) : undefined}
                        icon={<UserOutlined />}
                        className="hrm-employee-list-name-avatar"
                    />
                    <div className="hrm-employee-list-name-content">
                        <Text strong className={isMobile ? 'hrm-employee-list-name-text hrm-employee-list-name-text-mobile' : 'hrm-employee-list-name-text'}>{record.full_name}</Text>
                    </div>
                </Space>
            ),
        },
        {
            title: t('hrm.email'),
            dataIndex: 'email',
            key: 'email',
            width: isMobile ? 180 : isTablet ? 200 : 250,
            responsive: ['md'],
            ellipsis: true,
        },
        {
            title: t('hrm.role'),
            dataIndex: 'role',
            key: 'role',
            width: isMobile ? 90 : 120,
            responsive: ['lg'],
            render: (role: string | undefined) => (
                <Tag color="purple" className="hrm-employee-list-role-tag">
                    {roleNames[role || ''] || role || 'staff'}
                </Tag>
            ),
        },
        {
            title: t('hrm.department'),
            dataIndex: 'department',
            key: 'department',
            width: 150,
            responsive: ['xl'],
        },
        // Position column removed per request
        {
            title: t('hrm.status'),
            dataIndex: 'is_active',
            key: 'is_active',
            width: isMobile ? 90 : 120,
            render: (_: boolean, record) => (
                <Tag color={record.is_active ? 'success' : 'error'} className="hrm-employee-list-status-tag">
                    {record.is_active ? t('hrm.active') : t('hrm.inactive')}
                </Tag>
            ),
        },
        {
            title: t('hrm.actions'),
            key: 'action',
            width: isMobile ? 100 : 150,
            fixed: isMobile ? undefined : 'right',
            render: (_, record) => (
                <Space size={isMobile ? 4 : 'middle'} className={isMobile ? 'hrm-employee-list-action-cell hrm-employee-list-action-cell-mobile' : 'hrm-employee-list-action-cell'}>
                    <Tooltip title="Xem chi tiết">
                        <Button
                            type="text"
                            size={isMobile ? 'small' : 'middle'}
                            icon={<EyeOutlined />}
                            onClick={() => openDetailModal(record.employee_code)}
                            className="hrm-employee-list-view-button"
                        />
                    </Tooltip>
                    {!(isManagerUser && record.role === 'admin') && (
                        <Tooltip title={t('common.edit')}>
                            <Button
                                type="text"
                                size={isMobile ? 'small' : 'middle'}
                                icon={<EditOutlined />}
                                onClick={() => openEditModal(record)}
                                className="hrm-employee-list-edit-button"
                            />
                        </Tooltip>
                    )}
                </Space>
            ),
        },
    ];

    const pagedEmployees = useMemo(() => {
        const start = (pagination.current - 1) * pagination.pageSize;
        return employees.slice(start, start + pagination.pageSize);
    }, [employees, pagination.current, pagination.pageSize]);

    return (
        <div className={isMobile ? 'hrm-employee-list-container hrm-employee-list-container-mobile' : isTablet ? 'hrm-employee-list-container hrm-employee-list-container-tablet' : 'hrm-employee-list-container'}>
            {contextHolder}
            <Card
                title={<span className={isMobile ? 'hrm-employee-list-card-title hrm-employee-list-card-title-mobile' : 'hrm-employee-list-card-title'}>{t('hrm.title')}</span>}
                extra={
                    <Space size={isMobile ? 4 : 8} wrap className={isMobile ? 'hrm-employee-list-card-extra hrm-employee-list-card-extra-mobile' : 'hrm-employee-list-card-extra'}>
                        <Button
                            icon={<ReloadOutlined />}
                            onClick={fetchEmployees}
                            size={isMobile ? 'small' : 'middle'}
                        >
                            {!isMobile && t('common.refresh')}
                        </Button>
                        <Button
                            type="primary"
                            icon={<PlusOutlined />}
                            onClick={openCreateModal}
                            size={isMobile ? 'small' : 'middle'}
                        >
                            {isMobile ? t('common.add') : t('hrm.add_employee')}
                        </Button>
                    </Space>
                }
                className="hrm-employee-list-card"
                styles={{
                    header: {
                        padding: isMobile ? '12px 16px' : '16px 24px'
                    },
                    body: {
                        padding: isMobile ? 8 : isTablet ? 12 : 16
                    }
                }}
            >
                <Table
                    columns={columns}
                    dataSource={pagedEmployees}
                    rowKey={(record) => record._id || record.employee_code}
                    loading={loading}
                    scroll={{ x: isMobile ? 600 : isTablet ? 900 : 1200 }}
                    pagination={false}
                    size={isMobile ? 'small' : 'middle'}
                />
                <AppPagination
                    current={pagination.current}
                    pageSize={pagination.pageSize}
                    total={employees.length}
                    onChange={(page, pageSize) => {
                        setPagination({
                            current: page,
                            pageSize: pageSize || pagination.pageSize
                        });
                    }}
                    showTotal={(total) => `${total} ${t('hrm.employees') || 'nhA›n viA¦n'}`}
                    size={isMobile ? 'small' : 'default'}
                    align={isMobile ? 'center' : 'right'}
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


