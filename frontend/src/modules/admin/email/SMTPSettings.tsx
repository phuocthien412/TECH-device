import React, { useEffect, useState, useCallback } from 'react';
import { Save, Mail, CheckCircle, AlertCircle, RefreshCw, Eye, EyeOff, Settings, ShieldCheck } from 'lucide-react';
import axios from 'axios';
import axiosClient from '../../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import Button from '../../../components/ui/Button';
import Card from '../../../components/ui/Card';
import Spinner from '../../../components/ui/Spinner';
import { useNotify } from '../../../hooks/useNotify';
import '../../../styles/admin/email/smtp-settings.css';

interface SMTPConfig {
  mail_provider: 'gmail' | 'outlookmail';
  smtp_host: string;
  smtp_port: number;
  smtp_user: string;
  from_email: string;
  use_tls: boolean;
  enabled: boolean;
  created_at?: string;
  updated_at?: string;
}

interface SMTPTestResult {
  success: boolean;
  message: string;
}

interface ApiErrorResponse {
  detail?: string;
  message?: string;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  error_code?: string;
}

const SMTPSettings: React.FC = () => {
  const { t } = useTranslation();
  const { notify } = useNotify();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<SMTPTestResult | null>(null);
  const fetchingRef = React.useRef(false);
  const [showPassword, setShowPassword] = useState(false);

  const [formValues, setFormValues] = useState<SMTPConfig & { smtp_password?: string }>({
    mail_provider: 'gmail',
    smtp_host: 'smtp.gmail.com',
    smtp_port: 587,
    smtp_user: '',
    smtp_password: '',
    from_email: '',
    use_tls: true,
    enabled: false,
  });

  const [isConfigDirty, setIsConfigDirty] = useState(false);
  const [isStatusDirty, setIsStatusDirty] = useState(false);

  const fetchSMTPConfig = useCallback(async (): Promise<void> => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    try {
      setLoading(true);
      const response = (await axiosClient.get<ApiResponse<SMTPConfig | null>>('/admin/smtp-config')) as unknown as ApiResponse<SMTPConfig | null>;
      const data = response.data;

      if (data) {
        setFormValues({
          mail_provider: data.mail_provider || 'gmail',
          smtp_host: data.smtp_host,
          smtp_port: data.smtp_port,
          smtp_user: data.smtp_user,
          smtp_password: '',
          from_email: data.from_email,
          use_tls: data.use_tls,
          enabled: data.enabled,
        });
      }
      setIsConfigDirty(false);
      setIsStatusDirty(false);
    } catch (error) {
      console.error('Failed to fetch SMTP config:', error);
      notify('error', t('common.error'), t('admin.smtp.load_error', 'Could not load SMTP configuration'));
    } finally {
      setLoading(false);
      fetchingRef.current = false;
    }
  }, [notify, t]);

  useEffect(() => {
    fetchSMTPConfig();
  }, [fetchSMTPConfig]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>): void => {
    const target = e.target as HTMLInputElement;
    const { name, value, type } = target;
    const newValue: string | number | boolean = type === 'checkbox' ? target.checked : type === 'number' ? parseInt(value, 10) : value;

    setFormValues(prev => ({
      ...prev,
      [name]: newValue
    }));
    if (name === 'enabled') {
      setIsStatusDirty(true);
      return;
    }
    setIsConfigDirty(true);
  };

  const handleSave = async (): Promise<void> => {
    try {
      setSaving(true);
      setTestResult(null);

      if (!formValues.smtp_host?.trim()) {
        notify('error', t('common.error'), t('admin.smtp.host_required', 'SMTP Host is required'));
        return;
      }
      if (!formValues.smtp_port) {
        notify('error', t('common.error'), t('admin.smtp.port_required', 'SMTP Port is required'));
        return;
      }
      if (!formValues.smtp_user?.trim()) {
        notify('error', t('common.error'), t('admin.smtp.user_required', 'SMTP User is required'));
        return;
      }
      if (!formValues.from_email?.trim()) {
        notify('error', t('common.error'), t('admin.smtp.from_required', 'Sender email is required'));
        return;
      }

      const payload = {
        mail_provider: formValues.mail_provider,
        smtp_host: formValues.smtp_host,
        smtp_port: formValues.smtp_port,
        smtp_user: formValues.smtp_user,
        smtp_password: formValues.smtp_password,
        from_email: formValues.from_email,
        use_tls: formValues.use_tls,
      };

      const response = (await axiosClient.put<ApiResponse<SMTPConfig>>('/admin/smtp-config', payload)) as unknown as ApiResponse<SMTPConfig>;

      if (response.success) {
        notify('success', t('common.success'), t('admin.smtp.save_success', 'SMTP configuration saved successfully'));
        setIsConfigDirty(false);
      }
    } catch (error) {
      console.error('Failed to save SMTP config:', error);
      const errorMessage = axios.isAxiosError(error)
        ? (error.response?.data as ApiErrorResponse)?.detail || t('admin.smtp.save_error', 'Failed to save configuration')
        : t('admin.smtp.save_error', 'Failed to save configuration');
      notify('error', t('common.error'), errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveStatus = async (): Promise<void> => {
    try {
      setStatusSaving(true);
      const response = (await axiosClient.put<ApiResponse<SMTPConfig>>('/admin/smtp-config/status', {
        enabled: formValues.enabled,
      })) as unknown as ApiResponse<SMTPConfig>;

      if (response.success) {
        notify('success', t('common.success'), t('admin.smtp.status_save_success', 'SMTP status updated'));
        setIsStatusDirty(false);
      }
    } catch (error) {
      const errorMessage = axios.isAxiosError(error)
        ? (error.response?.data as ApiErrorResponse)?.detail || t('admin.smtp.status_save_error', 'Failed to update SMTP status')
        : t('admin.smtp.status_save_error', 'Failed to update SMTP status');
      notify('error', t('common.error'), errorMessage);
    } finally {
      setStatusSaving(false);
    }
  };

  const handleTestConnection = async (): Promise<void> => {
    try {
      setTesting(true);
      setTestResult(null);

      const payload = {
        mail_provider: formValues.mail_provider,
        smtp_host: formValues.smtp_host,
        smtp_port: formValues.smtp_port,
        smtp_user: formValues.smtp_user,
        smtp_password: formValues.smtp_password,
        from_email: formValues.from_email,
        use_tls: formValues.use_tls
      };

      const response = (await axiosClient.post<ApiResponse<SMTPTestResult>>('/admin/smtp-config/test', payload)) as unknown as ApiResponse<SMTPTestResult>;
      const result = response.data;

      setTestResult(result);

      if (result?.success) {
        notify('success', t('common.success'), result.message);
      } else {
        notify('error', t('common.error'), result?.message || t('admin.smtp.test_failed', 'Connection test failed'));
      }
    } catch (error) {
      console.error('Failed to test SMTP connection:', error);
      const errorMsg = axios.isAxiosError(error)
        ? (error.response?.data as ApiErrorResponse)?.detail || t('admin.smtp.test_error', 'Error during connection test')
        : t('admin.smtp.test_error', 'Error during connection test');
      setTestResult({ success: false, message: errorMsg });
      notify('error', t('common.error'), errorMsg);
    } finally {
      setTesting(false);
    }
  };

  if (loading && !isConfigDirty && !isStatusDirty) {
    return (
      <div className="smtp-loading-container">
        <Spinner size={42} label={t('common.loading')} />
      </div>
    );
  }

  return (
    <div className="smtp-settings-container">
      <div className="smtp-settings-header">
        <div>
          <h2 className="smtp-settings-title">
            <Settings size={26} />
            {t('admin.smtp.title', 'SMTP Configuration')}
          </h2>
          <p className="smtp-settings-subtitle">
            {t('admin.smtp.subtitle', 'Configure the email server to send automatic notifications from the system.')}
          </p>
        </div>

        <div className="smtp-settings-actions">
          <Button
            variant="outline"
            icon={<RefreshCw size={18} />}
            onClick={fetchSMTPConfig}
            loading={loading}
          >
            {t('common.refresh', 'Refresh')}
          </Button>
          <Button
            variant="primary"
            icon={<Save size={18} />}
            onClick={handleSave}
            disabled={!isConfigDirty || saving || testing || statusSaving}
            loading={saving}
          >
            {t('common.save', 'Save Changes')}
          </Button>
        </div>
      </div>

      <div className="smtp-settings-layout">
        <div className="smtp-settings-row">
          <Card title={t('admin.smtp.server_info', 'Server Information')} className="smtp-card">
            <div className="smtp-form-group">
              <label className="smtp-label">{t('admin.smtp.host', 'SMTP Host')}</label>
              <input
                type="text"
                name="smtp_host"
                placeholder="smtp.example.com"
                value={formValues.smtp_host}
                onChange={handleChange}
                className="smtp-input"
              />
              <span className="smtp-input-hint">{t('admin.smtp.host_hint', 'Hint: smtp.gmail.com (Gmail), smtp.office365.com (Outlook)')}</span>
            </div>

            <div className="smtp-form-group-row">
              <div className="smtp-form-group">
                <label className="smtp-label">{t('admin.smtp.provider_label', 'Gmail / Outlookmail')}</label>
                <select
                  name="mail_provider"
                  value={formValues.mail_provider}
                  onChange={handleChange}
                  className="smtp-input"
                >
                  <option value="gmail">{t('admin.smtp.gmail', 'Gmail')}</option>
                  <option value="outlookmail">{t('admin.smtp.outlook', 'Outlookmail')}</option>
                </select>
              </div>

              <div className="smtp-form-group">
                <label className="smtp-label">{t('admin.smtp.port', 'Port')}</label>
                <input
                  type="number"
                  name="smtp_port"
                  placeholder="587"
                  value={formValues.smtp_port}
                  onChange={handleChange}
                  className="smtp-input"
                />
              </div>
              <div className="smtp-form-group">
                <label className="smtp-label">{t('admin.smtp.encryption', 'Security')}</label>
                <label className="smtp-checkbox-group">
                  <input
                    type="checkbox"
                    name="use_tls"
                    checked={formValues.use_tls}
                    onChange={handleChange}
                  />
                  <span className="smtp-checkbox-label">TLS/SSL</span>
                </label>
              </div>
            </div>
          </Card>

          <Card title={t('admin.smtp.status', 'Active Status')} className="smtp-card">
            <div className="smtp-form-group">
              <label className="smtp-checkbox-group">
                <input
                  type="checkbox"
                  name="enabled"
                  checked={formValues.enabled}
                  onChange={handleChange}
                />
                <span className="smtp-checkbox-label">
                  {formValues.enabled
                    ? t('admin.smtp.enabled', 'Service is ON')
                    : t('admin.smtp.disabled', 'Service is OFF')}
                </span>
              </label>
              <span className="smtp-input-hint">{t('admin.smtp.disabled_hint', 'When off, the system will not send any notification emails.')}</span>
            </div>

            <div className="smtp-footer-actions">
              <Button
                variant="outline"
                icon={<Save size={18} />}
                onClick={handleSaveStatus}
                disabled={!isStatusDirty || saving || testing || statusSaving}
                loading={statusSaving}
                style={{
                  width: '100%',
                  justifyContent: 'center',
                  height: '44px',
                  borderRadius: '10px',
                  marginBottom: '10px'
                }}
              >
                {t('admin.smtp.save_status', 'Save Status')}
              </Button>

              <Button
                variant="outline"
                icon={<ShieldCheck size={18} />}
                onClick={handleTestConnection}
                disabled={saving || testing || statusSaving}
                loading={testing}
                style={{
                  width: '100%',
                  justifyContent: 'center',
                  height: '44px',
                  borderRadius: '10px'
                }}
              >
                {t('admin.smtp.test_connection', 'Test Connection')}
              </Button>
            </div>

            {testResult && (
              <div className={`smtp-test-result ${testResult.success ? 'is-success' : 'is-error'}`} style={{ marginTop: '20px' }}>
                <div className="smtp-test-icon">
                  {testResult.success ? (
                    <CheckCircle size={22} />
                  ) : (
                    <AlertCircle size={22} />
                  )}
                </div>
                <div className="smtp-test-content">
                  <strong>
                    {testResult.success
                      ? t('admin.smtp.test_success', 'Connection successful')
                      : t('admin.smtp.test_failed', 'Connection failed')}
                  </strong>
                  <p>{testResult.message}</p>
                </div>
              </div>
            )}
          </Card>
        </div>

        <div className="smtp-settings-full">
          <Card title={t('admin.smtp.auth_info', 'Authentication & Sender')} className="smtp-card">
            <div className="smtp-form-grid-2-1">
              <div className="smtp-form-group">
                <label className="smtp-label">{t('admin.smtp.user', 'SMTP User (Email)')}</label>
                <div className="smtp-input-wrapper">
                  <Mail
                    className="smtp-input-icon"
                    size={16}
                    style={{
                      position: 'absolute',
                      left: '14px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: '#94a3b8',
                      zIndex: 1
                    }}
                  />
                  <input
                    type="email"
                    name="smtp_user"
                    placeholder="account@domain.com"
                    style={{ paddingLeft: '40px' }}
                    value={formValues.smtp_user}
                    onChange={handleChange}
                    className="smtp-input"
                  />
                </div>
              </div>

              <div className="smtp-form-group">
                <label className="smtp-label">{t('admin.smtp.password', 'Password / App Password')}</label>
                <div className="smtp-input-wrapper">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="smtp_password"
                    placeholder="••••••••"
                    value={formValues.smtp_password}
                    onChange={handleChange}
                    className="smtp-input"
                  />
                  <button
                    type="button"
                    className="smtp-password-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            </div>

            <div className="smtp-form-group" style={{ marginTop: '4px' }}>
              <span className="smtp-input-hint">{t('admin.smtp.password_hint', 'For Gmail, please use an App Password.')}</span>
            </div>

            <div className="smtp-form-group">
              <label className="smtp-label">{t('admin.smtp.from_email', 'Email gui di (From)')}</label>
              <input
                type="email"
                name="from_email"
                placeholder="noreply@domain.com"
                value={formValues.from_email}
                onChange={handleChange}
                className="smtp-input"
              />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default SMTPSettings;
