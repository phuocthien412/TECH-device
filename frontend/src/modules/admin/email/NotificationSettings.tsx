import React, { useEffect, useState, useCallback } from 'react';
import { Save, Bell, Clock, FileText, Settings, RefreshCw, AlertTriangle, Users, Zap } from 'lucide-react';
import axiosClient from '../../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import Button from '../../../components/ui/Button';
import Card from '../../../components/ui/Card';
import Spinner from '../../../components/ui/Spinner';
import TooltipHelp from '../../../components/ui/TooltipHelp';
import { useNotify } from '../../../hooks/useNotify';
import '../../../styles/admin/email/notification-settings.css';

interface ConfigState {
  EXPIRY_EMAIL_ENABLED: boolean;
  EXPIRY_EMAIL_RECIPIENTS: string;
  EXPIRY_EMAIL_DAILY_HOUR: number;
  EXPIRY_EMAIL_TIMEZONE: string;
  EXPIRY_EMAIL_WEEKLY_DAY: number;
  EXPIRY_EMAIL_WEEKLY_HOUR: number;
  EXPIRY_EMAIL_MONTHLY_DAY: number;
  EXPIRY_EMAIL_MONTHLY_HOUR: number;
  EXPIRY_EMAIL_LOOKAHEAD_DAYS: number;
  EXPIRY_EMAIL_CORE_THRESHOLD_DAYS: number;
  EXPIRY_EMAIL_CORE_KEYWORDS: string;
  SRL_EXPORT_DEPARTMENT_CODE: string;
  SRL_EXPORT_DOC_TYPE_CODE: string;
  SRL_EXPORT_SPECIFIC_NAME: string;
  SRL_EXPORT_BASE_VERSION: string;
  EXPIRY_EMAIL_RETRY_DELAY_MINUTES: number;
  EXPIRY_EMAIL_BATCH_LIMIT: number;
  EXPIRY_EMAIL_DEBOUNCE_SECONDS: number;
  EXPIRY_EMAIL_IMMEDIATE_MILESTONES: boolean;
  EXPIRY_EMAIL_MANUAL_COOLDOWN_SECONDS: number;
  EXPIRY_EMAIL_MANUAL_MAX_RECIPIENTS_PER_REQUEST: number;
  EXPIRY_EMAIL_MANUAL_ACTOR_THROTTLE_SECONDS: number;
}

interface BulkConfigResponse {
  success: boolean;
  data: Partial<ConfigState>;
}

