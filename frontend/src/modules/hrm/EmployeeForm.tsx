// src/modules/hrm/EmployeeForm.tsx
// Version: 2.0 - Custom UI employee form with responsive sections
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import axiosClient from '../../api/axiosClient';
import type { Employee, EmployeeCreate, EmployeeUpdate } from '../../types/employee';
import { useAppStore } from '../../store/useAppStore';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { useNotify } from '../../hooks/useNotify';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Switch from '../../components/ui/Switch';
import Avatar from '../../components/ui/Avatar';
import Button from '../../components/ui/Button';
import '../../styles/hrm-employee-form.css';

type EmployeeFormValues =
    | (EmployeeCreate & { confirm_password?: string })
    | (EmployeeUpdate & { employee_code?: string; email?: string; confirm_password?: string });

interface EmployeeFormProps {
    visible: boolean;
    onCancel: () => void;
    onSubmit: (values: EmployeeFormValues) => void;
    initialValues?: Employee | null;
    loading?: boolean;
}

type FormState = {
    employee_code: string;
    full_name: string;
    email: string;
    phone?: string;
    department?: string;
    role: string;
    password: string;
    confirm_password: string;
    is_active: boolean;
    avatar?: string;
};

type FormErrors = Partial<Record<keyof FormState, string>>;

