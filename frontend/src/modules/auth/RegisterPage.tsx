import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Lock, Mail, RefreshCw, User } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { loadCaptchaEnginge, LoadCanvasTemplate, validateCaptcha } from 'react-simple-captcha';
import axiosClient from '../../api/axiosClient';
import { notificationService } from '../../services/notificationService';
import '../../styles/auth.css';

interface RegisterFormData {
    full_name: string;
    email: string;
    password: string;
    confirm_password: string;
    captcha: string;
}

type FormErrors = Partial<Record<keyof RegisterFormData, string>>;

const RegisterPage: React.FC = () => {
    const [loading, setLoading] = useState(false);
    const [formValues, setFormValues] = useState<RegisterFormData>({
        full_name: '',
        email: '',
        password: '',
        confirm_password: '',
        captcha: ''
    });
    const [errors, setErrors] = useState<FormErrors>({});
    const navigate = useNavigate();
    const { t } = useTranslation();

    useEffect(() => {
        loadCaptchaEnginge(6);
    }, []);

    const handleFieldChange =
        (field: keyof RegisterFormData) => (event: React.ChangeEvent<HTMLInputElement>) => {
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

    const validateForm = (values: RegisterFormData): FormErrors => {
        const nextErrors: FormErrors = {};
        if (!values.full_name.trim()) {
            nextErrors.full_name = t('register.full_name_required');
        }
        if (!values.email.trim()) {
            nextErrors.email = t('register.email_required');
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
            nextErrors.email = t('register.email_invalid');
        }
        if (!values.password.trim()) {
            nextErrors.password = t('register.password_required');
        }
        if (!values.confirm_password.trim()) {
            nextErrors.confirm_password = t('register.confirm_password_required');
        }
        if (!values.captcha.trim()) {
            nextErrors.captcha = t('register.captcha_required');
        }
        if (values.password && values.confirm_password && values.password !== values.confirm_password) {
            nextErrors.confirm_password = t('register.passwords_not_match');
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

        const nextErrors = validateForm(formValues);
        if (Object.keys(nextErrors).length > 0) {
            setErrors(nextErrors);
            return;
        }

        // Validate CAPTCHA
        if (!validateCaptcha(formValues.captcha)) {
            notificationService.alert('Error', t('register.captcha_invalid'), 'error');
            handleCaptchaReload();
            return;
        }

        setLoading(true);
        try {
            const registerData = {
                email: formValues.email,
                password: formValues.password,
                full_name: formValues.full_name,
                role: 'client'
            };

            await axiosClient.post('/auth/register', registerData);
            notificationService.alert('Success', 'Registration Successful. Please login.', 'success');

            setTimeout(() => {
                navigate('/login');
            }, 2000);
        } catch (error: unknown) {
            console.error('Register error:', error);
            let errorMessage = 'Something went wrong';

            if (error && typeof error === 'object' && 'response' in error) {
                const axiosError = error as { response?: { data?: { detail?: string }; }; };
                errorMessage = axiosError.response?.data?.detail || errorMessage;
            } else if (error instanceof Error) {
                errorMessage = error.message;
            }

            notificationService.alert('Error', errorMessage, 'error');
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
                        Create Account
                    </h2>
                </div>

                <div className="animate-fade-in-up glass-card auth-card">
                    <h3 className="auth-title">
                        Register
                    </h3>
                    <form className="auth-form" onSubmit={onSubmit}>
                        <div className="auth-field">
                            <label className="auth-label" htmlFor="auth-fullname">
                                Full Name
                            </label>
                            <div className={`auth-input ${errors.full_name ? 'is-error' : ''}`}>
                                <User className="auth-input-icon" />
                                <input
                                    id="auth-fullname"
                                    type="text"
                                    placeholder="Full Name"
                                    value={formValues.full_name}
                                    onChange={handleFieldChange('full_name')}
                                    className="auth-input-control"
                                />
                            </div>
                            {errors.full_name && <span className="auth-error">{errors.full_name}</span>}
                        </div>

                        <div className="auth-field">
                            <label className="auth-label" htmlFor="auth-email">
                                Email
                            </label>
                            <div className={`auth-input ${errors.email ? 'is-error' : ''}`}>
                                <Mail className="auth-input-icon" />
                                <input
                                    id="auth-email"
                                    type="email"
                                    placeholder="Email"
                                    value={formValues.email}
                                    onChange={handleFieldChange('email')}
                                    className="auth-input-control"
                                />
                            </div>
                            {errors.email && <span className="auth-error">{errors.email}</span>}
                        </div>

                        <div className="auth-field">
                            <label className="auth-label" htmlFor="auth-password">
                                Password
                            </label>
                            <div className={`auth-input ${errors.password ? 'is-error' : ''}`}>
                                <Lock className="auth-input-icon" />
                                <input
                                    id="auth-password"
                                    type="password"
                                    placeholder="Password"
                                    value={formValues.password}
                                    onChange={handleFieldChange('password')}
                                    className="auth-input-control"
                                />
                            </div>
                            {errors.password && <span className="auth-error">{errors.password}</span>}
                        </div>

                        <div className="auth-field">
                            <label className="auth-label" htmlFor="auth-confirm-password">
                                Confirm Password
                            </label>
                            <div className={`auth-input ${errors.confirm_password ? 'is-error' : ''}`}>
                                <Lock className="auth-input-icon" />
                                <input
                                    id="auth-confirm-password"
                                    type="password"
                                    placeholder="Confirm Password"
                                    value={formValues.confirm_password}
                                    onChange={handleFieldChange('confirm_password')}
                                    className="auth-input-control"
                                />
                            </div>
                            {errors.confirm_password && <span className="auth-error">{errors.confirm_password}</span>}
                        </div>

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
                                    placeholder={t('register.captcha_placeholder')}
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
                            {t('register.submit')}
                        </button>

                        <div className="auth-footer-text">
                            <span>Already have an account? </span>
                            <Link to="/login" className="auth-link">Login now</Link>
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

export default RegisterPage;
