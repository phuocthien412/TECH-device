import React, { useEffect, useMemo, useRef, useState } from 'react';
import { UploadCloud, Mail, User, Lock, ShieldCheck, Key, Layers, Eye, EyeOff, Phone } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import type { ApiResponse, ClientUserProfile } from '../../types/client';
import { useAppStore } from '../../store/useAppStore';
import Card from '../../components/ui/Card';
import Tag from '../../components/ui/Tag';
import Avatar from '../../components/ui/Avatar';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import Spinner from '../../components/ui/Spinner';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { useNotify } from '../../hooks/useNotify';
import ImageCropModal from '../../components/common/ImageCropModal';
import '../../styles/client/profile/client-profile.css';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

type FormState = {
    full_name: string;
    email: string;
    avatar: string;
    old_password: string;
    password: string;
    confirm_password: string;
    phone: string;
};

type FormErrors = Partial<Record<keyof FormState, string>>;

const ClientProfile: React.FC = () => {
    const { user, login } = useAppStore();
    const [profile, setProfile] = useState<ClientUserProfile | null>(null);
    const [roleNames, setRoleNames] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [errors, setErrors] = useState<FormErrors>({});
    const { t } = useTranslation();
    const { confirm } = useConfirmPopup();
    const { notify, contextHolder } = useNotify();
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const [pendingCropFile, setPendingCropFile] = useState<string | null>(null);
    const [isCropModalOpen, setIsCropModalOpen] = useState(false);

    const [form, setForm] = useState<FormState>({
        full_name: '',
        email: '',
        avatar: '',
        old_password: '',
        password: '',
        confirm_password: '',
        phone: '',
    });

    const fetchProfile = async () => {
        setLoading(true);
        try {
            const res = await axiosClient.get<ApiResponse<ClientUserProfile>>('/users/me');
            const data = (res as unknown as ApiResponse<ClientUserProfile>).data;
            setProfile(data);
            setForm({
                full_name: data.full_name || '',
                email: data.email || '',
                avatar: data.avatar || '',
                old_password: '',
                password: '',
                confirm_password: '',
                phone: data.phone || '',
            });
        } catch (error) {
            console.error('Fetch profile failed', error);
            notify('error', t('common.error'), t('client.profile.error_update'));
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
            console.error('Fetch roles failed', error);
        }
    };

    useEffect(() => {
        fetchProfile();
        fetchRoles();
    }, []);

    const roleTone = (role?: string): React.ComponentProps<typeof Tag>['tone'] => {
        if (!role) return 'neutral';
        const key = role.toLowerCase();
        if (key === 'admin') return 'red';
        if (key === 'manager') return 'blue';
        if (key === 'staff') return 'purple';
        return 'green';
    };

    const roleLabel = (role?: string) => {
        if (!role) return t('common.na');
        const humanName = roleNames[role];
        if (humanName) return humanName;
        const key = role.toLowerCase();
        if (key === 'admin') return t('hrm.role_admin');
        if (key === 'manager') return t('hrm.role_manager');
        if (key === 'staff') return t('hrm.role_staff');
        return role;
    };

    const initials = useMemo(() => {
        const source = (form.full_name || form.email || '').trim();
        if (!source) return '?';
        const parts = source.split(' ').filter(Boolean);
        if (parts.length >= 2) {
            return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
        }
        return source.slice(0, 2).toUpperCase();
    }, [form.email, form.full_name]);

    const validate = (): FormErrors => {
        const nextErrors: FormErrors = {};
        if (!form.full_name.trim()) {
            nextErrors.full_name = t('client.profile.full_name_required');
        }
        if (form.password || form.confirm_password || form.old_password) {
            if (!form.old_password.trim()) {
                nextErrors.old_password = t('client.profile.current_password');
            }
            if (!form.password.trim()) {
                nextErrors.password = t('client.profile.new_password');
            }
            if (form.password !== form.confirm_password) {
                nextErrors.confirm_password = t('client.profile.password_mismatch');
            }
        }
        return nextErrors;
    };

    const [isDirty, setIsDirty] = useState(false);
    const [showPasswordSection, setShowPasswordSection] = useState(false);
    const [showOldPassword, setShowOldPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    // Check if form is dirty whenever form changes or profile loads
    useEffect(() => {
        if (!profile) {
            setIsDirty(false);
            return;
        }
        const isChanged =
            form.full_name !== (profile.full_name || '') ||
            form.avatar !== (profile.avatar || '') ||
            form.phone !== (profile.phone || '') ||
            (showPasswordSection && (form.password !== '' || form.old_password !== ''));

        setIsDirty(isChanged);
    }, [form, profile, showPasswordSection]);

    const handleFieldChange = <K extends keyof FormState>(key: K, value: FormState[K]) => {
        setForm((prev) => ({ ...prev, [key]: value }));
        setErrors((prev) => ({ ...prev, [key]: undefined }));
    };

    const handleAvatarUpload = async (file: File) => {
        setUploading(true);
        try {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('folder', 'client/profile');
            const uploadRes = await axiosClient.post('/uploads/images', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            const uploadedPath = (uploadRes as any)?.data?.url;
            if (!uploadedPath) throw new Error('No upload url returned');

            // Just update form state, don't save to DB or Store yet
            setForm((prev) => ({ ...prev, avatar: uploadedPath }));
            notify('success', t('common.success'), t('client.profile.upload_avatar_success'));
        } catch (err) {
            console.error('Avatar upload failed:', err);
            notify('error', t('common.error'), t('client.profile.upload_avatar_error'));
        } finally {
            setUploading(false);
        }
    };

    const handleCropComplete = async (croppedFile: File) => {
        setIsCropModalOpen(false);
        setPendingCropFile(null);
        await handleAvatarUpload(croppedFile);
    };

    const handleSave = async () => {
        const validationErrors = validate();
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            notify('warning', t('common.warning', 'Warning'), t('client.profile.full_name_required'));
            return;
        }

        confirm({
            title: t('common.confirm', 'Confirm'),
            content: t('client.profile.confirm_update', 'Save profile changes?'),
            onConfirm: async () => {
                setSaving(true);
                try {
                    const payload: any = {};
                    // Always send full_name and avatar if dirty, or check specifically
                    if (form.full_name !== profile?.full_name) payload.full_name = form.full_name;
                    if (form.avatar !== profile?.avatar) payload.avatar = form.avatar;
                    if (form.phone !== profile?.phone) payload.phone = form.phone;

                    if (form.password) {
                        payload.password = form.password;
                        payload.old_password = form.old_password;
                    }

                    if (Object.keys(payload).length === 0) {
                        setSaving(false);
                        return;
                    }

                    const res = await axiosClient.put<ApiResponse<ClientUserProfile>>('/users/me', payload);
                    const updatedUser = (res as any).data || res;

                    notify('success', t('common.success'), t('client.profile.success_update'));

                    // Sync with global store AFTER successful save
                    if (user && updatedUser) {
                        login({
                            ...user,
                            full_name: updatedUser.full_name ?? user.full_name,
                            avatar: updatedUser.avatar ?? user.avatar
                        });
                    }

                    await fetchProfile();
                    // Reset sensitive fields
                    setForm((prev) => ({
                        ...prev,
                        old_password: '',
                        password: '',
                        confirm_password: '',
                    }));
                    setShowPasswordSection(false);
                    // isDirty will auto-update via useEffect since profile changed
                } catch (error: any) {
                    console.error('Update profile failed', error);
                    notify('error', t('common.error'), error?.response?.data?.detail || t('client.profile.error_update'));
                } finally {
                    setSaving(false);
                }
            },
        });
    };

    if (loading && !profile) {
        return (
            <div className="client-profile-page">
                {contextHolder}
                <Spinner size={36} label={t('common.loading', 'Loading')} />
            </div>
        );
    }

    return (
        <div className="client-profile-page">
            {contextHolder}
            <div className="client-profile-header">
                <div>
                    <div className="client-profile-title-row">
                        <h2>{t('client.profile.title')}</h2>
                        {profile?.role && (
                            <Tag tone={roleTone(profile.role)}>{roleLabel(profile.role)}</Tag>
                        )}
                    </div>
                    <p>{t('client.profile.subtitle')}</p>
                </div>
            </div>

            <div className="client-profile-grid">
                <Card className="client-profile-card avatar-section">
                    <div className="client-profile-avatar-wrapper">
                        <div className="avatar-ring">
                            <Avatar
                                size={120}
                                src={form.avatar ? getImageUrl(form.avatar) : undefined}
                                fallback={initials}
                            />
                        </div>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            className="client-profile-file"
                            onChange={(event) => {
                                const file = event.target.files?.[0];
                                if (!file) return;

                                const reader = new FileReader();
                                reader.addEventListener('load', () => {
                                    setPendingCropFile(reader.result?.toString() || null);
                                    setIsCropModalOpen(true);
                                });
                                reader.readAsDataURL(file);

                                event.currentTarget.value = '';
                            }}
                            disabled={uploading}
                        />
                        <div className="avatar-actions">
                            <Button
                                variant="secondary"
                                icon={<UploadCloud size={16} />}
                                onClick={() => fileInputRef.current?.click()}
                                loading={uploading}
                                className="change-avatar-btn"
                            >
                                {t('client.profile.change_avatar')}
                            </Button>
                        </div>
                    </div>
                </Card>

                <Card className="client-profile-card form-section">
                    <div className="client-profile-form">
                        <div className="form-group-title">{t('client.profile.personal_info', 'Personal Information')}</div>
                        <div className="form-row">
                            <div className="client-profile-field">
                                <label>{t('client.profile.email')}</label>
                                <Input
                                    value={form.email}
                                    disabled
                                    prefix={<Mail size={18} className="text-gray-400" />}
                                    className="profile-input"
                                />
                            </div>
                            <div className="client-profile-field">
                                <label>{t('client.profile.full_name')}</label>
                                <Input
                                    value={form.full_name}
                                    onChange={(event) => handleFieldChange('full_name', event.target.value)}
                                    placeholder={t('client.profile.full_name')}
                                    prefix={<User size={18} className="text-gray-400" />}
                                    className="profile-input"
                                />
                                {errors.full_name && <span className="client-profile-error">{errors.full_name}</span>}
                            </div>
                        </div>

                        <div className="form-row">
                            <div className="client-profile-field">
                                <label>{t('client.profile.phone')}</label>
                                <Input
                                    value={form.phone}
                                    onChange={(event) => handleFieldChange('phone', event.target.value)}
                                    placeholder={t('client.profile.phone_placeholder')}
                                    prefix={<Phone size={18} className="text-gray-400" />}
                                    className="profile-input"
                                />
                            </div>
                            <div className="client-profile-field">
                                <label>{t('hrm.department', 'Department')}</label>
                                <Input
                                    value={profile?.department || ''}
                                    disabled
                                    prefix={<Layers size={18} className="text-gray-400" />}
                                    className="profile-input"
                                    placeholder={t('hrm.departments.unassigned', 'Unassigned')}
                                />
                            </div>
                        </div>

                        <div className="form-divider" />

                        <div className="form-group-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            {t('client.profile.security', 'Security')}
                            <Button
                                variant="text"
                                size="small"
                                onClick={() => {
                                    setShowPasswordSection(!showPasswordSection);
                                    if (showPasswordSection) {
                                        // Reset password fields when hiding
                                        setForm(prev => ({ ...prev, password: '', old_password: '', confirm_password: '' }));
                                    }
                                }}
                            >
                                {showPasswordSection ? t('common.cancel_chg_password', 'Cancel') : t('common.change_password', 'Change Password')}
                            </Button>
                        </div>

                        {showPasswordSection && (
                            <>
                                <div className="form-row">
                                    <div className="client-profile-field">
                                        <label>{t('client.profile.current_password')}</label>
                                        <div style={{ position: 'relative' }}>
                                            <Input
                                                type={showOldPassword ? 'text' : 'password'}
                                                value={form.old_password}
                                                onChange={(event) => handleFieldChange('old_password', event.target.value)}
                                                placeholder={t('client.profile.password_placeholder')}
                                                prefix={<Key size={18} className="text-gray-400" />}
                                                className="profile-input"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowOldPassword(!showOldPassword)}
                                                style={{
                                                    position: 'absolute',
                                                    right: '12px',
                                                    top: '50%',
                                                    transform: 'translateY(-50%)',
                                                    background: 'none',
                                                    border: 'none',
                                                    cursor: 'pointer',
                                                    color: '#9ca3af',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    zIndex: 10
                                                }}
                                            >
                                                {showOldPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                            </button>
                                        </div>
                                        {errors.old_password && <span className="client-profile-error">{errors.old_password}</span>}
                                    </div>
                                    <div className="client-profile-field empty-spacer"></div>
                                </div>

                                <div className="form-row">
                                    <div className="client-profile-field">
                                        <label>{t('client.profile.new_password')}</label>
                                        <div style={{ position: 'relative' }}>
                                            <Input
                                                type={showNewPassword ? 'text' : 'password'}
                                                value={form.password}
                                                onChange={(event) => handleFieldChange('password', event.target.value)}
                                                placeholder={t('client.profile.password_placeholder')}
                                                prefix={<Lock size={18} className="text-gray-400" />}
                                                className="profile-input"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowNewPassword(!showNewPassword)}
                                                style={{
                                                    position: 'absolute',
                                                    right: '12px',
                                                    top: '50%',
                                                    transform: 'translateY(-50%)',
                                                    background: 'none',
                                                    border: 'none',
                                                    cursor: 'pointer',
                                                    color: '#9ca3af',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    zIndex: 10
                                                }}
                                            >
                                                {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                            </button>
                                        </div>
                                        {errors.password && <span className="client-profile-error">{errors.password}</span>}
                                    </div>

                                    <div className="client-profile-field">
                                        <label>{t('client.profile.confirm_password')}</label>
                                        <div style={{ position: 'relative' }}>
                                            <Input
                                                type={showConfirmPassword ? 'text' : 'password'}
                                                value={form.confirm_password}
                                                onChange={(event) => handleFieldChange('confirm_password', event.target.value)}
                                                placeholder={t('client.profile.password_placeholder')}
                                                prefix={<ShieldCheck size={18} className="text-gray-400" />}
                                                className="profile-input"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                                style={{
                                                    position: 'absolute',
                                                    right: '12px',
                                                    top: '50%',
                                                    transform: 'translateY(-50%)',
                                                    background: 'none',
                                                    border: 'none',
                                                    cursor: 'pointer',
                                                    color: '#9ca3af',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    zIndex: 10
                                                }}
                                            >
                                                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                            </button>
                                        </div>
                                        {errors.confirm_password && <span className="client-profile-error">{errors.confirm_password}</span>}
                                    </div>
                                </div>
                            </>
                        )}

                        <div className="client-profile-actions">
                            {isDirty && (
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }}>
                                    <Button
                                        variant="primary"
                                        loading={saving}
                                        onClick={handleSave}
                                        size="large"
                                        className="save-btn"
                                    >
                                        {t('client.profile.save_changes')}
                                    </Button>
                                    <span style={{ color: '#eab308', fontSize: '0.875rem' }}>
                                        {t('common.unsaved_changes')}
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>
                </Card>
            </div>
            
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
                    fileName="client_avatar_cropped.jpg"
                />
            )}
        </div>
    );
};

export default ClientProfile;
