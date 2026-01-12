// src/modules/auth/LoginPage.tsx
// Version: 1.5 - Custom UI (no antd)
import React, { useState, useEffect } from 'react';
import { Lock, RefreshCw, User } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { loadCaptchaEnginge, LoadCanvasTemplate, validateCaptcha } from 'react-simple-captcha';
import axiosClient from '../../api/axiosClient';
import { notificationService } from '../../services/notificationService';
import { useAppStore } from '../../store/useAppStore';
import { setUserRole, hasAdminAccess, type UserRole } from '../../utils/auth';
import type { AuthResponse } from '../../types/auth';
import '../../styles/auth.css';

interface LoginFormData {
    email: string;
    password: string;
    remember_me?: boolean;
    captcha: string;
}

interface LoginApiResponse {
    success: boolean;
    message?: string;
    data: AuthResponse;
}

type FormErrors = Partial<Record<keyof LoginFormData, string>>;

const LoginPage: React.FC = () => {
    const [loading, setLoading] = useState(false);
    const [formValues, setFormValues] = useState<LoginFormData>({
        email: '',
        password: '',
        remember_me: true,
        captcha: ''
    });
    const [errors, setErrors] = useState<FormErrors>({});
    const navigate = useNavigate();
    const { t } = useTranslation();
    const { login } = useAppStore();

    useEffect(() => {
        loadCaptchaEnginge(6);
    }, []);

    const handleFieldChange =
        (field: keyof LoginFormData) => (event: React.ChangeEvent<HTMLInputElement>) => {
            const value =
                field === 'remember_me' ? event.target.checked : event.target.value;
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

    const validateForm = (values: LoginFormData): FormErrors => {
        const nextErrors: FormErrors = {};
        if (!values.email.trim()) {
            nextErrors.email = 'Vui lAýng nh §-p Email!';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
            nextErrors.email = 'Email khA\'ng h ¯œp l ¯Ø!';
        }
        if (!values.password.trim()) {
            nextErrors.password = 'Vui lAýng nh §-p m §-t kh §cu!';
        }
        if (!values.captcha.trim()) {
            nextErrors.captcha = 'Vui lAýng nh §-p mAœ CAPTCHA!';
        }
        return nextErrors;
    };

    const handleCaptchaReload = () => {
        loadCaptchaEnginge(6);
        setFormValues((prev) => ({
            ...prev,
            captcha: ''
        }));
    };

    const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (loading) return;

        const nextErrors = validateForm(formValues);
        if (Object.keys(nextErrors).length > 0) {
            setErrors(nextErrors);
            return;
        }

        // Validate CAPTCHA
        if (!validateCaptcha(formValues.captcha)) {
            notificationService.alert('Error', 'CAPTCHA khA\'ng Ž`A§ng!', 'error');
            handleCaptchaReload();
            return;
        }

        setLoading(true);

        try {
            const loginData = {
                email: formValues.email,
                password: formValues.password,
                remember_me: formValues.remember_me || false
            };

            const response: LoginApiResponse = await axiosClient.post('/auth/login', loginData);

            if (!response) {
                throw new Error('No response received from server');
            }

            if (response.success && response.data) {
                localStorage.setItem('isLoggedIn', 'true');

                const authData = response.data;
                const role = authData?.role;

                if (!role) {
                    throw new Error('Invalid response: missing role information');
                }

                // Store user role in localStorage for role-based access control
                setUserRole(role as UserRole);

                // Fetch full user profile including avatar
                try {
                    const profileResponse = await axiosClient.get('/users/me');
                    const userData = profileResponse.data;

                    login({
                        _id: userData._id || 'temp-id',
                        email: userData.email || formValues.email,
                        full_name: userData.full_name || 'User',
                        role: role,
                        is_active: userData.is_active ?? true,
                        avatar: userData.avatar
                    });
                } catch (profileError) {
                    console.error('Failed to fetch profile:', profileError);
                    // Fallback to basic info if profile fetch fails
                    login({
                        _id: 'temp-id',
                        email: formValues.email,
                        full_name: 'User',
                        role: role,
                        is_active: true
                    });
                }

                await notificationService.alert('Success', t('login.success_msg'), 'success');

                // Navigate based on role - clients go to client dashboard, others to admin
                const target = hasAdminAccess(role as UserRole) ? '/admin/dashboard' : '/client/dashboard';

                setTimeout(() => {
                    navigate(target);
                }, 1500);
            } else {
                const errorMsg = response?.message || t('common.error') || 'Login failed';
                await notificationService.alert('Error', errorMsg, 'error');
            }
        } catch (error: unknown) {
            console.error('Login error:', error);
            let errorMessage = t('common.error') || 'An unexpected error occurred';
            let isLocked = false;

            if (error && typeof error === 'object' && 'response' in error) {
                const axiosError = error as { response?: { data?: { detail?: string; message?: string }; }; message?: string; };
                errorMessage = axiosError.response?.data?.detail ||
                    axiosError.response?.data?.message ||
                    axiosError.message ||
                    errorMessage;
                const detailText = axiosError.response?.data?.detail || '';
                isLocked = /khA3a/i.test(detailText) || /locked/i.test(detailText);
            } else if (error instanceof Error) {
                errorMessage = error.message;
            } else if (typeof error === 'string') {
                errorMessage = error;
            }

            try {
                if (isLocked) {
                    await notificationService.accountLocked(formValues.email);
                } else {
                    await notificationService.alert('Error', errorMessage, 'error');
                }
            } catch (notificationError) {
                console.error('Failed to show notification:', notificationError);
                alert(`Login Error: ${errorMessage}`);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-layout">
            <div className="auth-background" />
            <div className="auth-decorative-circle-1" />
            <div className="auth-decorative-circle-2" />

            <div className="auth-content">
                <div className="animate-fade-in-up auth-header">
                    <div className="auth-logo-container">
                        <img src="/images/aitc.png" alt="AITC Logo" className="auth-logo-img" />
                    </div>
                    <h2 className="auth-subtitle">
                        {t('login.subtitle')}
                    </h2>
                </div>

                <div className="animate-fade-in-up glass-card auth-card">
                    <h3 className="auth-title">
                        {t('login.title')}
                    </h3>
                    <form className="auth-form" onSubmit={onSubmit}>
                        <div className="auth-field">
                            <label className="auth-label" htmlFor="auth-email">
                                {t('login.email_placeholder')}
                            </label>
                            <div className={`auth-input ${errors.email ? 'is-error' : ''}`}>
                                <User className="auth-input-icon" />
                                <input
                                    id="auth-email"
                                    type="email"
                                    placeholder={t('login.email_placeholder')}
                                    autoComplete="email"
                                    value={formValues.email}
                                    onChange={handleFieldChange('email')}
                                    className="auth-input-control"
                                />
                            </div>
                            {errors.email && <span className="auth-error">{errors.email}</span>}
                        </div>

                        <div className="auth-field">
                            <label className="auth-label" htmlFor="auth-password">
                                {t('login.password_placeholder')}
                            </label>
                            <div className={`auth-input ${errors.password ? 'is-error' : ''}`}>
                                <Lock className="auth-input-icon" />
                                <input
                                    id="auth-password"
                                    type="password"
                                    placeholder={t('login.password_placeholder')}
                                    autoComplete="current-password"
                                    value={formValues.password}
                                    onChange={handleFieldChange('password')}
                                    className="auth-input-control"
                                />
                            </div>
                            {errors.password && <span className="auth-error">{errors.password}</span>}
                        </div>

                        <label className="auth-checkbox">
                            <input
                                type="checkbox"
                                checked={Boolean(formValues.remember_me)}
                                onChange={handleFieldChange('remember_me')}
                            />
                            <span>Remember me</span>
                        </label>

                        <div className="auth-field">
                            <label className="auth-label" htmlFor="auth-captcha">
                                CAPTCHA
                            </label>
                            <div className="auth-captcha-container">
                                <LoadCanvasTemplate />
                                <button
                                    type="button"
                                    className="auth-captcha-refresh"
                                    onClick={handleCaptchaReload}
                                    title="Reload CAPTCHA"
                                >
                                    <RefreshCw size={16} />
                                </button>
                            </div>
                            <div className={`auth-input ${errors.captcha ? 'is-error' : ''}`}>
                                <input
                                    id="auth-captcha"
                                    type="text"
                                    placeholder="Nh §-p mAœ CAPTCHA"
                                    value={formValues.captcha}
                                    onChange={handleFieldChange('captcha')}
                                    className="auth-input-control"
                                />
                            </div>
                            {errors.captcha && <span className="auth-error">{errors.captcha}</span>}
                        </div>

                        <button
                            type="submit"
                            className="auth-submit-button"
                            disabled={loading}
                        >
                            {loading && <span className="auth-loading-spinner" />}
                            {t('login.submit')}
                        </button>

                        <div className="auth-footer-text">
                            <span className="auth-footer-credential">
                                {t('login.default_credential')}
                            </span>
                            <div>
                                <span>Don't have an account? </span>
                                <Link to="/register" className="auth-link">Register now</Link>
                            </div>
                        </div>
                    </form>
                </div>
            </div>
            <footer className="auth-footer">
                AITC Ac2025
            </footer>
        </div>
    );
};

export default LoginPage;
