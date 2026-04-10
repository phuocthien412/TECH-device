// src/modules/hrm/EmployeeDetail.tsx
// Version: 2.0 - Custom UI detail modal with responsive layout
import React, { useEffect, useMemo, useState, useRef } from 'react';
import { Building2, IdCard, Mail, Phone, User, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import type { Employee } from '../../types/employee';
import dayjs from 'dayjs';
import Modal from '../../components/ui/Modal';
import Card from '../../components/ui/Card';
import Tag from '../../components/ui/Tag';
import Avatar from '../../components/ui/Avatar';
import Spinner from '../../components/ui/Spinner';
import Empty from '../../components/ui/Empty';
import AppPagination from '../../components/common/AppPagination';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import '../../styles/admin/hrm/hrm-employee-detail.css';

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

type Breakpoints = {
    sm: boolean;
    md: boolean;
};

const useBreakpoints = (): Breakpoints => {
    const [state, setState] = useState<Breakpoints>({ sm: false, md: false });

    useEffect(() => {
        const smQuery = window.matchMedia('(min-width: 576px)');
        const mdQuery = window.matchMedia('(min-width: 768px)');

        const update = () => {
            setState({ sm: smQuery.matches, md: mdQuery.matches });
        };

        update();

        smQuery.addEventListener?.('change', update);
        mdQuery.addEventListener?.('change', update);

        return () => {
            smQuery.removeEventListener?.('change', update);
            mdQuery.removeEventListener?.('change', update);
        };
    }, []);

    return state;
};

const EmployeeDetail: React.FC<EmployeeDetailProps> = ({ visible, onCancel, employeeCode }) => {
    const [employee, setEmployee] = useState<Employee | null>(null);
    const [loading, setLoading] = useState(false);
    const [roleNames, setRoleNames] = useState<Record<string, string>>({});
    const [profilePage, setProfilePage] = useState(1);
    const [profilePageSize, setProfilePageSize] = useState(6);
    const { notify, contextHolder } = useNotify();
    const { confirm } = useConfirmPopup();
    const { t } = useTranslation();
    const screens = useBreakpoints();
    const isMobile = !screens.md;
    const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

    const lastOpenedCode = useRef<string | null>(null);
    const rolesFetchedRef = useRef(false);

    const getImageUrl = (path?: string) => {
        if (!path || path.trim() === '') return '';
        if (path.startsWith('http')) return path;
        return `${FILE_BASE_URL}${path}`;
    };

    const initialsFor = (fullName?: string, email?: string) => {
        const source = (fullName || email || '').trim();
        if (!source) return '?';
        const parts = source.split(' ').filter(Boolean);
        if (parts.length >= 2) {
            return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
        }
        return source.slice(0, 2).toUpperCase();
    };

    useEffect(() => {
        if (visible && employeeCode) {
            if (lastOpenedCode.current === employeeCode) return;
            lastOpenedCode.current = employeeCode;
            fetchEmployeeDetail();
        } else {
            setEmployee(null);
            if (!visible) lastOpenedCode.current = null;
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
            if (!rolesFetchedRef.current) {
                rolesFetchedRef.current = true;
                fetchRoles();
            }
        } else {
            rolesFetchedRef.current = false;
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
            notify('error', t('common.error'), apiError.response?.data?.detail || t('hrm.detail_error', 'Unable to load employee'));
            onCancel();
        } finally {
            setLoading(false);
        }
    };

    const getRoleTone = (role?: string): React.ComponentProps<typeof Tag>['tone'] => {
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

    const profileEntries = useMemo(() => {
        if (!employee?.profile_data) return [];
        return Object.entries(employee.profile_data);
    }, [employee?.profile_data]);

    useEffect(() => {
        setProfilePage(1);
    }, [profileEntries.length]);

    const pagedProfileEntries = useMemo(() => {
        const start = (profilePage - 1) * profilePageSize;
        return profileEntries.slice(start, start + profilePageSize);
    }, [profileEntries, profilePage, profilePageSize]);

    const formatProfileValue = (value: unknown) => {
        if (value === null || value === undefined) return '-';
        if (typeof value === 'string') return value;
        if (typeof value === 'number' || typeof value === 'boolean') return String(value);
        return JSON.stringify(value, null, 2);
    };

    const handleClose = () => {
        if (loading) {
            onCancel();
            return;
        }
        confirm({
            title: t('common.confirm', 'Confirm'),
            content: t('hrm.confirm_close_detail', 'Close employee details?'),
            onConfirm: onCancel,
        });
    };

    return (
        <>
            {contextHolder}
            <Modal
                title={
                    <div className="hrm-employee-detail-modal-title">
                        <User size={18} className="hrm-employee-detail-modal-title-icon" />
                        {t('hrm.detail_title')}
                    </div>
                }
                open={visible}
                onClose={handleClose}
                cancelText={null}
                className="hrm-employee-detail-modal"
                width={isMobile ? 360 : 820}
            >
                {loading ? (
                    <div className="hrm-employee-detail-spinner-container">
                        <Spinner size={32} label={t('common.loading', 'Loading')} />
                    </div>
                ) : employee ? (
                    <div className="hrm-employee-detail-content">
                        <Card className="hrm-employee-detail-header-card">
                            <div className="hrm-employee-detail-header-row">
                                <Avatar
                                    size={80}
                                    src={employee.avatar ? getImageUrl(employee.avatar) : undefined}
                                    fallback={initialsFor(employee.full_name, employee.email)}
                                    className="hrm-employee-detail-header-avatar"
                                />
                                <div className="hrm-employee-detail-header-content">
                                    <div className="hrm-employee-detail-header-name">{employee.full_name}</div>
                                    <div className="hrm-employee-detail-header-code">
                                        <IdCard size={14} />
                                        <span>{t('hrm.code')}</span>
                                        <Tag tone="blue" className="hrm-employee-detail-header-code-tag">
                                            {employee.employee_code}
                                        </Tag>
                                    </div>
                                    <div className="hrm-employee-detail-header-tags">
                                        <Tag tone={getRoleTone(employee.role)}>{getRoleText(employee.role)}</Tag>
                                        <Tag tone={employee.is_active ? 'green' : 'red'}>
                                            {employee.is_active ? t('hrm.active') : t('hrm.inactive')}
                                        </Tag>
                                    </div>
                                </div>
                            </div>
                        </Card>

                        <div className="hrm-employee-detail-section">
                            <div className="hrm-employee-detail-section-title">{t('hrm.contact_info')}</div>
                            <div className="hrm-employee-detail-grid">
                                <div className="hrm-employee-detail-field">
                                    <div className="hrm-employee-detail-label">
                                        <Mail size={14} />
                                        {t('hrm.email')}
                                    </div>
                                    <div className="hrm-employee-detail-value">
                                        <a href={`mailto:${employee.email}`} className="hrm-employee-detail-email-link">
                                            {employee.email}
                                        </a>
                                    </div>
                                </div>
                                <div className="hrm-employee-detail-field">
                                    <div className="hrm-employee-detail-label">
                                        <Phone size={14} />
                                        {t('hrm.phone')}
                                    </div>
                                    <div className="hrm-employee-detail-value">
                                        {employee.phone || <span className="hrm-employee-detail-not-updated">{t('hrm.not_updated')}</span>}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="hrm-employee-detail-section">
                            <div className="hrm-employee-detail-section-title">{t('hrm.work_info')}</div>
                            <div className="hrm-employee-detail-grid">
                                <div className="hrm-employee-detail-field">
                                    <div className="hrm-employee-detail-label">
                                        <Building2 size={14} />
                                        {t('hrm.department')}
                                    </div>
                                    <div className="hrm-employee-detail-value">
                                        {employee.department || <span className="hrm-employee-detail-not-updated">{t('hrm.not_updated')}</span>}
                                    </div>
                                </div>
                                <div className="hrm-employee-detail-field">
                                    <div className="hrm-employee-detail-label">
                                        <Users size={14} />
                                        {t('hrm.role')}
                                    </div>
                                    <div className="hrm-employee-detail-value">
                                        <Tag tone={getRoleTone(employee.role)}>{getRoleText(employee.role)}</Tag>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {(employee.created_at || employee.updated_at) && (
                            <div className="hrm-employee-detail-section">
                                <div className="hrm-employee-detail-section-title">{t('hrm.system_info')}</div>
                                <div className="hrm-employee-detail-grid">
                                    {employee.created_at && (
                                        <div className="hrm-employee-detail-field">
                                            <div className="hrm-employee-detail-label">{t('hrm.created_at')}</div>
                                            <div className="hrm-employee-detail-value">
                                                {dayjs(employee.created_at).format('DD/MM/YYYY HH:mm:ss')}
                                            </div>
                                        </div>
                                    )}
                                    {employee.updated_at && (
                                        <div className="hrm-employee-detail-field">
                                            <div className="hrm-employee-detail-label">{t('hrm.updated_at')}</div>
                                            <div className="hrm-employee-detail-value">
                                                {dayjs(employee.updated_at).format('DD/MM/YYYY HH:mm:ss')}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {profileEntries.length > 0 && (
                            <div className="hrm-employee-detail-section">
                                <div className="hrm-employee-detail-section-title">{t('hrm.additional_info')}</div>
                                <Card className="hrm-employee-detail-additional-info-card">
                                    <div className="hrm-employee-detail-additional-info-list">
                                        {pagedProfileEntries.map(([key, value]) => (
                                            <div className="hrm-employee-detail-additional-row" key={key}>
                                                <div className="hrm-employee-detail-additional-key">{key}</div>
                                                <pre className="hrm-employee-detail-additional-value">
                                                    {formatProfileValue(value)}
                                                </pre>
                                            </div>
                                        ))}
                                    </div>
                                    <AppPagination
                                        current={profilePage}
                                        pageSize={profilePageSize}
                                        total={profileEntries.length}
                                        onChange={(page, pageSize) => {
                                            setProfilePage(page);
                                            setProfilePageSize(pageSize || profilePageSize);
                                        }}
                                        showSizeChanger={!isMobile}
                                        size={isMobile ? 'small' : 'default'}
                                        align="center"
                                        hideOnSinglePage
                                    />
                                </Card>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="hrm-employee-detail-empty">
                        <Empty description={t('hrm.employee_not_found')} />
                    </div>
                )}
            </Modal>
        </>
    );
};

export default EmployeeDetail;
