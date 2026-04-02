// frontend/src/modules/admin/SMTPSettings.tsx

import React, { useEffect, useState } from 'react';
import { Save, Mail, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import axios from 'axios';
import axiosClient from '../../api/axiosClient';
import { notificationService } from '../../services/notificationService';
import { useTranslation } from 'react-i18next';
import Button from '../../components/ui/Button';
import './styles/smtp-settings.css';

interface SMTPConfig {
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
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<SMTPTestResult | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const [formValues, setFormValues] = useState<SMTPConfig & { smtp_password?: string }>({
    smtp_host: 'smtp.gmail.com',
    smtp_port: 587,
    smtp_user: '',
    smtp_password: '',
    from_email: '',
    use_tls: true,
    enabled: false,
  });

  const [isDirty, setIsDirty] = useState(false);

  //  Fetch current SMTP config
  useEffect(() => {
    const fetchSMTPConfig = async (): Promise<void> => {
      try {
        setLoading(true);
        const response = (await axiosClient.get<ApiResponse<SMTPConfig | null>>('/admin/smtp-config')) as unknown as ApiResponse<SMTPConfig | null>;
        const data = response.data;
        
        if (data) {
          setFormValues(prev => ({
            ...prev,
            smtp_host: data.smtp_host,
            smtp_port: data.smtp_port,
            smtp_user: data.smtp_user,
            from_email: data.from_email,
            use_tls: data.use_tls,
            enabled: data.enabled,
          }));
        }
      } catch (error) {
        console.error('Failed to fetch SMTP config:', error);
        notificationService.alert(t('common.error'), 'Failed to load SMTP settings', 'error');
      } finally {
        setLoading(false);
      }
    };

    fetchSMTPConfig();
  }, [t]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const { name, value, type, checked } = e.target;
    const newValue: string | number | boolean = type === 'checkbox' ? checked : type === 'number' ? parseInt(value, 10) : value;
    
    setFormValues(prev => ({
      ...prev,
      [name]: newValue
    }));
    setIsDirty(true);
  };

  const handleSave = async (): Promise<void> => {
    try {
      setSaving(true);
      setTestResult(null);

      // Validation
      if (!formValues.smtp_host?.trim()) {
        notificationService.alert(t('common.error'), 'SMTP Host is required', 'error');
        return;
      }
      if (!formValues.smtp_port) {
        notificationService.alert(t('common.error'), 'SMTP Port is required', 'error');
        return;
      }
      if (!formValues.smtp_user?.trim()) {
        notificationService.alert(t('common.error'), 'SMTP User is required', 'error');
        return;
      }
      if (!formValues.smtp_password?.trim()) {
        notificationService.alert(t('common.error'), 'SMTP Password is required', 'error');
        return;
      }
      if (!formValues.from_email?.trim()) {
        notificationService.alert(t('common.error'), 'From Email is required', 'error');
        return;
      }

      const payload = {
        smtp_host: formValues.smtp_host,
        smtp_port: formValues.smtp_port,
        smtp_user: formValues.smtp_user,
        smtp_password: formValues.smtp_password,
        from_email: formValues.from_email,
        use_tls: formValues.use_tls,
        enabled: formValues.enabled
      };

      const response = (await axiosClient.put<ApiResponse<SMTPConfig>>('/admin/smtp-config', payload)) as unknown as ApiResponse<SMTPConfig>;
      const savedConfig = response.data;
      
      // Update form with saved data from server
      if (savedConfig) {
        setFormValues(prev => ({
          ...prev,
          smtp_host: savedConfig.smtp_host,
          smtp_port: savedConfig.smtp_port,
          smtp_user: savedConfig.smtp_user,
          from_email: savedConfig.from_email,
          use_tls: savedConfig.use_tls,
          enabled: savedConfig.enabled,
          smtp_password: prev.smtp_password // Keep password as-is (not returned from server)
        }));
      }
      
      notificationService.alert(t('common.success'), 'SMTP settings saved successfully', 'success');
      setIsDirty(false);
    } catch (error) {
      console.error('Failed to save SMTP config:', error);
      const errorMessage = axios.isAxiosError(error)
        ? (error.response?.data as ApiErrorResponse)?.detail || 'Failed to save SMTP settings'
        : 'Failed to save SMTP settings';
      notificationService.alert(t('common.error'), errorMessage, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async (): Promise<void> => {
    try {
      setTesting(true);
      setTestResult(null);

      // Validation
      if (!formValues.smtp_host?.trim() || !formValues.smtp_port || !formValues.smtp_user?.trim() || !formValues.smtp_password?.trim() || !formValues.from_email?.trim()) {
        notificationService.alert(t('common.error'), 'Please fill in all fields to test connection', 'error');
        return;
      }

      const payload = {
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
        notificationService.alert(t('common.success'), result.message, 'success');
      } else {
        notificationService.alert(t('common.error'), result?.message || 'Connection test failed', 'error');
      }
    } catch (error) {
      console.error('Failed to test SMTP connection:', error);
      const errorMsg = axios.isAxiosError(error)
        ? (error.response?.data as ApiErrorResponse)?.detail || 'Failed to test connection'
        : 'Failed to test connection';
      setTestResult({ success: false, message: errorMsg });
      notificationService.alert(t('common.error'), errorMsg, 'error');
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return (
      <div className="smtp-settings-container">
        <div className="loading-spinner">
          <Loader2 className="spinner" />
        </div>
      </div>
    );
  }

  return (
    <div className="smtp-settings-container">
      <div className="smtp-settings-card">
        <div className="card-header">
          <div className="header-content">
            <Mail className="header-icon" />
            <div>
              <h2>SMTP Configuration</h2>
              <p>Configure email settings for sending notifications</p>
            </div>
          </div>
        </div>

        <div className="card-body">
          {/* SMTP Host */}
          <div className="form-group">
            <label htmlFor="smtp_host">SMTP Host</label>
            <input
              id="smtp_host"
              type="text"
              name="smtp_host"
              placeholder="e.g., smtp.gmail.com"
              value={formValues.smtp_host}
              onChange={handleChange}
              className="form-input"
            />
            <small>Example: smtp.gmail.com for Gmail</small>
          </div>

          {/* Port */}
          <div className="form-group form-group-row">
            <div>
              <label htmlFor="smtp_port">Port</label>
              <input
                id="smtp_port"
                type="number"
                name="smtp_port"
                min="1"
                max="65535"
                value={formValues.smtp_port}
                onChange={handleChange}
                className="form-input"
              />
              <small>Usually 587 (TLS) or 465 (SSL)</small>
            </div>

            {/* USE TLS */}
            <div className="checkbox-group">
              <label htmlFor="use_tls" className="checkbox-label">
                <input
                  id="use_tls"
                  type="checkbox"
                  name="use_tls"
                  checked={formValues.use_tls}
                  onChange={handleChange}
                />
                <span>Use TLS/SSL</span>
              </label>
            </div>
          </div>

          {/* SMTP User */}
          <div className="form-group">
            <label htmlFor="smtp_user">SMTP User (Email)</label>
            <input
              id="smtp_user"
              type="email"
              name="smtp_user"
              placeholder="user@gmail.com"
              value={formValues.smtp_user}
              onChange={handleChange}
              className="form-input"
            />
            <small>Your email account for SMTP authentication</small>
          </div>

          {/* SMTP Password */}
          <div className="form-group">
            <label htmlFor="smtp_password">Password</label>
            <div className="password-input-wrapper">
              <input
                id="smtp_password"
                type={showPassword ? "text" : "password"}
                name="smtp_password"
                placeholder="••••••••"
                value={formValues.smtp_password}
                onChange={handleChange}
                className="form-input"
              />
              <button
                type="button"
                className="show-password-btn"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            <small>For Gmail: Use App Password (not regular password)</small>
          </div>

          {/* From Email */}
          <div className="form-group">
            <label htmlFor="from_email">From Email Address</label>
            <input
              id="from_email"
              type="email"
              name="from_email"
              placeholder="noreply@example.com"
              value={formValues.from_email}
              onChange={handleChange}
              className="form-input"
            />
            <small>This will appear as the sender in emails</small>
          </div>

          {/* Enable */}
          <div className="form-group">
            <label htmlFor="enabled" className="checkbox-label">
              <input
                id="enabled"
                type="checkbox"
                name="enabled"
                checked={formValues.enabled}
                onChange={handleChange}
              />
              <span>Enable Email Sending</span>
            </label>
          </div>

          {/* Test Result */}
          {testResult && (
            <div className={`test-result ${testResult.success ? 'success' : 'error'}`}>
              <div className="test-result-content">
                {testResult.success ? (
                  <CheckCircle className="test-icon" />
                ) : (
                  <AlertCircle className="test-icon" />
                )}
                <div>
                  <strong>{testResult.success ? 'Connection Successful' : 'Connection Failed'}</strong>
                  <p>{testResult.message}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="card-footer">
          <Button
            onClick={handleTestConnection}
            disabled={saving || testing}
            className="btn-test"
          >
            {testing ? (
              <>
                <Loader2 className="btn-icon spin" />
                Testing...
              </>
            ) : (
              <>
                <CheckCircle className="btn-icon" />
                Test Connection
              </>
            )}
          </Button>

          <Button
            onClick={handleSave}
            disabled={!isDirty || saving || testing}
            className="btn-save"
            variant="primary"
          >
            {saving ? (
              <>
                <Loader2 className="btn-icon spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="btn-icon" />
                Save SMTP Settings
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default SMTPSettings;
