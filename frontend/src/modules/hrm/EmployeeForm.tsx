// src/modules/hrm/EmployeeForm.tsx
// Version: 2.0 - Custom UI employee form with responsive sections
import React, { useEffect, useMemo, useState, useRef } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import ImageUploader from '../../components/common/ImageUploader';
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
import '../../styles/admin/hrm/hrm-employee-form.css';

type EmployeeFormValues =
    | (EmployeeCreate & { confirm_password?: string })
    | (EmployeeUpdate & { employee_code?: string; email?: string; confirm_password?: string; current_password?: string });

interface EmployeeFormProps {
    visible: boolean;
    onCancel: () => void;
    onSubmit: (values: EmployeeFormValues) => void;
    initialValues?: Employee | null;
    loading?: boolean;
    nextEmployeeCode?: string;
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
    current_password?: string;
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
    nextEmployeeCode,
}) => {
    const isEdit = !!initialValues;
    const { t } = useTranslation();
    const { confirm } = useConfirmPopup();
    const { notify, contextHolder } = useNotify();

    const { user: currentUser } = useAppStore();
    const currentRole = currentUser?.role;
    const [roles, setRoles] = useState<{ key: string; name: string; department_id?: string }[]>([]);
    const [rolesLoading, setRolesLoading] = useState(false);

    const [errors, setErrors] = useState<FormErrors>({});
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [avatarFile, setAvatarFile] = useState<File | null>(null);
    const [formValues, setFormValues] = useState<FormState>({
        employee_code: '',
        full_name: '',
        email: '',
        phone: '',
        department: '',
        role: 'staff',
        password: '',
        confirm_password: '',
        current_password: '',
        is_active: true,
        avatar: '',
    });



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

    const [departments, setDepartments] = useState<{ _id: string; name: string }[]>([]);
    const dataFetchedRef = useRef(false);

    useEffect(() => {
        const fetchData = async () => {
            setRolesLoading(true);
            try {
                // Fetch roles
                const rolesRes = await axiosClient.get('/roles');
                const rolesList = (rolesRes as any).data as { key: string; name: string; department_id?: string }[];
                setRoles(rolesList || []);

                // Fetch departments
                const deptRes = await axiosClient.get('/departments');
                const deptList = deptRes.data as { _id: string; name: string }[];
                setDepartments(deptList || []);
            } catch (error) {
                console.error('Failed to fetch data', error);
                setRoles([
                    { key: 'manager', name: t('hrm.role_manager') },
                    { key: 'staff', name: t('hrm.role_staff') },
                ]);
            } finally {
                setRolesLoading(false);
            }
        };

        if (visible) {
            if (!dataFetchedRef.current) {
                dataFetchedRef.current = true;
                fetchData();
            }
        } else {
            dataFetchedRef.current = false;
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
                    current_password: '',
                    is_active: initialValues.is_active ?? true,
                    avatar: initialValues.avatar || '',
                });
            } else {
                setFormValues({
                    employee_code: nextEmployeeCode || '',
                    full_name: '',
                    email: '',
                    phone: '',
                    department: '',
                    role: 'staff',
                    password: '',
                    confirm_password: '',
                    current_password: '',
                    is_active: true,
                    avatar: '',
                });
            }
            setErrors({});
            setAvatarFile(null);
            // Reset password visibility
            setShowPassword(false);
            setShowConfirmPassword(false);
            setShowCurrentPassword(false);
        }
    }, [visible, initialValues, t, nextEmployeeCode]);

    const availableRoles = useMemo(() => {
        let list = roles;

        // Filter by Department if selected
        if (formValues.department) {
            // formValues.department stores the NAME. Find ID.
            const selectedDeptObj = departments.find(d => d.name === formValues.department);
            const selectedDeptId = selectedDeptObj?._id;

            if (selectedDeptId) {
                list = list.filter(r => r.department_id === selectedDeptId);
            }
        }

        if (currentRole === 'manager') {
            return list.filter((r) => r.key === 'staff');
        }
        return list.filter((r) => r.key !== 'admin');
    }, [roles, currentRole, formValues.department, departments, t]);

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
        if (!formValues.department) {
            nextErrors.department = t('hrm.department_required');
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
            notify('warning', t('common.warning', 'Warning'), t('hrm.form_error'));
            return;
        }

        confirm({
            title: isEdit ? t('hrm.confirm_edit_employee') : t('hrm.confirm_add_employee'),
            content: isEdit
                ? t('hrm.confirm_edit_employee_message', { name: formValues.full_name })
                : t('hrm.confirm_add_employee_message', { name: formValues.full_name }),
            okType: 'primary',
            onConfirm: async () => {
                try {
                    // Upload avatar if changed
                    let avatarUrl = formValues.avatar;
                    if (avatarFile) {
                        const formData = new FormData();
                        formData.append('file', avatarFile);
                        formData.append('folder', 'hrm/employee');
                        const response = await axiosClient.post('/uploads/images', formData, {
                            headers: { 'Content-Type': 'multipart/form-data' },
                        });
                        const data = response as { data?: { url?: string } };
                        if (data?.data?.url) {
                            avatarUrl = data.data.url;
                        }
                    }

                    const payloadWithAvatar = isEdit
                        ? { ...formValues, avatar: avatarUrl, employee_code: formValues.employee_code || undefined }
                        : { ...formValues, avatar: avatarUrl };

                    if (isEdit) {
                        const { confirm_password, password, current_password, ...rest } = payloadWithAvatar as any;
                        const payload: EmployeeUpdate & { employee_code?: string; email?: string; confirm_password?: string; current_password?: string; } = {
                            ...rest,
                            ...(password ? { password } : {}),
                            ...(current_password ? { current_password } : {}),
                        };
                        onSubmit(payload);
                        return;
                    }

                    const payload: EmployeeCreate & { confirm_password?: string } = {
                        ...payloadWithAvatar,
                    } as any;
                    onSubmit(payload);
                } catch (error) {
                    console.error('Avatar upload failed', error);
                    notify('error', t('common.error'), t('hrm.avatar_upload_failed'));
                }
            },
        });
    };





    const renderSection = (section: 'basic' | 'contact' | 'work' | 'security' | 'status') => {
        if (section === 'basic') {
            return (
                <div className="hrm-employee-form-section">
                    <div className="hrm-employee-form-section-title">{t('hrm.basic_info')}</div>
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
                            <label>
                                {t('hrm.department')}
                                <span style={{ color: 'red', marginLeft: 4 }}>*</span>
                            </label>
                            <Select
                                bordered
                                value={formValues.department || ''}
                                onChange={(value) => updateField('department', value)}
                                placeholder={t('hrm.department_placeholder')}
                                options={departments.map(d => ({ label: d.name, value: d.name }))}
                            />
                            {errors.department && <span className="hrm-employee-form-error">{errors.department}</span>}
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
                                <label>{t('hrm.current_password')}</label>
                                <Input
                                    type={showCurrentPassword ? 'text' : 'password'}
                                    placeholder="********"
                                    value={formValues.current_password || ''}
                                    onChange={(event) => updateField('current_password', event.target.value)}
                                    suffix={
                                        <button
                                            type="button"
                                            className="hrm-password-toggle-btn"
                                            onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                                            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex' }}
                                        >
                                            {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                        </button>
                                    }
                                />
                            </div>
                            <div className="hrm-employee-form-field">
                                <label>{t('hrm.password')}</label>
                                <Input
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder="********"
                                    value={formValues.password}
                                    onChange={(event) => updateField('password', event.target.value)}
                                    suffix={
                                        <button
                                            type="button"
                                            className="hrm-password-toggle-btn"
                                            onClick={() => setShowPassword(!showPassword)}
                                            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex' }}
                                        >
                                            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                        </button>
                                    }
                                />
                                {errors.password && <span className="hrm-employee-form-error">{errors.password}</span>}
                            </div>
                            <div className="hrm-employee-form-field">
                                <label>{t('hrm.confirm_password')}</label>
                                <Input
                                    type={showConfirmPassword ? 'text' : 'password'}
                                    placeholder="********"
                                    value={formValues.confirm_password}
                                    onChange={(event) => updateField('confirm_password', event.target.value)}
                                    suffix={
                                        <button
                                            type="button"
                                            className="hrm-password-toggle-btn"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex' }}
                                        >
                                            {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                        </button>
                                    }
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
                                type={showPassword ? 'text' : 'password'}
                                placeholder="********"
                                value={formValues.password}
                                onChange={(event) => updateField('password', event.target.value)}
                                suffix={
                                    <button
                                        type="button"
                                        className="hrm-password-toggle-btn"
                                        onClick={() => setShowPassword(!showPassword)}
                                        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex' }}
                                    >
                                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                }
                            />
                            {errors.password && <span className="hrm-employee-form-error">{errors.password}</span>}
                        </div>
                        <div className="hrm-employee-form-field">
                            <label>
                                {t('hrm.confirm_password')}
                                <span style={{ color: 'red', marginLeft: 4 }}>*</span>
                            </label>
                            <Input
                                type={showConfirmPassword ? 'text' : 'password'}
                                placeholder="********"
                                value={formValues.confirm_password}
                                onChange={(event) => updateField('confirm_password', event.target.value)}
                                suffix={
                                    <button
                                        type="button"
                                        className="hrm-password-toggle-btn"
                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex' }}
                                    >
                                        {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                }
                            />
                            {errors.confirm_password && <span className="hrm-employee-form-error">{errors.confirm_password}</span>}
                        </div>
                    </div>
                </div>
            );
        }

        if (section === 'status') {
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
        }
    };

    const sections: Array<'basic' | 'contact' | 'work' | 'security' | 'status'> = [
        'basic',
        'contact',
        'work',
        'security',
        'status',
    ];

    const hasChanges = useMemo(() => {
        if (!isEdit || !initialValues) return true;

        if (avatarFile) return true;
        if (formValues.password) return true;

        if (formValues.employee_code !== initialValues.employee_code) return true;
        if (formValues.full_name !== initialValues.full_name) return true;
        if (formValues.email !== initialValues.email) return true;

        const initialPhone = initialValues.phone || '';
        const currentPhone = formValues.phone || '';
        if (currentPhone !== initialPhone) return true;

        const initialDept = initialValues.department || '';
        const currentDept = formValues.department || '';
        if (currentDept !== initialDept) return true;

        if (formValues.role !== initialValues.role) return true;
        if (formValues.is_active !== (initialValues.is_active ?? true)) return true;

        const initialAvatar = initialValues.avatar || '';
        const currentAvatar = formValues.avatar || '';
        if (currentAvatar !== initialAvatar) return true;

        return false;
    }, [formValues, initialValues, isEdit, avatarFile]);


    const handleClose = () => {
        if (hasChanges) {
            confirm({
                title: t('hrm.confirm_exit_form_title', 'Thoát mà không lưu?'),
                content: t('hrm.confirm_exit_form_content', 'Các thay đổi chưa được lưu sẽ bị mất. Bạn có muốn thoát không?'),
                okType: 'danger',
                okText: t('common.exit', 'Thoát'),
                cancelText: t('common.cancel'),
                onConfirm: onCancel,
            });
        } else {
            onCancel();
        }
    };


    return (
        <>
            {contextHolder}
            <Modal
                title={isEdit ? t('hrm.edit_employee') : t('hrm.add_employee')}
                open={visible}
                onClose={handleClose}
                onConfirm={handleConfirmSubmit}
                confirmText={isEdit ? t('hrm.edit_employee') : t('hrm.add_employee')}
                cancelText={t('common.cancel')}
                loading={loading}
                width={isMobile ? 360 : 720}
                className="hrm-employee-form-modal"
                disableConfirm={!hasChanges && isEdit}
            >
                <div className="hrm-employee-form">
                    <div className="hrm-employee-form-avatar">
                        <ImageUploader
                            value={avatarFile ? [avatarFile] : (formValues.avatar ? [formValues.avatar] : [])}
                            onChange={(imgs) => {
                                const img = imgs[0];
                                if (img instanceof File) {
                                    setAvatarFile(img);
                                } else {
                                    setAvatarFile(null);
                                    updateField('avatar', (img as string) || '');
                                }
                            }}
                            maxCount={1}
                            variant="avatar"
                        />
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
