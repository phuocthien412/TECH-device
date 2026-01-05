// src/modules/hrm/EmployeeDetail.tsx
// Version: 1.0 - Employee Detail View with Profile Information
import React, { useEffect, useState } from 'react';
import { Modal, Descriptions, Tag, Spin, Divider, Row, Col, Card, Avatar } from 'antd';
import { UserOutlined, MailOutlined, PhoneOutlined, TeamOutlined, IdcardOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import type { Employee } from '../../types/employee';
import dayjs from 'dayjs';
import '../../styles/hrm-employee-detail.css';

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

interface EmployeeDetailProps {
    visible: boolean;
    onCancel: () => void;
    employeeCode: string | null;
}

const EmployeeDetail: React.FC<EmployeeDetailProps> = ({
    visible,
    onCancel,
    employeeCode,
}) => {
    const [employee, setEmployee] = useState<Employee | null>(null);
    const [loading, setLoading] = useState(false);
    const [roleNames, setRoleNames] = useState<Record<string, string>>({});
    const { notify, contextHolder } = useNotify();
    const { t } = useTranslation();
    const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

    const getImageUrl = (path?: string) => {
        if (!path || path.trim() === '') return '';
        if (path.startsWith('http')) return path;
        return `${FILE_BASE_URL}${path}`;
    };

    useEffect(() => {
        if (visible && employeeCode) {
            fetchEmployeeDetail();
        } else {
            setEmployee(null);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [visible, employeeCode]);

    useEffect(() => {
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
                console.error('Failed to fetch roles', error);
            }
        };
        if (visible) {
            fetchRoles();
        }
    }, [visible]);

    const fetchEmployeeDetail = async () => {
        if (!employeeCode) return;
        
        setLoading(true);
        try {
            const response = await axiosClient.get<ApiResponse<Employee>>(`/employees/${employeeCode}`);
            const data = response as unknown as ApiResponse<Employee>;
            setEmployee(data.data ?? null);
        } catch (error: unknown) {
            const apiError = error as ApiError;
            notify('error', t('common.error'), apiError.response?.data?.detail || 'Không thể lấy thông tin nhân viên');
            onCancel();
        } finally {
            setLoading(false);
        }
    };

    const getRoleColor = (role?: string) => {
        switch (role) {
            case 'admin':
                return 'red';
            case 'manager':
                return 'orange';
            case 'staff':
                return 'blue';
            default:
                return 'green';
        }
    };

    const getRoleText = (role?: string) => {
        if (role && roleNames[role]) return roleNames[role];
        switch (role) {
            case 'admin':
                return t('hrm.role_admin');
            case 'manager':
                return t('hrm.role_manager');
            case 'staff':
                return t('hrm.role_staff');
            default:
                return role || t('hrm.role_staff');
        }
    };

    return (
        <>
            {contextHolder}
            <Modal
                title={
                    <div className="hrm-employee-detail-modal-title">
                        <UserOutlined className="hrm-employee-detail-modal-title-icon" />
                        {t('hrm.detail_title')}
                    </div>
                }
                open={visible}
                onCancel={onCancel}
                footer={null}
                width={800}
            >
                {loading ? (
                    <div className="hrm-employee-detail-spinner-container">
                        <Spin size="large" />
                    </div>
                ) : employee ? (
                    <>
                        {/* Header Card with Avatar */}
                        <Card className="hrm-employee-detail-header-card">
                            <Row gutter={16} align="middle" className="hrm-employee-detail-header-row">
                                <Col>
                                    <Avatar 
                                        size={80} 
                                        src={employee.avatar ? getImageUrl(employee.avatar) : undefined}
                                        icon={<UserOutlined />}
                                        className="hrm-employee-detail-header-avatar"
                                    />
                                </Col>
                                <Col flex="auto" className="hrm-employee-detail-header-content">
                                    <div className="hrm-employee-detail-header-name">
                                        {employee.full_name}
                                    </div>
                                    <div className="hrm-employee-detail-header-code">
                                        <IdcardOutlined className="hrm-employee-detail-header-code-icon" />
                                        {t('hrm.code')}: <Tag color="blue">{employee.employee_code}</Tag>
                                    </div>
                                    <div className="hrm-employee-detail-header-tags">
                                        <Tag color={getRoleColor(employee.role)} className="hrm-employee-detail-header-tag">
                                            {getRoleText(employee.role)}
                                        </Tag>
                                        <Tag color={employee.is_active ? 'success' : 'error'} className="hrm-employee-detail-header-tag">
                                            {employee.is_active ? t('hrm.active') : t('hrm.inactive')}
                                        </Tag>
                                    </div>
                                </Col>
                            </Row>
                        </Card>

                        <Divider className="hrm-employee-detail-divider"><strong className="hrm-employee-detail-divider-text">{t('hrm.contact_info')}</strong></Divider>
                        <Descriptions column={1} bordered className="hrm-employee-detail-descriptions">
                            <Descriptions.Item 
                                label={
                                    <span className="hrm-employee-detail-descriptions-item-label">
                                        <MailOutlined className="hrm-employee-detail-descriptions-item-label-icon" />
                                        {t('hrm.email')}
                                    </span>
                                }
                            >
                                <a href={`mailto:${employee.email}`} className="hrm-employee-detail-email-link">{employee.email}</a>
                            </Descriptions.Item>
                            <Descriptions.Item 
                                label={
                                    <span className="hrm-employee-detail-descriptions-item-label">
                                        <PhoneOutlined className="hrm-employee-detail-descriptions-item-label-icon" />
                                        {t('hrm.phone')}
                                    </span>
                                }
                            >
                                {employee.phone || <span className="hrm-employee-detail-not-updated">{t('hrm.not_updated')}</span>}
                            </Descriptions.Item>
                        </Descriptions>

                        <Divider className="hrm-employee-detail-divider"><strong className="hrm-employee-detail-divider-text">{t('hrm.work_info')}</strong></Divider>
                        <Descriptions column={1} bordered className="hrm-employee-detail-descriptions">
                            <Descriptions.Item 
                                label={
                                    <span className="hrm-employee-detail-descriptions-item-label">
                                        <TeamOutlined className="hrm-employee-detail-descriptions-item-label-icon" />
                                        {t('hrm.department')}
                                    </span>
                                }
                            >
                                {employee.department || <span className="hrm-employee-detail-not-updated">{t('hrm.not_updated')}</span>}
                            </Descriptions.Item>
                        {/* Position removed */}
                            <Descriptions.Item label={t('hrm.role')}>
                                <Tag color={getRoleColor(employee.role)}>
                                    {getRoleText(employee.role)}
                                </Tag>
                            </Descriptions.Item>
                        </Descriptions>

                        {(employee.created_at || employee.updated_at) && (
                            <>
                                <Divider className="hrm-employee-detail-divider"><strong className="hrm-employee-detail-divider-text">{t('hrm.system_info')}</strong></Divider>
                                <Descriptions column={1} bordered className="hrm-employee-detail-descriptions">
                                    {employee.created_at && (
                                        <Descriptions.Item label={t('hrm.created_at')}>
                                            {dayjs(employee.created_at).format('DD/MM/YYYY HH:mm:ss')}
                                        </Descriptions.Item>
                                    )}
                                    {employee.updated_at && (
                                        <Descriptions.Item label={t('hrm.updated_at')}>
                                            {dayjs(employee.updated_at).format('DD/MM/YYYY HH:mm:ss')}
                                        </Descriptions.Item>
                                    )}
                                </Descriptions>
                            </>
                        )}

                        {employee.profile_data && Object.keys(employee.profile_data).length > 0 && (
                            <>
                                <Divider className="hrm-employee-detail-divider"><strong className="hrm-employee-detail-divider-text">{t('hrm.additional_info')}</strong></Divider>
                                <Card size="small" className="hrm-employee-detail-additional-info-card">
                                    <pre className="hrm-employee-detail-additional-info-pre">
                                        {JSON.stringify(employee.profile_data, null, 2)}
                                    </pre>
                                </Card>
                            </>
                        )}
                    </>
                ) : (
                    <div className="hrm-employee-detail-empty">
                        {t('hrm.employee_not_found')}
                    </div>
                )}
            </Modal>
        </>
    );
};

export default EmployeeDetail;