const NotificationSettings: React.FC = () => {
  const { t } = useTranslation();
  const { notify } = useNotify();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  const [formValues, setFormValues] = useState<ConfigState>({
    EXPIRY_EMAIL_ENABLED: true,
    EXPIRY_EMAIL_RECIPIENTS: '',
    EXPIRY_EMAIL_DAILY_HOUR: 8,
    EXPIRY_EMAIL_TIMEZONE: 'Asia/Bangkok',
    EXPIRY_EMAIL_WEEKLY_DAY: 0,
    EXPIRY_EMAIL_WEEKLY_HOUR: 9,
    EXPIRY_EMAIL_MONTHLY_DAY: 1,
    EXPIRY_EMAIL_MONTHLY_HOUR: 10,
    EXPIRY_EMAIL_LOOKAHEAD_DAYS: 180,
    EXPIRY_EMAIL_CORE_THRESHOLD_DAYS: 60,
    EXPIRY_EMAIL_CORE_KEYWORDS: '',
    SRL_EXPORT_DEPARTMENT_CODE: 'TEC',
    SRL_EXPORT_DOC_TYPE_CODE: 'DOC',
    SRL_EXPORT_SPECIFIC_NAME: 'ThietBiSRL',
    SRL_EXPORT_BASE_VERSION: '0.1',
    EXPIRY_EMAIL_RETRY_DELAY_MINUTES: 30,
    EXPIRY_EMAIL_BATCH_LIMIT: 1000,
    EXPIRY_EMAIL_DEBOUNCE_SECONDS: 3600,
    EXPIRY_EMAIL_IMMEDIATE_MILESTONES: true,
    EXPIRY_EMAIL_MANUAL_COOLDOWN_SECONDS: 3600,
    EXPIRY_EMAIL_MANUAL_MAX_RECIPIENTS_PER_REQUEST: 10,
    EXPIRY_EMAIL_MANUAL_ACTOR_THROTTLE_SECONDS: 60,
  });

  const configKeys = Object.keys(formValues);

  const fetchConfigs = useCallback(async () => {
    try {
      setLoading(true);
      const response = await axiosClient.post<BulkConfigResponse>('/admin/configs/bulk', configKeys);
      if (response.success && response.data) {
          // Sync with server values, keeping defaults for missing ones
          setFormValues(prev => ({
              ...prev,
              ...response.data
          }));
      }
      setIsDirty(false);
    } catch (error) {
      console.error('Failed to fetch configs:', error);
      notify('error', t('common.error'), t('common.toast.fetch_error'));
    } finally {
      setLoading(false);
    }
  }, [notify, t, configKeys]);

  const isMounted = React.useRef(false);

  useEffect(() => {
    if (isMounted.current) return;
    isMounted.current = true;
    fetchConfigs();
  }, [fetchConfigs]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target as HTMLInputElement;
    let newValue: string | number | boolean = value;

    if (type === 'checkbox') {
      newValue = (e.target as HTMLInputElement).checked;
    } else if (type === 'number') {
      newValue = parseInt(value, 10);
    }

    setFormValues(prev => ({
      ...prev,
      [name]: newValue
    }));
    setIsDirty(true);
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const response = await axiosClient.put<BulkConfigResponse>('/admin/configs/bulk', formValues);
      if (response.success) {
        notify('success', t('common.success'), t('common.toast.save_success'));
        setIsDirty(false);
      }
    } catch (error) {
      console.error('Failed to save configs:', error);
      notify('error', t('common.error'), t('common.toast.save_error'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="smtp-loading-container">
        <Spinner size={42} label={t('common.loading')} />
      </div>
    );
  }

  return (
    <div className="notification-settings-container">
      <div className="notification-settings-header">
        <div>
          <h2 className="notification-settings-title">
            <Bell size={28} className="notification-section-icon" />
            {t('admin.email.notification_settings.title', 'Notification Configuration')}
            
            <TooltipHelp 
              size={20}
              title={t('admin.email.notification_settings.guide.title', 'Configuration Guide')} 
              content={`
                <div class="notification-guide-item">
                  <strong>${t('admin.email.notification_settings.guide.auto_label', 'Auto Notification')}</strong>
                  ${t('admin.email.notification_settings.guide.auto_desc', 'Enable/disable daily/weekly/monthly email reports.')}
                </div>
                <div class="notification-guide-item">
                  <strong>${t('admin.email.notification_settings.guide.recipients_label', 'Default Recipients')}</strong>
                  ${t('admin.email.notification_settings.guide.recipients_desc', 'Fallback email list. Separated by commas.')}
                </div>
                <div class="notification-guide-item">
                  <strong>${t('admin.email.notification_settings.guide.schedule_label', 'Timezone & Schedule')}</strong>
                  ${t('admin.email.notification_settings.guide.schedule_desc', 'Scheduler run time (UTC). Ex: 1h UTC is 8h AM Vietnam.')}
                </div>
                <div class="notification-guide-item">
                  <strong>${t('admin.email.notification_settings.guide.keywords_label', 'Core Keywords')}</strong>
                  ${t('admin.email.notification_settings.guide.keywords_desc', 'The system uses keywords to prioritize alerts for critical devices.')}
                </div>
                <div class="notification-guide-item">
                  <strong>${t('admin.email.notification_settings.guide.srl_label', 'SRL Configuration')}</strong>
                  ${t('admin.email.notification_settings.guide.srl_desc', 'Customize naming rules for attached Excel files.')}
                </div>
              `}
            />
          </h2>
          <p className="notification-settings-subtitle">
            {t('admin.email.notification_settings.subtitle', 'Set up automatic email schedules and expiration alert thresholds.')}
          </p>
        </div>

        <div className="notification-settings-actions">
          <Button
            variant="outline"
            icon={<RefreshCw size={18} />}
            onClick={fetchConfigs}
            loading={loading}
          >
            {t('common.refresh')}
          </Button>
          <Button
            variant="primary"
            icon={<Save size={18} />}
            onClick={handleSave}
            disabled={!isDirty || saving}
            loading={saving}
          >
            {t('common.save')}
          </Button>
        </div>
      </div>

      <div className="notification-settings-layout">
        {/* SECTION 1: GENERAL */}
        <Card className="notification-card">
          <div className="notification-section-header">
            <Settings size={20} className="notification-section-icon" />
            <h3 className="notification-section-title">{t('admin.email.notification_settings.sections.general', 'General Configuration')}</h3>
          </div>
          
          <div className="notification-form-group">
            <label className="notification-switch-group">
              <input
                type="checkbox"
                name="EXPIRY_EMAIL_ENABLED"
                checked={formValues.EXPIRY_EMAIL_ENABLED}
                onChange={handleChange}
              />
              <span className="notification-switch-label">
                {t('admin.email.notification_settings.fields.enabled', 'Enable auto notification')}
              </span>
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.enabled')} 
                content={t('admin.email.notification_settings.fields.enabled_help', 'Enable/disable automatic background email tasks according to schedule.')} 
              />
            </label>
        </div>

          <div className="notification-form-group">
            <label className="notification-label">
               <Users size={16} style={{display:'inline', marginRight: 8, verticalAlign: 'text-bottom'}}/>
               {t('admin.email.notification_settings.fields.recipients', 'Default Recipients')}
               <TooltipHelp 
                title={t('admin.email.notification_settings.fields.recipients')} 
                content={t('admin.email.notification_settings.fields.recipients_help', 'Recipient list if the specific email list is empty.')} 
              />
            </label>
            <textarea
              name="EXPIRY_EMAIL_RECIPIENTS"
              value={formValues.EXPIRY_EMAIL_RECIPIENTS}
              onChange={handleChange}
              className="notification-textarea"
              placeholder="email1@domain.com, email2@domain.com"
            />
            <span className="notification-input-hint">{t('admin.email.notification_settings.fields.comma_separated', 'Separated by commas.')}</span>
          </div>

          <div className="notification-form-group">
            <label className="notification-label">
              {t('admin.email.notification_settings.fields.timezone', 'Timezone')}
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.timezone')} 
                content={t('admin.email.notification_settings.fields.timezone_help', 'Determines scheduler run time (Asia/Bangkok recommended for VN).')} 
              />
            </label>
            <select
              name="EXPIRY_EMAIL_TIMEZONE"
              value={formValues.EXPIRY_EMAIL_TIMEZONE}
              onChange={handleChange}
              className="notification-select"
            >
              <option value="Asia/Bangkok">Asia/Bangkok (Vietnam)</option>
              <option value="UTC">UTC</option>
              <option value="Asia/Singapore">Asia/Singapore</option>
              <option value="America/New_York">America/New_York</option>
            </select>
          </div>
        </Card>

        {/* SECTION 2: SCHEDULE */}
        <Card className="notification-card">
          <div className="notification-section-header">
            <Clock size={20} className="notification-section-icon" />
            <h3 className="notification-section-title">{t('admin.email.notification_settings.sections.schedule', 'Send Schedule (UTC)')}</h3>
          </div>

          <div className="notification-form-group">
             <label className="notification-label">
              {t('admin.email.notification_settings.fields.daily_hour', 'Daily Send Hour')}
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.daily_hour')} 
                content={t('admin.email.notification_settings.fields.daily_hour_help', 'Hour (0-23 UTC) when system sends digest for 180, 90, 30, 7 days.')} 
              />
             </label>
             <input
               type="number"
               name="EXPIRY_EMAIL_DAILY_HOUR"
               min="0" max="23"
               value={formValues.EXPIRY_EMAIL_DAILY_HOUR}
               onChange={handleChange}
               className="notification-input"
             />
          </div>

          <div className="notification-form-row">
            <div className="notification-form-group">
              <label className="notification-label">
                {t('admin.email.notification_settings.fields.weekly_day', 'Weekly Send Day')}
                <TooltipHelp 
                  title={t('admin.email.notification_settings.fields.weekly_day')} 
                  content={t('admin.email.notification_settings.fields.weekly_day_help', 'Day of week for advanced reports (0 = Monday).')} 
                />
              </label>
              <select
                name="EXPIRY_EMAIL_WEEKLY_DAY"
                value={formValues.EXPIRY_EMAIL_WEEKLY_DAY}
                onChange={handleChange}
                className="notification-select"
              >
                <option value={0}>{t('common.days_full.monday', 'Monday')}</option>
                <option value={1}>{t('common.days_full.tuesday', 'Tuesday')}</option>
                <option value={2}>{t('common.days_full.wednesday', 'Wednesday')}</option>
                <option value={3}>{t('common.days_full.thursday', 'Thursday')}</option>
                <option value={4}>{t('common.days_full.friday', 'Friday')}</option>
                <option value={5}>{t('common.days_full.saturday', 'Saturday')}</option>
                <option value={6}>{t('common.days_full.sunday', 'Sunday')}</option>
              </select>
            </div>
            <div className="notification-form-group">
              <label className="notification-label">
                {t('admin.email.notification_settings.fields.weekly_hour', 'Weekly Send Hour')}
                <TooltipHelp 
                  title={t('admin.email.notification_settings.fields.weekly_hour')} 
                  content={t('admin.email.notification_settings.fields.weekly_hour_help', 'Hour when weekly reports run (UTC).')} 
                />
              </label>
              <input
                type="number"
                name="EXPIRY_EMAIL_WEEKLY_HOUR"
                min="0" max="23"
                value={formValues.EXPIRY_EMAIL_WEEKLY_HOUR}
                onChange={handleChange}
                className="notification-input"
              />
            </div>
          </div>

          <div className="notification-form-row">
            <div className="notification-form-group">
              <label className="notification-label">
                {t('admin.email.notification_settings.fields.monthly_day', 'Monthly Send Day')}
                <TooltipHelp 
                  title={t('admin.email.notification_settings.fields.monthly_day')} 
                  content={t('admin.email.notification_settings.fields.monthly_day_help', 'Day of month (1-31) for monthly summary reports.')} 
                />
              </label>
              <input
                type="number"
                name="EXPIRY_EMAIL_MONTHLY_DAY"
                min="1" max="31"
                value={formValues.EXPIRY_EMAIL_MONTHLY_DAY}
                onChange={handleChange}
                className="notification-input"
              />
            </div>
            <div className="notification-form-group">
              <label className="notification-label">
                {t('admin.email.notification_settings.fields.monthly_hour', 'Monthly Send Hour')}
                <TooltipHelp 
                  title={t('admin.email.notification_settings.fields.monthly_hour')} 
                  content={t('admin.email.notification_settings.fields.monthly_hour_help', 'Hour when monthly reports run (UTC).')} 
                />
              </label>
              <input
                type="number"
                name="EXPIRY_EMAIL_MONTHLY_HOUR"
                min="0" max="23"
                value={formValues.EXPIRY_EMAIL_MONTHLY_HOUR}
                onChange={handleChange}
                className="notification-input"
              />
            </div>
          </div>
        </Card>

        {/* SECTION 3: THRESHOLDS */}
        <Card className="notification-card">
          <div className="notification-section-header">
            <AlertTriangle size={20} className="notification-section-icon" />
            <h3 className="notification-section-title">{t('admin.email.notification_settings.sections.thresholds', 'Thresholds & Keywords')}</h3>
          </div>

          <div className="notification-form-group">
            <label className="notification-label">
              {t('admin.email.notification_settings.fields.lookahead_days', 'Max Lookahead Days')}
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.lookahead_days')} 
                content={t('admin.email.notification_settings.fields.lookahead_days_help', 'Ignore devices with expiry dates beyond this number (default 180 days).')} 
              />
            </label>
            <input
              type="number"
              name="EXPIRY_EMAIL_LOOKAHEAD_DAYS"
              value={formValues.EXPIRY_EMAIL_LOOKAHEAD_DAYS}
              onChange={handleChange}
              className="notification-input"
            />
            <span className="notification-input-hint">{t('admin.email.notification_settings.fields.default_180', 'Default: 180 days.')}</span>
          </div>

          <div className="notification-form-group">
            <label className="notification-label">
              {t('admin.email.notification_settings.fields.core_threshold_days', 'Core Device Alert Threshold (days)')}
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.core_threshold_days')} 
                content={t('admin.email.notification_settings.fields.core_threshold_days_help', 'When to start sending weekly alert emails specifically for Core devices.')} 
              />
            </label>
            <input
              type="number"
              name="EXPIRY_EMAIL_CORE_THRESHOLD_DAYS"
              value={formValues.EXPIRY_EMAIL_CORE_THRESHOLD_DAYS}
              onChange={handleChange}
              className="notification-input"
            />
          </div>

          <div className="notification-form-group">
            <label className="notification-label">
              {t('admin.email.notification_settings.fields.core_keywords', 'Core Recognition Keywords')}
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.core_keywords')} 
                content={t('admin.email.notification_settings.fields.core_keywords_help', 'Keywords (comma-separated) used by the system to filter critical devices.')} 
              />
            </label>
            <textarea
              name="EXPIRY_EMAIL_CORE_KEYWORDS"
              value={formValues.EXPIRY_EMAIL_CORE_KEYWORDS}
              onChange={handleChange}
              className="notification-textarea"
              placeholder="core center, firewall, server..."
            />
            <span className="notification-input-hint">{t('admin.email.notification_settings.fields.comma_separated', 'Separated by commas.')}</span>
          </div>
        </Card>

        {/* SECTION 4: SRL EXPORT */}
        <Card className="notification-card">
          <div className="notification-section-header">
            <FileText size={20} className="notification-section-icon" />
            <h3 className="notification-section-title">{t('admin.email.notification_settings.sections.srl_export', 'SRL Export Configuration')}</h3>
          </div>

          <div className="notification-form-group">
            <label className="notification-label">
              {t('admin.email.notification_settings.fields.dept_code', 'Department Code (FileName)')}
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.dept_code')} 
                content={t('admin.email.notification_settings.fields.dept_code_help', 'Abbreviation of the unit owning the data in the export filename.')} 
              />
            </label>
            <input
              type="text"
              name="SRL_EXPORT_DEPARTMENT_CODE"
              value={formValues.SRL_EXPORT_DEPARTMENT_CODE}
              onChange={handleChange}
              className="notification-input"
            />
          </div>

          <div className="notification-form-group">
            <label className="notification-label">
              {t('admin.email.notification_settings.fields.doc_type', 'Document Type Code')}
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.doc_type')} 
                content={t('admin.email.notification_settings.fields.doc_type_help', 'Second component in filename (Ex: LIST, INV, DOC).')} 
              />
            </label>
            <input
              type="text"
              name="SRL_EXPORT_DOC_TYPE_CODE"
              value={formValues.SRL_EXPORT_DOC_TYPE_CODE}
              onChange={handleChange}
              className="notification-input"
            />
          </div>

          <div className="notification-form-group">
            <label className="notification-label">
              {t('admin.email.notification_settings.fields.spec_name', 'Specific Identification Name')}
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.spec_name')} 
                content={t('admin.email.notification_settings.fields.spec_name_help', 'Mnemonic name for data type (Ex: ThietBiAIT).')} 
              />
            </label>
            <input
              type="text"
              name="SRL_EXPORT_SPECIFIC_NAME"
              value={formValues.SRL_EXPORT_SPECIFIC_NAME}
              onChange={handleChange}
              className="notification-input"
            />
          </div>

          <div className="notification-form-group">
            <label className="notification-label">
              {t('admin.email.notification_settings.fields.base_version', 'Initial Version (Daily reset)')}
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.base_version')} 
                content={t('admin.email.notification_settings.fields.base_version_help', 'Format x.y (e.g., 0.1 or 1.1). Version resets to this value each new day.')} 
              />
            </label>
            <input
              type="text"
              name="SRL_EXPORT_BASE_VERSION"
              value={formValues.SRL_EXPORT_BASE_VERSION}
              onChange={handleChange}
              className="notification-input"
              placeholder="0.1"
            />
          </div>
          <span className="notification-input-hint">{t('admin.email.notification_settings.fields.srl_format', 'Format: DEPT-CODE-SPEC-Version-Date.xlsx')}</span>
        </Card>

        {/* SECTION 5: PERFORMANCE */}
        <Card className="notification-settings-full notification-card">
          <div className="notification-section-header">
            <Zap size={20} className="notification-section-icon" />
            <h3 className="notification-section-title">{t('admin.email.notification_settings.sections.limits', 'Limits & Performance')}</h3>
          </div>
          
          <div className="notification-form-grid-3">
              <div className="notification-form-group">
                <label className="notification-label">
                  {t('admin.email.notification_settings.fields.retry_delay', 'Retry Scan Delay (minutes)')}
                  <TooltipHelp 
                    title={t('admin.email.notification_settings.fields.retry_delay')} 
                    content={t('admin.email.notification_settings.fields.retry_delay_help', 'Idle time between scheduler database scan iterations.')} 
                  />
                </label>
               <input type="number" name="EXPIRY_EMAIL_RETRY_DELAY_MINUTES" value={formValues.EXPIRY_EMAIL_RETRY_DELAY_MINUTES} onChange={handleChange} className="notification-input" />
             </div>
              <div className="notification-form-group">
                <label className="notification-label">
                  {t('admin.email.notification_settings.fields.batch_limit', 'Batch Scan Limit')}
                  <TooltipHelp 
                    title={t('admin.email.notification_settings.fields.batch_limit')} 
                    content={t('admin.email.notification_settings.fields.batch_limit_help', 'Maximum records per scan to prevent server load issues.')} 
                  />
                </label>
               <input type="number" name="EXPIRY_EMAIL_BATCH_LIMIT" value={formValues.EXPIRY_EMAIL_BATCH_LIMIT} onChange={handleChange} className="notification-input" />
             </div>
              <div className="notification-form-group">
                <label className="notification-label">
                  {t('admin.email.notification_settings.fields.debounce', 'Debounce Time (seconds)')}
                  <TooltipHelp 
                    title={t('admin.email.notification_settings.fields.debounce')} 
                    content={t('admin.email.notification_settings.fields.debounce_help', 'Minimum interval between two identical auto-emails.')} 
                  />
                </label>
               <input type="number" name="EXPIRY_EMAIL_DEBOUNCE_SECONDS" value={formValues.EXPIRY_EMAIL_DEBOUNCE_SECONDS} onChange={handleChange} className="notification-input" />
             </div>
          </div>

          <div className="notification-form-group" style={{ marginTop: 12 }}>
            <label className="notification-switch-group">
              <input
                type="checkbox"
                name="EXPIRY_EMAIL_IMMEDIATE_MILESTONES"
                checked={formValues.EXPIRY_EMAIL_IMMEDIATE_MILESTONES}
                onChange={handleChange}
              />
              <span className="notification-switch-label">
                {t('admin.email.notification_settings.fields.immediate_milestones', 'Send immediately upon hitting 180/90/30/7/0')}
              </span>
              <TooltipHelp
                title={t('admin.email.notification_settings.fields.immediate_milestones', 'Send immediately upon hitting 180/90/30/7/0')}
                content={t('admin.email.notification_settings.fields.immediate_milestones_help', 'If enabled, the system sends notifications immediately when a device hits a specific milestone, without waiting for the daily digest.')}
              />
            </label>
          </div>

          <div className="notification-form-grid-3">
             <div className="notification-form-group">
               <label className="notification-label">
                {t('admin.email.notification_settings.fields.manual_cooldown', 'Manual Cooldown (seconds)')}
                <TooltipHelp 
                  title={t('admin.email.notification_settings.fields.manual_cooldown')} 
                  content={t('admin.email.notification_settings.fields.manual_cooldown_help', 'Mandatory wait time between manual sends to the same email address.')} 
                />
               </label>
               <input type="number" name="EXPIRY_EMAIL_MANUAL_COOLDOWN_SECONDS" value={formValues.EXPIRY_EMAIL_MANUAL_COOLDOWN_SECONDS} onChange={handleChange} className="notification-input" />
             </div>
             <div className="notification-form-group">
               <label className="notification-label">
                {t('admin.email.notification_settings.fields.manual_max_recips', 'Max Recipients per Manual Send')}
                <TooltipHelp 
                  title={t('admin.email.notification_settings.fields.manual_max_recips')} 
                  content={t('admin.email.notification_settings.fields.manual_max_recips_help', 'Maximum number of email addresses allowed per manual request.')} 
                />
               </label>
               <input type="number" name="EXPIRY_EMAIL_MANUAL_MAX_RECIPIENTS_PER_REQUEST" value={formValues.EXPIRY_EMAIL_MANUAL_MAX_RECIPIENTS_PER_REQUEST} onChange={handleChange} className="notification-input" />
             </div>
             <div className="notification-form-group">
               <label className="notification-label">
                {t('admin.email.notification_settings.fields.manual_throttle', 'User Action Throttle (seconds)')}
                <TooltipHelp 
                  title={t('admin.email.notification_settings.fields.manual_throttle')} 
                  content={t('admin.email.notification_settings.fields.manual_throttle_help', 'Minimum interval between send actions for the same Admin account.')} 
                />
               </label>
               <input type="number" name="EXPIRY_EMAIL_MANUAL_ACTOR_THROTTLE_SECONDS" value={formValues.EXPIRY_EMAIL_MANUAL_ACTOR_THROTTLE_SECONDS} onChange={handleChange} className="notification-input" />
             </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default NotificationSettings;
