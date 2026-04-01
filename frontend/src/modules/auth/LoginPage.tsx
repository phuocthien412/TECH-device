
import React, { useState, useEffect, useCallback } from 'react';
import { Lock, User, Check, Eye, EyeOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axiosClient from '../../api/axiosClient';
import { notificationService } from '../../services/notificationService';
import { useAppStore } from '../../store/useAppStore';
import { setUserRole, type UserRole } from '../../utils/auth';
import type { AuthResponse } from '../../types/auth';
import { validateLogin } from '../../utils/validators/auth';
import '../../styles/auth.css';

interface LoginFormData {
    email: string;
    password: string;
    remember_me?: boolean;
}

interface LoginApiResponse {
    success: boolean;
    message?: string;
    data: AuthResponse;
}

type FormErrors = Partial<Record<keyof LoginFormData, string>>;

const CAPTCHA_THRESHOLD = 3;

const LoginPage: React.FC = () => {
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [formValues, setFormValues] = useState<LoginFormData>({
        email: '',
        password: '',
        remember_me: false,
    });
    const [showSuccess, setShowSuccess] = useState(false);
    const [successName, setSuccessName] = useState('');
    const [errors, setErrors] = useState<FormErrors>({});
    const [touched, setTouched] = useState<Partial<Record<keyof LoginFormData, boolean>>>({});

    // CAPTCHA state
    const [failedAttempts, setFailedAttempts] = useState(0);
    const [captchaRequired, setCaptchaRequired] = useState(false);
    const [captchaId, setCaptchaId] = useState<string | null>(null);
    const [captchaImageUrl, setCaptchaImageUrl] = useState<string | null>(null);
    const [captchaLoading, setCaptchaLoading] = useState(false);
    const [captchaInput, setCaptchaInput] = useState('');
    const [captchaError, setCaptchaError] = useState('');
    const [throttleSeconds, setThrottleSeconds] = useState(0);

    // Hiển thị khi server báo cần (IP hoặc email vượt ngưỡng)
    const showCaptcha = captchaRequired || failedAttempts >= CAPTCHA_THRESHOLD;

    const navigate = useNavigate();
    const { t } = useTranslation();
    const { login, user } = useAppStore();

    const fetchCaptcha = useCallback(async () => {
        setCaptchaLoading(true);
        try {
            const res = await axiosClient.get('/auth/captcha');
            setCaptchaId(res.data.captcha_id);
            setCaptchaImageUrl(res.data.image);
            setCaptchaInput('');
            setCaptchaError('');
        } catch {
            // silent — user can click refresh manually
        } finally {
            setCaptchaLoading(false);
        }
    }, []);

    // Auto-fetch captcha when threshold is reached for the first time
    useEffect(() => {
        if (failedAttempts >= CAPTCHA_THRESHOLD && !captchaId) {
            fetchCaptcha();
        }
    }, [failedAttempts, captchaId, fetchCaptcha]);

    // Redirect if already logged in
    useEffect(() => {
        const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
        if (isLoggedIn && user && !showSuccess) {
            navigate('/client/dashboard', { replace: true });
        }
    }, [navigate, user, showSuccess]);

    // Throttle countdown
    useEffect(() => {
        if (throttleSeconds > 0) {
            const timer = setTimeout(() => setThrottleSeconds(prev => prev - 1), 1000);
            return () => clearTimeout(timer);
        }
    }, [throttleSeconds]);

    // Compute errors in real-time
    const getFormErrors = useCallback((values: LoginFormData): FormErrors => {
        const validationRes = validateLogin(values.email, values.password);
        const translatedErrors: FormErrors = {};
        Object.entries(validationRes).forEach(([key, value]) => {
            translatedErrors[key as keyof LoginFormData] = t(value);
        });
        return translatedErrors;
    }, [t]);

    const handleFieldChange =
        (field: keyof LoginFormData) => (event: React.ChangeEvent<HTMLInputElement>) => {
            const value =
                field === 'remember_me' ? event.target.checked : event.target.value;
            
            const nextValues = { ...formValues, [field]: value };
            setFormValues(nextValues);
            
            // Real-time validation update
            if (touched[field]) {
                setErrors(getFormErrors(nextValues));
            }
        };

    const handleBlur = (field: keyof LoginFormData) => {
        setTouched(prev => ({ ...prev, [field]: true }));
        setErrors(getFormErrors(formValues));
    };

    const validateForm = (): boolean => {
        const nextErrors = getFormErrors(formValues);
        setErrors(nextErrors);
        setTouched({ email: true, password: true });
        return Object.keys(nextErrors).length === 0;
    };

    const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (loading) return;

        const isValid = validateForm();
        if (!isValid) return;

        if (showCaptcha && !captchaInput.trim()) {
            setCaptchaError('Vui lòng nhập mã xác minh trong hình');
            return;
        }

        setLoading(true);

        try {
            const loginData: Record<string, unknown> = {
                email: formValues.email,
                password: formValues.password,
                remember_me: formValues.remember_me || false,
            };
            if (showCaptcha && captchaId) {
                loginData.captcha_id = captchaId;
                loginData.captcha_code = captchaInput;
            }

            const response: LoginApiResponse = await axiosClient.post('/auth/login', loginData);

            if (!response) throw new Error('No response received from server');

            if (response.success && response.data) {
                setFailedAttempts(0);
                setCaptchaRequired(false);
                setCaptchaId(null);
                setCaptchaImageUrl(null);
                setCaptchaInput('');
                localStorage.setItem('isLoggedIn', 'true');

                const authData = response.data;
                const role = authData?.role;
                if (!role) throw new Error('Invalid response: missing role information');

                setUserRole(role as UserRole);

                let fetchedName = 'User';
                try {
                    const profileResponse = await axiosClient.get('/users/me');
                    const userData = profileResponse.data;
                    fetchedName = userData.full_name || 'User';
                    login({
                        _id: userData._id || 'temp-id',
                        email: userData.email || formValues.email,
                        full_name: fetchedName,
                        role: role,
                        is_active: userData.is_active ?? true,
                        avatar: userData.avatar
                    });
                } catch (profileError) {
                    console.error('Failed to fetch profile:', profileError);
                    login({
                        _id: 'temp-id',
                        email: formValues.email,
                        full_name: 'User',
                        role: role,
                        is_active: true
                    });
                }

                setSuccessName(fetchedName);
                setShowSuccess(true);
                setTimeout(() => navigate('/client/dashboard'), 2000);
            } else {
                const errorMsg = response?.message || t('common.error') || 'Login failed';
                await notificationService.alert('Error', errorMsg, 'error');
            }
        } catch (error: unknown) {
            console.error('Login error:', error);
            let errorMessage = t('common.error') || 'An unexpected error occurred';
            let isLocked = false;
            let serverAttempts: number | null = null;
            let requireCaptcha = false;

            if (error && typeof error === 'object' && 'response' in error) {
                const axiosError = error as {
                    response?: { data?: { message?: string; data?: { attempts?: number; require_captcha?: boolean } } };
                    message?: string;
                };
                const resBody = axiosError.response?.data;
                errorMessage = resBody?.message || axiosError.message || errorMessage;
                isLocked = /tạm khóa/i.test(errorMessage) || /locked/i.test(errorMessage);
                serverAttempts = resBody?.data?.attempts ?? null;
                requireCaptcha = resBody?.data?.require_captcha ?? false;
            } else if (error instanceof Error) {
                errorMessage = error.message;
            }

            setThrottleSeconds(3); // Start UI throttle

            if (isLocked) {
                setFailedAttempts(0);
                setCaptchaRequired(false);
                setCaptchaId(null);
                setCaptchaImageUrl(null);
                setCaptchaInput('');
                await notificationService.alert('Tài khoản bị tạm khóa', errorMessage, 'error');
            } else {
                const newAttempts = serverAttempts !== null ? serverAttempts : failedAttempts + 1;
                setFailedAttempts(newAttempts);

                if (requireCaptcha) {
                    setCaptchaRequired(true);
                    fetchCaptcha();
                    setCaptchaError(errorMessage);
                } else {
                    const genericMsg = (errorMessage.toLowerCase().includes('email') || 
                                      errorMessage.toLowerCase().includes('password') || 
                                      errorMessage.toLowerCase().includes('mật khẩu'))
                        ? 'Email hoặc mật khẩu không chính xác' 
                        : errorMessage;
                    await notificationService.alert('Lỗi đăng nhập', genericMsg, 'error');
                }
            }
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
                    <h2 className="auth-subtitle">{t('login.subtitle')}</h2>
                </div>

                <div className="animate-fade-in-up glass-card auth-card">
                    <h3 className="auth-title">{t('login.title')}</h3>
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
                                    onBlur={() => handleBlur('email')}
                                    className="auth-input-control"
                                />
                            </div>
                            {touched.email && errors.email && <span className="auth-error">{errors.email}</span>}
                        </div>

                        <div className="auth-field">
                            <label className="auth-label" htmlFor="auth-password">
                                {t('login.password_placeholder')}
                            </label>
                            <div className={`auth-input ${touched.password && errors.password ? 'is-error' : ''}`}>
                                <Lock className="auth-input-icon" />
                                <input
                                    id="auth-password"
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder={t('login.password_placeholder')}
                                    autoComplete="current-password"
                                    value={formValues.password}
                                    onChange={handleFieldChange('password')}
                                    onBlur={() => handleBlur('password')}
                                    className="auth-input-control"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="auth-password-toggle"
                                >
                                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>
                            {touched.password && errors.password && <span className="auth-error">{errors.password}</span>}
                        </div>

                        <label className="auth-checkbox">
                            <input
                                type="checkbox"
                                checked={Boolean(formValues.remember_me)}
                                onChange={handleFieldChange('remember_me')}
                            />
                            <span>Remember me</span>
                        </label>

                        {showCaptcha && (
                            <div className="auth-captcha">
                                <div className="auth-captcha-header">
                                    <svg className="auth-captcha-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                                        <line x1="12" y1="8" x2="12" y2="12" />
                                        <line x1="12" y1="16" x2="12.01" y2="16" />
                                    </svg>
                                    <span className="auth-label">Xác minh bảo mật</span>
                                </div>
                                <p className="auth-captcha-hint">
                                    Bạn đã nhập sai {failedAttempts} lần. Nhập mã trong hình để tiếp tục.
                                </p>
                                <div className="auth-captcha-body">
                                    <div className="auth-captcha-image-row">
                                        {captchaLoading ? (
                                            <div className="auth-captcha-skeleton" />
                                        ) : captchaImageUrl ? (
                                            <img
                                                src={captchaImageUrl}
                                                alt="CAPTCHA"
                                                className="auth-captcha-img"
                                                draggable={false}
                                            />
                                        ) : null}
                                        <button
                                            type="button"
                                            onClick={fetchCaptcha}
                                            className="auth-captcha-refresh-btn"
                                            title="Tải mã mới"
                                            disabled={captchaLoading}
                                        >
                                            <svg
                                                width="15" height="15"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2.2"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                className={captchaLoading ? 'auth-captcha-spin' : ''}
                                            >
                                                <polyline points="23 4 23 10 17 10" />
                                                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                                            </svg>
                                        </button>
                                    </div>
                                    <div className={`auth-input ${captchaError ? 'is-error' : ''}`}>
                                        <input
                                            type="text"
                                            placeholder="Nhập mã trong hình (không phân biệt hoa/thường)"
                                            value={captchaInput}
                                            onChange={(e) => {
                                                setCaptchaInput(e.target.value);
                                                setCaptchaError('');
                                            }}
                                            className="auth-input-control"
                                            autoComplete="off"
                                            maxLength={5}
                                        />
                                    </div>
                                    {captchaError && <span className="auth-error">{captchaError}</span>}
                                </div>
                            </div>
                        )}

                        <button
                            type="submit"
                            className="auth-submit-button"
                            disabled={loading || throttleSeconds > 0}
                        >
                            {loading && <span className="auth-loading-spinner" />}
                            {throttleSeconds > 0 ? `Thử lại sau ${throttleSeconds}s` : t('login.submit')}
                        </button>

                        <div className="auth-footer-text">
                            {/* <span className="auth-footer-credential">{t('login.default_credential')}</span> */}
                        </div>
                    </form>
                </div>
            </div>
            <footer className="auth-footer">AITC Ac2025</footer>

            {showSuccess && (
                <div className="auth-success-overlay">
                    <div className="auth-success-particle" />
                    <div className="auth-success-particle" />
                    <div className="auth-success-particle" />
                    <div className="auth-success-content">
                        <div className="auth-success-icon-container">
                            <Check size={54} color="#ffffff" strokeWidth={3.5} />
                        </div>
                        <h2 className="auth-success-title">
                            {t('login.welcome_back', 'Welcome back!')}
                        </h2>
                        <p className="auth-success-sub">{successName}</p>
                        <div className="auth-redirect-bar">
                            <div className="auth-redirect-progress" />
                        </div>
                        <div className="auth-redirect-info">
                            <span className="auth-redirect-spinner" />
                            <span>Redirecting to Dashboard...</span>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default LoginPage;