const EmployeeForm: React.FC<EmployeeFormProps> = ({
    visible,
    onCancel,
    onSubmit,
    initialValues,
    loading,
}) => {
    const isEdit = !!initialValues;
    const { t } = useTranslation();
    const { confirm } = useConfirmPopup();
    const { notify, contextHolder } = useNotify();
    const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;
    const { user: currentUser } = useAppStore();
    const currentRole = currentUser?.role;
    const [roles, setRoles] = useState<{ key: string; name: string }[]>([]);
    const [rolesLoading, setRolesLoading] = useState(false);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [errors, setErrors] = useState<FormErrors>({});
    const [formValues, setFormValues] = useState<FormState>({
        employee_code: '',
        full_name: '',
        email: '',
        phone: '',
        department: '',
        role: 'staff',
        password: '',
        confirm_password: '',
        is_active: true,
        avatar: '',
    });

    const getImageUrl = (path?: string) => {
        if (!path || path.trim() === '') return '';
        if (path.startsWith('http')) return path;
        return `${FILE_BASE_URL}${path}`;
    };

    const useBreakpoints = () => {
        const [state, setState] = useState({ md: false });

        useEffect(() => {
            const mdQuery = window.matchMedia('(min-width: 768px)');
            const update = () => setState({ md: mdQuery.matches });
            update();
            mdQuery.addEventListener?.('change', update);
            return () => mdQuery.removeEventListener?.('change', update);
        }, []);

        return state;
    };

    const screens = useBreakpoints();
    const isMobile = !screens.md;

    useEffect(() => {
        const fetchRoles = async () => {
            setRolesLoading(true);
            try {
                const res = await axiosClient.get('/roles');
                const list = (res as any).data as { key: string; name: string }[];
                setRoles(list || []);
            } catch (error) {
                console.error('Failed to fetch roles', error);
                setRoles([
                    { key: 'manager', name: t('hrm.role_manager') || 'Manager' },
                    { key: 'staff', name: t('hrm.role_staff') || 'Staff' },
                ]);
            } finally {
                setRolesLoading(false);
            }
        };

        if (visible) {
            fetchRoles();
        }

        if (visible) {
            if (initialValues) {
                setFormValues({
                    employee_code: initialValues.employee_code || '',
                    full_name: initialValues.full_name || '',
                    email: initialValues.email || '',
                    phone: initialValues.phone || '',
                    department: initialValues.department || '',
                    role: initialValues.role || 'staff',
                    password: '',
                    confirm_password: '',
                    is_active: initialValues.is_active ?? true,
                    avatar: initialValues.avatar || '',
                });
            } else {
                setFormValues({
                    employee_code: '',
                    full_name: '',
                    email: '',
                    phone: '',
                    department: '',
                    role: 'staff',
                    password: '',
                    confirm_password: '',
                    is_active: true,
                    avatar: '',
                });
            }
            setErrors({});
        }
    }, [visible, initialValues, t]);

    const availableRoles = useMemo(() => {
        const list = roles.length
            ? roles
            : [
                { key: 'manager', name: t('hrm.role_manager') || 'Manager' },
                { key: 'staff', name: t('hrm.role_staff') || 'Staff' },
            ];

        if (currentRole === 'manager') {
            return list.filter((r) => r.key === 'staff');
        }
        return list.filter((r) => r.key !== 'admin');
    }, [roles, currentRole, t]);

    const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
        setFormValues((prev) => ({ ...prev, [key]: value }));
        setErrors((prev) => ({ ...prev, [key]: undefined }));
    };

    const validate = (): FormErrors => {
        const nextErrors: FormErrors = {};
        if (!formValues.employee_code.trim()) {
            nextErrors.employee_code = t('hrm.code_required');
        }
        if (!formValues.full_name.trim()) {
            nextErrors.full_name = t('hrm.name_required');
        }
        if (!formValues.email.trim()) {
            nextErrors.email = t('hrm.email_required');
        } else if (!/^\S+@\S+\.\S+$/.test(formValues.email)) {
            nextErrors.email = t('hrm.email_invalid');
        }
        if (!formValues.role) {
            nextErrors.role = t('hrm.role_required');
        }
        if (!isEdit) {
            if (!formValues.password) {
                nextErrors.password = t('hrm.password_required');
            } else if (formValues.password.length < 6) {
                nextErrors.password = t('hrm.password_min');
            }
            if (!formValues.confirm_password) {
                nextErrors.confirm_password = t('hrm.confirm_password_required');
            } else if (formValues.confirm_password !== formValues.password) {
                nextErrors.confirm_password = t('hrm.password_mismatch');
            }
        } else if (formValues.password || formValues.confirm_password) {
            if (formValues.password && formValues.password.length < 6) {
                nextErrors.password = t('hrm.password_min');
            }
            if (formValues.password !== formValues.confirm_password) {
                nextErrors.confirm_password = t('hrm.password_mismatch');
            }
        }
        return nextErrors;
    };

    const handleConfirmSubmit = () => {
        const validationErrors = validate();
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            notify('warning', t('common.warning', 'Warning'), t('hrm.form_error', 'Please check required fields'));
            return;
        }

        confirm({
            title: isEdit ? t('hrm.confirm_edit_employee') : t('hrm.confirm_add_employee'),
            content: isEdit
                ? t('hrm.confirm_edit_employee_message', { name: formValues.full_name })
                : t('hrm.confirm_add_employee_message', { name: formValues.full_name }),
            okType: 'primary',
            onConfirm: () => {
                if (isEdit) {
                    const { confirm_password, password, ...rest } = formValues;
                    const payload: EmployeeUpdate & { employee_code?: string; email?: string; confirm_password?: string } = {
                        ...rest,
                        ...(password ? { password } : {}),
                    };
                    onSubmit(payload);
                    return;
                }

                const payload: EmployeeCreate & { confirm_password?: string } = {
                    ...formValues,
                };
                onSubmit(payload);
            },
        });
    };

    const handleAvatarUpload = async (file: File) => {
        const formData = new FormData();
        formData.append('file', file);
        setUploadingAvatar(true);
        try {
            const uploadRes = await axiosClient.post('/uploads/images', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            const uploadedPath = (uploadRes as any)?.data?.url;
            if (!uploadedPath) {
                throw new Error('No upload url returned');
            }
            updateField('avatar', uploadedPath);
            notify('success', t('common.success'), t('hrm.avatar_update_success'));
        } catch (err) {
            console.error('Avatar upload failed:', err);
            notify('error', t('common.error'), t('hrm.avatar_update_failed'));
        } finally {
            setUploadingAvatar(false);
        }
    };

    const confirmRemoveAvatar = () => {
        confirm({
            title: t('admin.profile.remove_avatar'),
            content: t('admin.profile.remove_avatar_confirm', 'Remove current avatar?'),
            okType: 'danger',
            onConfirm: () => updateField('avatar', ''),
        });
    };

    const avatarFallback = useMemo(() => {
        const source = formValues.full_name?.trim();
        if (!source) return 'HR';
        const parts = source.split(' ').filter(Boolean);
        if (parts.length >= 2) {
            return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
        }
        return source.slice(0, 2).toUpperCase();
    }, [formValues.full_name]);

    const renderSection = (section: 'basic' | 'contact' | 'work' | 'security' | 'status') => {
        if (section === 'basic') {
            return (
                <div className="hrm-employee-form-section">
                    <div className="hrm-employee-form-section-title">{t('hrm.basic_info', 'Basic information')}</div>
                    <div className="hrm-employee-form-grid">
                        <div className="hrm-employee-form-field">
                            <label>
                                {t('hrm.code')}
                                <span style={{ color: 'red', marginLeft: 4 }}>*</span>
                            </label>
                            <Input
                                placeholder={t('hrm.code_placeholder')}
                                value={formValues.employee_code}
                                onChange={(event) => updateField('employee_code', event.target.value)}
                                disabled={isEdit}
                            />
                            {errors.employee_code && <span className="hrm-employee-form-error">{errors.employee_code}</span>}
                        </div>
                        <div className="hrm-employee-form-field">
                            <label>
                                {t('hrm.name')}
                                <span style={{ color: 'red', marginLeft: 4 }}>*</span>
                            </label>
                            <Input
                                placeholder={t('hrm.name_placeholder')}
                                value={formValues.full_name}
                                onChange={(event) => updateField('full_name', event.target.value)}
                            />
                            {errors.full_name && <span className="hrm-employee-form-error">{errors.full_name}</span>}
                        </div>
                    </div>
                </div>
            );
        }

        if (section === 'contact') {
            return (
                <div className="hrm-employee-form-section">
                    <div className="hrm-employee-form-section-title">{t('hrm.contact_info')}</div>
                    <div className="hrm-employee-form-grid">
                        <div className="hrm-employee-form-field">
                            <label>
                                Email
                                <span style={{ color: 'red', marginLeft: 4 }}>*</span>
                            </label>
                            <Input
                                placeholder={t('hrm.email_placeholder')}
                                value={formValues.email}
                                onChange={(event) => updateField('email', event.target.value)}
                                disabled={isEdit}
                            />
                            {errors.email && <span className="hrm-employee-form-error">{errors.email}</span>}
                        </div>
                        <div className="hrm-employee-form-field">
                            <label>{t('hrm.phone')}</label>
                            <Input
                                placeholder={t('hrm.phone_placeholder')}
                                value={formValues.phone || ''}
                                onChange={(event) => updateField('phone', event.target.value)}
                            />
                        </div>
                    </div>
                </div>
            );
        }

        if (section === 'work') {
            return (
                <div className="hrm-employee-form-section">
                    <div className="hrm-employee-form-section-title">{t('hrm.work_info')}</div>
                    <div className="hrm-employee-form-grid">
                        <div className="hrm-employee-form-field">
                            <label>{t('hrm.department')}</label>
                            <Input
                                placeholder={t('hrm.department_placeholder')}
                                value={formValues.department || ''}
                                onChange={(event) => updateField('department', event.target.value)}
                            />
                        </div>
                        <div className="hrm-employee-form-field">
                            <label>
                                {t('hrm.role')}
                                <span style={{ color: 'red', marginLeft: 4 }}>*</span>
                            </label>
                            <Select
                                disabled={currentRole === 'manager' && initialValues?.role === 'admin'}
                                loading={rolesLoading}
                                value={formValues.role}
                                onChange={(value) => updateField('role', value)}
                                options={[
                                    ...(initialValues?.role === 'admin'
                                        ? [{ label: t('hrm.role_admin'), value: 'admin' }]
                                        : []),
                                    ...availableRoles.map((role) => ({
                                        label: role.name || role.key,
                                        value: role.key,
                                    })),
                                ]}
                                bordered
                            />
                            {errors.role && <span className="hrm-employee-form-error">{errors.role}</span>}
                        </div>
                    </div>
                </div>
            );
        }

        if (section === 'security') {
            if (isEdit) {
                return (
                    <div className="hrm-employee-form-section">
                        <div className="hrm-employee-form-section-title">{t('hrm.password')}</div>
                        <div className="hrm-employee-form-grid">
                            <div className="hrm-employee-form-field">
                                <label>{t('hrm.password')}</label>
                                <Input
                                    type="password"
                                    placeholder="********"
                                    value={formValues.password}
                                    onChange={(event) => updateField('password', event.target.value)}
                                />
                                {errors.password && <span className="hrm-employee-form-error">{errors.password}</span>}
                            </div>
                            <div className="hrm-employee-form-field">
                                <label>{t('hrm.confirm_password')}</label>
                                <Input
                                    type="password"
                                    placeholder="********"
                                    value={formValues.confirm_password}
                                    onChange={(event) => updateField('confirm_password', event.target.value)}
                                />
                                {errors.confirm_password && <span className="hrm-employee-form-error">{errors.confirm_password}</span>}
                            </div>
                        </div>
                    </div>
                );
            }
            return (
                <div className="hrm-employee-form-section">
                    <div className="hrm-employee-form-section-title">{t('hrm.password')}</div>
                    <div className="hrm-employee-form-grid">
                        <div className="hrm-employee-form-field">
                            <label>
                                {t('hrm.password')}
                                <span style={{ color: 'red', marginLeft: 4 }}>*</span>
                            </label>
                            <Input
                                type="password"
                                placeholder="********"
                                value={formValues.password}
                                onChange={(event) => updateField('password', event.target.value)}
                            />
                            {errors.password && <span className="hrm-employee-form-error">{errors.password}</span>}
                        </div>
                        <div className="hrm-employee-form-field">
                            <label>
                                {t('hrm.confirm_password')}
                                <span style={{ color: 'red', marginLeft: 4 }}>*</span>
                            </label>
                            <Input
                                type="password"
                                placeholder="********"
                                value={formValues.confirm_password}
                                onChange={(event) => updateField('confirm_password', event.target.value)}
                            />
                            {errors.confirm_password && <span className="hrm-employee-form-error">{errors.confirm_password}</span>}
                        </div>
                    </div>
                </div>
            );
        }

        return (
            <div className="hrm-employee-form-section">
                <div className="hrm-employee-form-section-title">{t('hrm.status')}</div>
                <div className="hrm-employee-form-status">
                    <Switch
                        checked={formValues.is_active}
                        onChange={(value) => updateField('is_active', value)}
                    />
                    <span>{formValues.is_active ? t('hrm.active') : t('hrm.inactive')}</span>
                </div>
            </div>
        );
    };

    const sections: Array<'basic' | 'contact' | 'work' | 'security' | 'status'> = [
        'basic',
        'contact',
        'work',
        'security',
        'status',
    ];

    return (
        <>
            {contextHolder}
            <Modal
                title={isEdit ? t('hrm.edit_employee') : t('hrm.add_employee')}
                open={visible}
                onClose={onCancel}
                onConfirm={handleConfirmSubmit}
                confirmText={isEdit ? t('hrm.edit_employee') : t('hrm.add_employee')}
                cancelText={t('common.cancel')}
                loading={loading}
                width={isMobile ? 360 : 720}
                className="hrm-employee-form-modal"
            >
                <div className="hrm-employee-form">
                    <div className="hrm-employee-form-avatar">
                        <Avatar
                            size={80}
                            src={formValues.avatar ? getImageUrl(formValues.avatar) : undefined}
                            fallback={avatarFallback}
                        />
                        <div className="hrm-employee-form-avatar-actions">
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                className="hrm-employee-form-file"
                                onChange={(event) => {
                                    const file = event.target.files?.[0];
                                    if (file) {
                                        handleAvatarUpload(file);
                                    }
                                    event.currentTarget.value = '';
                                }}
                                disabled={uploadingAvatar}
                            />
                            <Button
                                variant="secondary"
                                icon={<Upload size={16} />}
                                onClick={() => fileInputRef.current?.click()}
                                loading={uploadingAvatar}
                            >
                                {t('hrm.change_avatar')}
                            </Button>
                            {formValues.avatar && (
                                <Button
                                    variant="danger"
                                    icon={<Trash2 size={16} />}
                                    onClick={confirmRemoveAvatar}
                                    disabled={uploadingAvatar}
                                >
                                    {t('admin.profile.remove_avatar')}
                                </Button>
                            )}
                            <p className="hrm-employee-form-avatar-hint">
                                {t('admin.profile.avatar_hint')}
                            </p>
                        </div>
                    </div>

                    {sections.map((section) => (
                        <React.Fragment key={section}>{renderSection(section)}</React.Fragment>
                    ))}
                </div>
            </Modal>
        </>
    );
};

export default EmployeeForm;
