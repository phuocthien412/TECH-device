// src/modules/hrm/EmployeeList.tsx
// Version: 1.1 - Employee List with i18n
import React, { useEffect, useState } from 'react';
import { Table, Button, Space, Card, Tag, Popconfirm, Tooltip } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, ReloadOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useTranslation } from 'react-i18next';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import type { Employee, EmployeeCreate, EmployeeUpdate } from '../../types/employee';
import EmployeeForm from './EmployeeForm';

const EmployeeList: React.FC = () => {
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [loading, setLoading] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const { notify, contextHolder } = useNotify();
    const { t } = useTranslation();

    // Fetch Data
    const fetchEmployees = async () => {
        setLoading(true);
        try {
            const response = await axiosClient.get<any, Employee[]>('/employees');
            // @ts-ignore
            if (response.data) {
                // @ts-ignore
                setEmployees(response.data);
            }
        } catch (error) {
            notify('error', t('common.error'), 'Không thể lấy danh sách nhân viên');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchEmployees();
    }, []);

    // Create / Update Handler
    const handleSubmit = async (values: EmployeeCreate | EmployeeUpdate) => {
        setSubmitting(true);
        try {
            if (editingEmployee) {
                // Update
                await axiosClient.put(`/employees/${editingEmployee.employee_code}`, values);
                notify('success', t('common.success'), 'Cập nhật thành công');
            } else {
                // Create
                await axiosClient.post('/employees', values);
                notify('success', t('common.success'), 'Thêm mới thành công');
            }
            setModalVisible(false);
            fetchEmployees();
        } catch (error: any) {
            notify('error', t('common.error'), error.response?.data?.detail || 'Có lỗi xảy ra');
        } finally {
            setSubmitting(false);
        }
    };

    // Delete Handler
    const handleDelete = async (employeeCode: string) => {
        try {
            await axiosClient.delete(`/employees/${employeeCode}`);
            notify('success', t('common.success'), 'Đã xóa nhân viên');
            fetchEmployees();
        } catch (error) {
            notify('error', t('common.error'), 'Xóa thất bại');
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

    const columns: ColumnsType<Employee> = [
        {
            title: t('hrm.code'),
            dataIndex: 'employee_code',
            key: 'employee_code',
            width: 100,
            fixed: 'left',
            render: (text) => <Tag color="blue">{text}</Tag>,
        },
        {
            title: t('hrm.name'),
            dataIndex: 'full_name',
            key: 'full_name',
            width: 200,
        },
        {
            title: t('hrm.email'),
            dataIndex: 'email',
            key: 'email',
            width: 250,
        },
        {
            title: t('hrm.department'),
            dataIndex: 'department',
            key: 'department',
            width: 150,
        },
        {
            title: t('hrm.position'),
            dataIndex: 'position',
            key: 'position',
            width: 150,
        },
        {
            title: t('hrm.status'),
            dataIndex: 'is_active',
            key: 'is_active',
            width: 100,
            render: (active) => (
                <Tag color={active ? 'success' : 'error'}>
                    {active ? t('hrm.active') : t('hrm.inactive')}
                </Tag>
            ),
        },
        {
            title: t('hrm.actions'),
            key: 'action',
            width: 150,
            fixed: 'right',
            render: (_, record) => (
                <Space size="middle">
                    <Tooltip title={t('common.edit')}>
                        <Button
                            type="text"
                            icon={<EditOutlined />}
                            onClick={() => openEditModal(record)}
                            style={{ color: '#faad14' }}
                        />
                    </Tooltip>
                    <Popconfirm
                        title={t('common.confirm_delete')}
                        onConfirm={() => handleDelete(record.employee_code)}
                        okText={t('common.delete')}
                        cancelText={t('common.cancel')}
                    >
                        <Tooltip title={t('common.delete')}>
                            <Button type="text" icon={<DeleteOutlined />} danger />
                        </Tooltip>
                    </Popconfirm>
                </Space>
            ),
        },
    ];

    return (
        <div style={{ padding: 24 }}>
            {contextHolder}
            <Card
                title={t('hrm.title')}
                extra={
                    <Space>
                        <Button icon={<ReloadOutlined />} onClick={fetchEmployees}>
                            {t('common.refresh')}
                        </Button>
                        <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
                            {t('hrm.add_employee')}
                        </Button>
                    </Space>
                }
            >
                <Table
                    columns={columns}
                    dataSource={employees}
                    rowKey="_id"
                    loading={loading}
                    scroll={{ x: 1000 }}
                    pagination={{ pageSize: 10 }}
                />
            </Card>

            <EmployeeForm
                visible={modalVisible}
                onCancel={() => setModalVisible(false)}
                onSubmit={handleSubmit}
                initialValues={editingEmployee}
                loading={submitting}
            />
        </div>
    );
};

export default EmployeeList;
