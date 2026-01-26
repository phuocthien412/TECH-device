import React, { useEffect, useState, useRef } from 'react';
import { Loader2, Lock, Save, Trash2, Upload, User, Layers, Eye, EyeOff } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import axios, { AxiosError } from 'axios';
import { useAppStore } from '../../store/useAppStore';
import { notificationService } from '../../services/notificationService';
import { useTranslation } from 'react-i18next';
import Button from '../../components/ui/Button';
import '../../styles/admin-profile.css';

import type { ProfileFormValues, ApiResponse, UserData } from '../../types/adminProfile';

type FieldErrors = Partial<Record<keyof ProfileFormValues, string>>;

const AdminProfile: React.FC = () => {
    const { user, login } = useAppStore();
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [avatarPreview, setAvatarPreview] = useState<string | undefined>(undefined); // For preview when uploading
    const [formValues, setFormValues] = useState<ProfileFormValues>({
        full_name: '',
        old_password: '',
        password: '',
        confirm_password: '',
        email: '',
        avatar: ''
    });
    const [errors, setErrors] = useState<FieldErrors>({});
    const { t } = useTranslation();
    const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;
    const avatarWrapRef = useRef<HTMLDivElement | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [avatarSize, setAvatarSize] = useState<number>(96);
    const [roleNames, setRoleNames] = useState<Record<string, string>>({});
    const [departmentName, setDepartmentName] = useState<string>('');

    const formatRoleLabel = (role?: string) => {
        if (!role) return '';
        const parts = role.split(/[_-]+/).filter(Boolean);
        if (parts.length === 0) return role;
        return parts
            .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
            .join(' - ');
    };

    const getImageUrl = (path?: string) => {
        if (!path || path.trim() === '') return '';
        if (path.startsWith('http')) return path;
        return `${FILE_BASE_URL}${path}`;
    };


    // ... (existing code)

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                setLoading(true);
                const response = await axiosClient.get<ApiResponse<UserData>, ApiResponse<UserData>>('/users/me');
                // axiosClient interceptor returns response.data from axios, which is the APIResponse object
                // So response is already APIResponse<UserData>, and response.data is UserData
                const userData = response.data;
                setInitialData(userData);
                setFormValues((prev) => ({
                    ...prev,
                    full_name: userData.full_name ?? '',
                    email: userData.email ?? '',
                    avatar: userData.avatar ?? ''
                }));
                setDepartmentName(userData.department || '');

                // Update store with data from database
                if (user && userData) {
                    // ...
                    login({
                        ...user,
                        full_name: userData.full_name ?? user.full_name ?? '',
                        avatar: userData.avatar ?? user.avatar,
                        role: userData.role ?? user.role
                    });
                }
            } catch (error) {
                console.error('Failed to fetch profile:', error);
                notificationService.alert(t('common.error'), t('admin.profile.fetch_error'), 'error');
            } finally {
                setLoading(false);
            }
        };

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

        fetchProfile();
        fetchRoles();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // Only run once on mount

    // Make avatar responsive depending on container width
    useEffect(() => {
        const updateSize = () => {
            const w = avatarWrapRef.current?.offsetWidth || 320;
            // choose avatar size based on container width, clamp between 56 and 144
            const calculated = Math.max(56, Math.min(144, Math.floor(w * 0.28)));
            setAvatarSize(calculated);
        };

        updateSize();
        const ro = new (window).ResizeObserver(() => updateSize());
        if (avatarWrapRef.current) ro.observe(avatarWrapRef.current);
        return () => ro.disconnect();
    }, []);

    const [initialData, setInitialData] = useState<UserData | null>(null);
    const [isDirty, setIsDirty] = useState(false);
    const [showPasswordSection, setShowPasswordSection] = useState(false);
    const [showOldPassword, setShowOldPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    useEffect(() => {
        if (!initialData) {
            setIsDirty(false);
            return;
        }
        const isChanged =
            formValues.full_name !== (initialData.full_name || '') ||
            formValues.avatar !== (initialData.avatar || '') ||
            (showPasswordSection && (formValues.password !== '' || formValues.old_password !== ''));

        setIsDirty(isChanged);
    }, [formValues, initialData, showPasswordSection]);

    const handleAvatarUpload = async (file: File) => {
        const formData = new FormData();
        formData.append('file', file);
        setUploadingAvatar(true);
        try {
            const uploadRes = await axiosClient.post('/uploads/images', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            const uploadedPath = uploadRes?.data?.url;
            if (!uploadedPath) {
                throw new Error('No upload url returned');
            }
            setFormValues((prev) => ({
                ...prev,
                avatar: uploadedPath
            }));
            setAvatarPreview(uploadedPath);
            // Don't update store (SSOT) until Save is clicked
        } catch (error) {
            console.error('Avatar upload failed:', error);
            notificationService.alert(
                t('common.error'),
                t('admin.profile.avatar_upload_failed'),
                'error'
            );
        } finally {
            setUploadingAvatar(false);
        }
    };

    const handleRemoveAvatar = () => {
        setAvatarPreview(undefined);
        setFormValues((prev) => ({
            ...prev,
            avatar: ''
        }));
        // Don't update store until Save is clicked
    };

    const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        await handleAvatarUpload(file);
        event.target.value = '';
    };

    const validateForm = (values: ProfileFormValues): FieldErrors => {
        const nextErrors: FieldErrors = {};
        if (!values.full_name?.trim()) {
            nextErrors.full_name = t('admin.profile.full_name_required');
        }
        if (values.old_password && values.old_password.length < 6) {
            nextErrors.old_password = t('admin.profile.password_min_length');
        }
        if (values.password && values.password.length < 6) {
            nextErrors.password = t('admin.profile.password_min_length');
        }
        if (values.password && !values.old_password) {
            nextErrors.old_password = t('admin.profile.current_password_required');
        }
        if (values.old_password && !values.password) {
            nextErrors.password = t('admin.profile.new_password_required');
        }
        if (values.password && values.confirm_password !== values.password) {
            nextErrors.confirm_password = t('admin.profile.confirm_password_mismatch');
        }
        return nextErrors;
    };

    const handleInputChange =
        (field: keyof ProfileFormValues) => (event: React.ChangeEvent<HTMLInputElement>) => {
            const value = event.target.value;
            setFormValues((prev) => ({
                ...prev,
                [field]: value
            }));
            if (errors[field]) {
                setErrors((prev) => ({
                    ...prev,
                    [field]: undefined
                }));
            }
        };

    const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const validationErrors = validateForm(formValues);
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            return;
        }
        setSubmitting(true);
        try {
            const updateData: Partial<UserData> = {};
            // Only send changed fields
            if (formValues.full_name !== initialData?.full_name) updateData.full_name = formValues.full_name;
            if (formValues.avatar !== initialData?.avatar) updateData.avatar = formValues.avatar;

            const requestPayload: Partial<UserData & { password?: string; old_password?: string }> = {
                ...updateData
            };

            if (formValues.password) {
                requestPayload.password = formValues.password;
                requestPayload.old_password = formValues.old_password;
            }

            if (Object.keys(requestPayload).length === 0) {
                setSubmitting(false);
                return;
            }

            const response = await axiosClient.put<ApiResponse<UserData>, ApiResponse<UserData>>('/users/me', requestPayload);
            const updatedUser = response.data;

            // Update store with latest data from database
            if (user && updatedUser) {
                const newAvatar = updatedUser.avatar ?? formValues.avatar ?? user.avatar;
                login({
                    ...user,
                    full_name: updatedUser.full_name ?? user.full_name ?? '',
                    avatar: newAvatar,
                    role: updatedUser.role ?? user.role
                });
                setAvatarPreview(undefined); // Clear preview
            }

            setInitialData(updatedUser); // Update initial data to new state

            notificationService.alert(t('common.success'), t('admin.profile.update_success'), 'success');
            setFormValues((prev) => ({
                ...prev,
                password: '',
                confirm_password: '',
                old_password: ''
            }));
            setShowPasswordSection(false);
        } catch (err: unknown) {
            console.error('Update error:', err);
            let errorMessage = t('admin.profile.update_error');
            if (axios.isAxiosError(err)) {
                const axiosErr = err as AxiosError<{ detail?: string }>;
                const detail = axiosErr.response?.data?.detail;
                if (detail === 'Current password is required to change password') {
                    errorMessage = t('admin.profile.current_password_required');
                } else if (detail === 'Current password is incorrect') {
                    errorMessage = t('admin.profile.current_password_incorrect');
                } else {
                    errorMessage = detail ?? errorMessage;
                }
            }
            notificationService.alert(t('common.error'), errorMessage, 'error');
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="admin-profile-spinner" aria-live="polite">
                <Loader2 className="admin-spinner-icon" />
            </div>
        );
    }

    const avatarPath = avatarPreview || user?.avatar || formValues.avatar;
    const avatarSrc = avatarPath && avatarPath.trim() ? getImageUrl(avatarPath) : '';

    return (
        <div className="admin-profile-container">
            <div className="admin-profile-header">
                <h2 className="admin-profile-title">{t('admin.profile.title')}</h2>
                {user?.role && (
                    <span className="admin-profile-role">
                        {roleNames[user.role] || formatRoleLabel(user.role)}
                    </span>
                )}
            </div>
            <div className="admin-profile-card">
                <form onSubmit={onSubmit} className="admin-profile-form">
                    <div className="admin-profile-field">
                        <label className="admin-profile-label">{t('admin.profile.avatar_label')}</label>
                        <div ref={avatarWrapRef} className="admin-profile-avatar-wrapper">
                            <div className="admin-profile-avatar-grid">
                                <div className="admin-profile-avatar-col">
                                    <div
                                        className="admin-profile-avatar"
                                        style={{ width: avatarSize, height: avatarSize }}
                                    >
                                        {avatarSrc ? (
                                            <img
                                                src={avatarSrc}
                                                alt={t('admin.profile.avatar_label')}
                                                className="admin-profile-avatar-image"
                                            />
                                        ) : (
                                            <User className="admin-profile-avatar-icon" />
                                        )}
                                    </div>
                                </div>
                                <div className="admin-profile-avatar-col">
                                    <div className="admin-profile-avatar-controls">
                                        <input
                                            type="file"
                                            ref={fileInputRef}
                                            accept="image/*"
                                            className="admin-file-input" // Keeping class to hide it or we can use inline style
                                            style={{ display: 'none' }}
                                            onChange={handleAvatarChange}
                                        />
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            loading={uploadingAvatar}
                                            icon={<Upload size={16} />}
                                            onClick={() => fileInputRef.current?.click()}
                                            className="admin-profile-upload-btn"
                                            style={{ width: '100%', justifyContent: 'center' }}
                                        >
                                            {t('admin.profile.upload_avatar')}
                                        </Button>

                                        {(avatarPreview || user?.avatar) ? (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                className="admin-profile-remove-btn" // specific class if needed, or inline style
                                                style={{ color: '#ef4444', width: '100%', justifyContent: 'center' }}
                                                onClick={handleRemoveAvatar}
                                                disabled={uploadingAvatar}
                                                icon={<Trash2 size={16} />}
                                            >
                                                {t('admin.profile.remove_avatar')}
                                            </Button>
                                        ) : (
                                            <p className="admin-profile-hint">
                                                {t('admin.profile.avatar_hint')}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="admin-profile-field">
                        <label className="admin-profile-label" htmlFor="admin-email">
                            {t('admin.profile.email_label')}
                        </label>
                        <div className="admin-input">
                            <User className="admin-input-icon" />
                            <input
                                id="admin-email"
                                type="text"
                                value={user?.email ?? formValues.email ?? ''}
                                disabled
                                className="admin-input-control"
                            />
                        </div>
                    </div>

                    <div className="admin-profile-field">
                        <label className="admin-profile-label">
                            {t('hrm.department', 'Department')}
                        </label>
                        <div className="admin-input">
                            <Layers className="admin-input-icon" />
                            <input
                                type="text"
                                value={departmentName}
                                disabled
                                className="admin-input-control"
                                placeholder={t('hrm.departments.unassigned', 'Unassigned')}
                            />
                        </div>
                    </div>

                    <div className="admin-profile-field">
                        <label className="admin-profile-label" htmlFor="admin-fullname">
                            {t('admin.profile.full_name_label')}
                        </label>
                        <div className={`admin-input ${errors.full_name ? 'is-error' : ''}`}>
                            <User className="admin-input-icon" />
                            <input
                                id="admin-fullname"
                                type="text"
                                value={formValues.full_name}
                                onChange={handleInputChange('full_name')}
                                placeholder={t('admin.profile.full_name_placeholder')}
                                className="admin-input-control"
                            />
                        </div>
                        {errors.full_name && (
                            <span className="admin-profile-error">{errors.full_name}</span>
                        )}
                    </div>

                    <div className="admin-profile-password">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <h3 className="admin-profile-section-title">
                                {t('admin.profile.password_section_title')}
                            </h3>
                            <Button
                                type="button"
                                variant="text"
                                size="small"
                                onClick={() => {
                                    setShowPasswordSection(!showPasswordSection);
                                    if (showPasswordSection) {
                                        setFormValues(prev => ({ ...prev, password: '', old_password: '', confirm_password: '' }));
                                    }
                                }}
                            >
                                {showPasswordSection ? t('common.cancel_chg_password', 'Cancel') : t('common.change_password', 'Change Password')}
                            </Button>
                        </div>
                        {showPasswordSection && (
                            <p className="admin-profile-hint">
                                {t('admin.profile.password_section_hint')}
                            </p>
                        )}
                    </div>

                    {showPasswordSection && (
                        <>
                            <div className="admin-profile-field">
                                <label className="admin-profile-label" htmlFor="admin-old-password">
                                    {t('admin.profile.current_password_label')}
                                </label>
                                <div className={`admin-input ${errors.old_password ? 'is-error' : ''}`}>
                                    <Lock className="admin-input-icon" />
                                    <input
                                        id="admin-old-password"
                                        type={showOldPassword ? 'text' : 'password'}
                                        value={formValues.old_password}
                                        onChange={handleInputChange('old_password')}
                                        placeholder={t('admin.profile.current_password_placeholder')}
                                        className="admin-input-control"
                                        autoComplete="current-password"
                                    />
                                    <button
                                        type="button"
                                        className="admin-password-toggle"
                                        onClick={() => setShowOldPassword(!showOldPassword)}
                                        style={{
                                            border: 'none',
                                            background: 'transparent',
                                            cursor: 'pointer',
                                            padding: '0 8px',
                                            color: '#9ca3af',
                                            display: 'flex',
                                            alignItems: 'center'
                                        }}
                                    >
                                        {showOldPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                    </button>
                                </div>
                                {errors.old_password && (
                                    <span className="admin-profile-error">{errors.old_password}</span>
                                )}
                            </div>

                            <div className="admin-profile-field">
                                <label className="admin-profile-label" htmlFor="admin-password">
                                    {t('admin.profile.new_password_label')}
                                </label>
                                <div className={`admin-input ${errors.password ? 'is-error' : ''}`}>
                                    <Lock className="admin-input-icon" />
                                    <input
                                        id="admin-password"
                                        type={showNewPassword ? 'text' : 'password'}
                                        value={formValues.password}
                                        onChange={handleInputChange('password')}
                                        placeholder={t('admin.profile.new_password_placeholder')}
                                        className="admin-input-control"
                                        autoComplete="new-password"
                                    />
                                    <button
                                        type="button"
                                        className="admin-password-toggle"
                                        onClick={() => setShowNewPassword(!showNewPassword)}
                                        style={{
                                            border: 'none',
                                            background: 'transparent',
                                            cursor: 'pointer',
                                            padding: '0 8px',
                                            color: '#9ca3af',
                                            display: 'flex',
                                            alignItems: 'center'
                                        }}
                                    >
                                        {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                    </button>
                                </div>
                                {errors.password && (
                                    <span className="admin-profile-error">{errors.password}</span>
                                )}
                            </div>

                            <div className="admin-profile-field">
                                <label className="admin-profile-label" htmlFor="admin-confirm-password">
                                    {t('admin.profile.confirm_password_label')}
                                </label>
                                <div className={`admin-input ${errors.confirm_password ? 'is-error' : ''}`}>
                                    <Lock className="admin-input-icon" />
                                    <input
                                        id="admin-confirm-password"
                                        type={showConfirmPassword ? 'text' : 'password'}
                                        value={formValues.confirm_password}
                                        onChange={handleInputChange('confirm_password')}
                                        placeholder={t('admin.profile.confirm_password_placeholder')}
                                        className="admin-input-control"
                                        autoComplete="new-password"
                                    />
                                    <button
                                        type="button"
                                        className="admin-password-toggle"
                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        style={{
                                            border: 'none',
                                            background: 'transparent',
                                            cursor: 'pointer',
                                            padding: '0 8px',
                                            color: '#9ca3af',
                                            display: 'flex',
                                            alignItems: 'center'
                                        }}
                                    >
                                        {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                    </button>
                                </div>
                                {errors.confirm_password && (
                                    <span className="admin-profile-error">{errors.confirm_password}</span>
                                )}
                            </div>
                        </>
                    )}

                    <div className="admin-profile-actions">
                        {isDirty && (
                            <div style={{ display: 'flex', flexDirection: 'column', width: '100%', gap: '8px' }}>
                                <Button
                                    type="submit"
                                    variant="primary"
                                    loading={submitting}
                                    icon={<Save size={16} />}
                                    className="admin-profile-submit-btn"
                                    style={{ width: '100%', justifyContent: 'center' }}
                                >
                                    {t('admin.profile.submit')}
                                </Button>
                                <span style={{ color: '#eab308', fontSize: '0.875rem', textAlign: 'center', marginTop: '4px' }}>
                                    {t('common.unsaved_changes')}
                                </span>
                            </div>
                        )}
                    </div>
                </form>
            </div>
        </div>
    );
};

export default AdminProfile;
