import React, { useEffect, useState, useRef } from 'react';
import { Loader2, Save, Trash2, Upload, User, Layers, Phone } from 'lucide-react';
import axiosClient from '../../../api/axiosClient';
import axios, { AxiosError } from 'axios';
import { useAppStore } from '../../../store/useAppStore';
import { notificationService } from '../../../services/notificationService';
import { useTranslation } from 'react-i18next';
import Button from '../../../components/ui/Button';
import '../../../styles/admin/profile/admin-profile.css';
import type { ProfileFormValues, ApiResponse, UserData } from '../../../types/adminProfile';
import PasswordField from './components/PasswordField';
import ImageCropModal from '../../../components/common/ImageCropModal';

type FieldErrors = Partial<Record<keyof ProfileFormValues, string>>;

const AdminProfile: React.FC = () => {
    const { user, login } = useAppStore();
    const { t } = useTranslation();
    const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [avatarPreview, setAvatarPreview] = useState<string | undefined>(undefined);
    const [formValues, setFormValues] = useState<ProfileFormValues>({
        full_name: '', old_password: '', password: '', confirm_password: '', email: '', avatar: '', phone: ''
    });
    const [errors, setErrors] = useState<FieldErrors>({});
    const [initialData, setInitialData] = useState<UserData | null>(null);
    const [isDirty, setIsDirty] = useState(false);
    const [showPasswordSection, setShowPasswordSection] = useState(false);
    const [showOldPassword, setShowOldPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [roleNames, setRoleNames] = useState<Record<string, string>>({});
    const [departmentName, setDepartmentName] = useState<string>('');
    const [avatarSize, setAvatarSize] = useState<number>(96);
    const fetchingRef = useRef(false);

    const [pendingCropFile, setPendingCropFile] = useState<string | null>(null);
    const [isCropModalOpen, setIsCropModalOpen] = useState(false);

    const avatarWrapRef = useRef<HTMLDivElement | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const formatRoleLabel = (role?: string) => {
        if (!role) return '';
        return role.split(/[_-]+/).filter(Boolean)
            .map((p) => `${p.charAt(0).toUpperCase()}${p.slice(1)}`)
            .join(' - ');
    };

    const getImageUrl = (path?: string) => {
        if (!path || path.trim() === '') return '';
        if (path.startsWith('http')) return path;
        return `${FILE_BASE_URL}${path}`;
    };

    const initData = async () => {
        if (fetchingRef.current) return;
        fetchingRef.current = true;
        setLoading(true);
        try {
            const [profileRes, rolesRes] = await Promise.all([
                axiosClient.get<ApiResponse<UserData>, ApiResponse<UserData>>('/users/me'),
                axiosClient.get('/roles').catch(() => ({ data: [] }))
            ]);

            const userData = profileRes.data;
            setInitialData(userData);
            setFormValues((prev) => ({
                ...prev,
                full_name: userData.full_name ?? '',
                email: userData.email ?? '',
                avatar: userData.avatar ?? '',
                phone: userData.phone ?? ''
            }));
            setDepartmentName(userData.department || '');
            if (user && userData) {
                login({ ...user, full_name: userData.full_name ?? user.full_name ?? '', avatar: userData.avatar ?? user.avatar, role: userData.role ?? user.role });
            }

            const roleList = (rolesRes as any).data as { key: string; name?: string }[];
            const map: Record<string, string> = {};
            roleList?.forEach((r) => { if (r?.key) map[r.key] = r.name || r.key; });
            setRoleNames(map);
        } catch (error) {
            console.error('Failed to initialize profile data:', error);
            notificationService.alert(t('common.error'), t('admin.profile.fetch_error'), 'error');
        } finally {
            setLoading(false);
            fetchingRef.current = false;
        }
    };

    useEffect(() => {
        initData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Responsive avatar sizing
    useEffect(() => {
        const updateSize = () => {
            const w = avatarWrapRef.current?.offsetWidth || 320;
            setAvatarSize(Math.max(56, Math.min(144, Math.floor(w * 0.28))));
        };
        updateSize();
        const ro = new (window).ResizeObserver(() => updateSize());
        if (avatarWrapRef.current) ro.observe(avatarWrapRef.current);
        return () => ro.disconnect();
    }, []);

    // Dirty state tracking
    useEffect(() => {
        if (!initialData) { setIsDirty(false); return; }
        setIsDirty(
            formValues.full_name !== (initialData.full_name || '') ||
            formValues.avatar !== (initialData.avatar || '') ||
            formValues.phone !== (initialData.phone || '') ||
            (showPasswordSection && (formValues.password !== '' || formValues.old_password !== ''))
        );
    }, [formValues, initialData, showPasswordSection]);

    const handleAvatarUpload = async (file: File) => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('folder', 'admin/profile');
        setUploadingAvatar(true);
        try {
            const uploadRes = await axiosClient.post('/uploads/images', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
            const uploadedPath = uploadRes?.data?.url;
            if (!uploadedPath) throw new Error('No upload url returned');
            setFormValues((prev) => ({ ...prev, avatar: uploadedPath }));
            setAvatarPreview(uploadedPath);
        } catch (error) {
            console.error('Avatar upload failed:', error);
            notificationService.alert(t('common.error'), t('admin.profile.avatar_upload_failed'), 'error');
        } finally {
            setUploadingAvatar(false);
        }
    };

    const handleRemoveAvatar = () => {
        setAvatarPreview(undefined);
        setFormValues((prev) => ({ ...prev, avatar: '' }));
    };

    const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.addEventListener('load', () => {
            setPendingCropFile(reader.result?.toString() || null);
            setIsCropModalOpen(true);
        });
        reader.readAsDataURL(file);
        
        event.target.value = '';
    };

    const handleCropComplete = async (croppedFile: File) => {
        setIsCropModalOpen(false);
        setPendingCropFile(null);
        await handleAvatarUpload(croppedFile);
    };

    const validateForm = (values: ProfileFormValues): FieldErrors => {
        const nextErrors: FieldErrors = {};
        if (!values.full_name?.trim()) nextErrors.full_name = t('admin.profile.full_name_required');
        if (values.old_password && values.old_password.length < 6) nextErrors.old_password = t('admin.profile.password_min_length');
        if (values.password && values.password.length < 6) nextErrors.password = t('admin.profile.password_min_length');
        if (values.password && !values.old_password) nextErrors.old_password = t('admin.profile.current_password_required');
        if (values.old_password && !values.password) nextErrors.password = t('admin.profile.new_password_required');
        if (values.password && values.confirm_password !== values.password) nextErrors.confirm_password = t('admin.profile.confirm_password_mismatch');
        return nextErrors;
    };

    const handleInputChange = (field: keyof ProfileFormValues) => (event: React.ChangeEvent<HTMLInputElement>) => {
        const value = event.target.value;
        setFormValues((prev) => ({ ...prev, [field]: value }));
        if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
    };

    const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const validationErrors = validateForm(formValues);
        if (Object.keys(validationErrors).length > 0) { setErrors(validationErrors); return; }
        setSubmitting(true);
        try {
            const updateData: Partial<UserData> = {};
            if (formValues.full_name !== initialData?.full_name) updateData.full_name = formValues.full_name;
            if (formValues.avatar !== initialData?.avatar) updateData.avatar = formValues.avatar;
            if (formValues.phone !== initialData?.phone) updateData.phone = formValues.phone;

            const requestPayload: Partial<UserData & { password?: string; old_password?: string }> = { ...updateData };
            if (formValues.password) { requestPayload.password = formValues.password; requestPayload.old_password = formValues.old_password; }
            if (Object.keys(requestPayload).length === 0) { setSubmitting(false); return; }

            const response = await axiosClient.put<ApiResponse<UserData>, ApiResponse<UserData>>('/users/me', requestPayload);
            const updatedUser = response.data;

            if (user && updatedUser) {
                login({ ...user, full_name: updatedUser.full_name ?? user.full_name ?? '', avatar: updatedUser.avatar ?? formValues.avatar ?? user.avatar, role: updatedUser.role ?? user.role });
                setAvatarPreview(undefined);
            }
            setInitialData(updatedUser);
            notificationService.alert(t('common.success'), t('admin.profile.update_success'), 'success');
            setFormValues((prev) => ({ ...prev, password: '', confirm_password: '', old_password: '' }));
            setShowPasswordSection(false);
        } catch (err: unknown) {
            console.error('Update error:', err);
            let errorMessage = t('admin.profile.update_error');
            if (axios.isAxiosError(err)) {
                const axiosErr = err as AxiosError<{ detail?: string }>;
                const detail = axiosErr.response?.data?.detail;
                if (detail === 'Current password is required to change password') errorMessage = t('admin.profile.current_password_required');
                else if (detail === 'Current password is incorrect') errorMessage = t('admin.profile.current_password_incorrect');
                else errorMessage = detail ?? errorMessage;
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
                    {/* Avatar */}
                    <div className="admin-profile-field">
                        <label className="admin-profile-label">{t('admin.profile.avatar_label')}</label>
                        <div ref={avatarWrapRef} className="admin-profile-avatar-wrapper">
                            <div className="admin-profile-avatar-grid">
                                <div className="admin-profile-avatar-col">
                                    <div className="admin-profile-avatar" style={{ width: avatarSize, height: avatarSize }}>
                                        {avatarSrc ? (
                                            <img src={avatarSrc} alt={t('admin.profile.avatar_label')} className="admin-profile-avatar-image" />
                                        ) : (
                                            <User className="admin-profile-avatar-icon" />
                                        )}
                                    </div>
                                </div>
                                <div className="admin-profile-avatar-col">
                                    <div className="admin-profile-avatar-controls">
                                        <input type="file" ref={fileInputRef} accept="image/*" style={{ display: 'none' }} onChange={handleAvatarChange} />
                                        <Button type="button" variant="secondary" loading={uploadingAvatar} icon={<Upload size={16} />}
                                            onClick={() => fileInputRef.current?.click()} className="admin-profile-upload-btn"
                                            style={{ width: '100%', justifyContent: 'center' }}>
                                            {t('admin.profile.upload_avatar')}
                                        </Button>
                                        {(avatarPreview || user?.avatar) ? (
                                            <Button type="button" variant="ghost" onClick={handleRemoveAvatar} disabled={uploadingAvatar}
                                                icon={<Trash2 size={16} />}
                                                style={{ color: '#ef4444', width: '100%', justifyContent: 'center' }}>
                                                {t('admin.profile.remove_avatar')}
                                            </Button>
                                        ) : (
                                            <p className="admin-profile-hint">{t('admin.profile.avatar_hint')}</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Email (read-only) */}
                    <div className="admin-profile-field">
                        <label className="admin-profile-label" htmlFor="admin-email">{t('admin.profile.email_label')}</label>
                        <div className="admin-input">
                            <User className="admin-input-icon" />
                            <input id="admin-email" type="text" value={user?.email ?? formValues.email ?? ''} disabled className="admin-input-control" />
                        </div>
                    </div>

                    {/* Department (read-only) */}
                    <div className="admin-profile-field">
                        <label className="admin-profile-label">{t('hrm.department', 'Department')}</label>
                        <div className="admin-input">
                            <Layers className="admin-input-icon" />
                            <input type="text" value={departmentName} disabled className="admin-input-control" placeholder={t('hrm.departments.unassigned', 'Unassigned')} />
                        </div>
                    </div>

                    {/* Full name */}
                    <div className="admin-profile-field">
                        <label className="admin-profile-label" htmlFor="admin-fullname">{t('admin.profile.full_name_label')}</label>
                        <div className={`admin-input ${errors.full_name ? 'is-error' : ''}`}>
                            <User className="admin-input-icon" />
                            <input id="admin-fullname" type="text" value={formValues.full_name}
                                onChange={handleInputChange('full_name')}
                                placeholder={t('admin.profile.full_name_placeholder')}
                                className="admin-input-control" />
                        </div>
                        {errors.full_name && <span className="admin-profile-error">{errors.full_name}</span>}
                    </div>
                    
                    {/* Phone number */}
                    <div className="admin-profile-field">
                        <label className="admin-profile-label" htmlFor="admin-phone">{t('admin.profile.phone_label')}</label>
                        <div className={`admin-input ${errors.phone ? 'is-error' : ''}`}>
                            <Phone className="admin-input-icon" />
                            <input id="admin-phone" type="text" value={formValues.phone}
                                onChange={handleInputChange('phone')}
                                placeholder={t('admin.profile.phone_placeholder')}
                                className="admin-input-control" />
                        </div>
                        {errors.phone && <span className="admin-profile-error">{errors.phone}</span>}
                    </div>

                    {/* Password section toggle */}
                    <div className="admin-profile-password">
                        <div className="admin-profile-password-header">
                            <h3 className="admin-profile-section-title">{t('admin.profile.password_section_title')}</h3>
                            <Button type="button" variant="text" size="small"
                                onClick={() => {
                                    setShowPasswordSection(!showPasswordSection);
                                    if (showPasswordSection) {
                                        setFormValues(prev => ({ ...prev, password: '', old_password: '', confirm_password: '' }));
                                    }
                                }}>
                                {showPasswordSection ? t('common.cancel_chg_password', 'Cancel') : t('common.change_password', 'Change Password')}
                            </Button>
                        </div>
                        {showPasswordSection && <p className="admin-profile-hint">{t('admin.profile.password_section_hint')}</p>}
                    </div>

                    {/* Password fields — 3 reusable PasswordField components */}
                    {showPasswordSection && (
                        <>
                            <PasswordField
                                id="admin-old-password"
                                label={t('admin.profile.current_password_label')}
                                value={formValues.old_password}
                                placeholder={t('admin.profile.current_password_placeholder')}
                                autoComplete="current-password"
                                error={errors.old_password}
                                show={showOldPassword}
                                onToggle={() => setShowOldPassword(!showOldPassword)}
                                onChange={handleInputChange('old_password')}
                            />
                            <PasswordField
                                id="admin-password"
                                label={t('admin.profile.new_password_label')}
                                value={formValues.password}
                                placeholder={t('admin.profile.new_password_placeholder')}
                                autoComplete="new-password"
                                error={errors.password}
                                show={showNewPassword}
                                onToggle={() => setShowNewPassword(!showNewPassword)}
                                onChange={handleInputChange('password')}
                            />
                            <PasswordField
                                id="admin-confirm-password"
                                label={t('admin.profile.confirm_password_label')}
                                value={formValues.confirm_password}
                                placeholder={t('admin.profile.confirm_password_placeholder')}
                                autoComplete="new-password"
                                error={errors.confirm_password}
                                show={showConfirmPassword}
                                onToggle={() => setShowConfirmPassword(!showConfirmPassword)}
                                onChange={handleInputChange('confirm_password')}
                            />
                        </>
                    )}

                    {/* Submit */}
                    {isDirty && (
                        <div className="admin-profile-actions">
                            <div className="admin-profile-submit-wrapper">
                                <Button type="submit" variant="primary" loading={submitting} icon={<Save size={16} />}
                                    className="admin-profile-submit-btn" style={{ width: '100%', justifyContent: 'center' }}>
                                    {t('admin.profile.submit')}
                                </Button>
                                <span className="admin-profile-unsaved">{t('common.unsaved_changes')}</span>
                            </div>
                        </div>
                    )}
                </form>
                {pendingCropFile && isCropModalOpen && (
                    <ImageCropModal
                        isOpen={isCropModalOpen}
                        onClose={() => {
                            setIsCropModalOpen(false);
                            setPendingCropFile(null);
                        }}
                        imageSrc={pendingCropFile}
                        onCropCompleteAction={handleCropComplete}
                        aspectRatio={1}
                        fileName="admin_avatar_cropped.jpg"
                    />
                )}
            </div>
        </div>
    );
};

export default AdminProfile;
