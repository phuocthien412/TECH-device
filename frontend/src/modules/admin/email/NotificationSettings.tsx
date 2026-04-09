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
      const response: any = await axiosClient.post('/admin/configs/bulk', configKeys);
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

  useEffect(() => {
    fetchConfigs();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target as HTMLInputElement;
    let newValue: any = value;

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
      const response: any = await axiosClient.put('/admin/configs/bulk', formValues);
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
            {t('admin.email.notification_settings.title', 'Cấu hình Thông báo')}
            
            <TooltipHelp 
              size={20}
              title={t('admin.email.notification_settings.guide.title', 'Hướng dẫn cấu hình')} 
              content={`
                <div class="notification-guide-item">
                  <strong>${t('admin.email.notification_settings.guide.auto_label', 'Thông báo tự động')}</strong>
                  ${t('admin.email.notification_settings.guide.auto_desc', 'Bật/tắt gửi email báo cáo hàng ngày/tuần/tháng.')}
                </div>
                <div class="notification-guide-item">
                  <strong>${t('admin.email.notification_settings.guide.recipients_label', 'Email nhận mặc định')}</strong>
                  ${t('admin.email.notification_settings.guide.recipients_desc', 'Danh sách email nhận tin dự phòng. Cách nhau bởi dấu phẩy.')}
                </div>
                <div class="notification-guide-item">
                  <strong>${t('admin.email.notification_settings.guide.schedule_label', 'Múi giờ & Lịch gửi')}</strong>
                  ${t('admin.email.notification_settings.guide.schedule_desc', 'Giờ chạy scheduler (UTC). VD: 1h UTC là 8h sáng Việt Nam.')}
                </div>
                <div class="notification-guide-item">
                  <strong>${t('admin.email.notification_settings.guide.keywords_label', 'Từ khóa Core')}</strong>
                  ${t('admin.email.notification_settings.guide.keywords_desc', 'Hệ thống dùng từ khóa để ưu tiên cảnh báo thiết bị quan trọng.')}
                </div>
                <div class="notification-guide-item">
                  <strong>${t('admin.email.notification_settings.guide.srl_label', 'Cấu hình SRL')}</strong>
                  ${t('admin.email.notification_settings.guide.srl_desc', 'Tùy chỉnh quy tắc đặt tên cho tệp Excel đính kèm.')}
                </div>
              `}
            />
          </h2>
          <p className="notification-settings-subtitle">
            {t('admin.email.notification_settings.subtitle', 'Thiết lập lịch gửi email tự động và các ngưỡng cảnh báo hết hạn.')}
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
            <h3 className="notification-section-title">{t('admin.email.notification_settings.sections.general', 'Cấu hình chung')}</h3>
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
                {t('admin.email.notification_settings.fields.enabled', 'Bật thông báo tự động')}
              </span>
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.enabled')} 
                content={t('admin.email.notification_settings.fields.enabled_help', 'Bật/tắt tác vụ gửi email tự động chạy ngầm theo lịch.')} 
              />
            </label>
        </div>

          <div className="notification-form-group">
            <label className="notification-label">
               <Users size={16} style={{display:'inline', marginRight: 8, verticalAlign: 'text-bottom'}}/>
               {t('admin.email.notification_settings.fields.recipients', 'Email nhận mặc định')}
               <TooltipHelp 
                title={t('admin.email.notification_settings.fields.recipients')} 
                content={t('admin.email.notification_settings.fields.recipients_help', 'Danh sách email nhận tin nếu danh sách tại mục Gửi mail bị trống.')} 
              />
            </label>
            <textarea
              name="EXPIRY_EMAIL_RECIPIENTS"
              value={formValues.EXPIRY_EMAIL_RECIPIENTS}
              onChange={handleChange}
              className="notification-textarea"
              placeholder="email1@domain.com, email2@domain.com"
            />
            <span className="notification-input-hint">Cách nhau bởi dấu phẩy.</span>
          </div>

          <div className="notification-form-group">
            <label className="notification-label">
              {t('admin.email.notification_settings.fields.timezone', 'Múi giờ')}
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.timezone')} 
                content={t('admin.email.notification_settings.fields.timezone_help', 'Quyết định cách tính giờ Scheduler chạy (nên chọn Asia/Bangkok cho VN).')} 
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
            <h3 className="notification-section-title">{t('admin.email.notification_settings.sections.schedule', 'Lịch gửi (UTC)')}</h3>
          </div>

          <div className="notification-form-group">
             <label className="notification-label">
              {t('admin.email.notification_settings.fields.daily_hour', 'Giờ gửi hàng ngày')}
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.daily_hour')} 
                content={t('admin.email.notification_settings.fields.daily_hour_help', 'Giờ (0-23 UTC) hệ thống gửi digest tổng hợp mốc 180, 90, 30, 7 ngày.')} 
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
                {t('admin.email.notification_settings.fields.weekly_day', 'Ngày gửi hàng tuần')}
                <TooltipHelp 
                  title={t('admin.email.notification_settings.fields.weekly_day')} 
                  content={t('admin.email.notification_settings.fields.weekly_day_help', 'Ngày trong tuần để gửi báo cáo chuyên sâu (0 = Thứ Hai).')} 
                />
              </label>
              <select
                name="EXPIRY_EMAIL_WEEKLY_DAY"
                value={formValues.EXPIRY_EMAIL_WEEKLY_DAY}
                onChange={handleChange}
                className="notification-select"
              >
                <option value={0}>Thứ Hai</option>
                <option value={1}>Thứ Ba</option>
                <option value={2}>Thứ Tư</option>
                <option value={3}>Thứ Năm</option>
                <option value={4}>Thứ Sáu</option>
                <option value={5}>Thứ Bảy</option>
                <option value={6}>Chủ Nhật</option>
              </select>
            </div>
            <div className="notification-form-group">
              <label className="notification-label">
                {t('admin.email.notification_settings.fields.weekly_hour', 'Giờ gửi hàng tuần')}
                <TooltipHelp 
                  title={t('admin.email.notification_settings.fields.weekly_hour')} 
                  content={t('admin.email.notification_settings.fields.weekly_hour_help', 'Giờ chạy báo cáo tuần (UTC).')} 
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
                {t('admin.email.notification_settings.fields.monthly_day', 'Ngày gửi hàng tháng')}
                <TooltipHelp 
                  title={t('admin.email.notification_settings.fields.monthly_day')} 
                  content={t('admin.email.notification_settings.fields.monthly_day_help', 'Ngày trong tháng (1-31) để gửi báo cáo tổng hợp tháng.')} 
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
                {t('admin.email.notification_settings.fields.monthly_hour', 'Giờ gửi hàng tháng')}
                <TooltipHelp 
                  title={t('admin.email.notification_settings.fields.monthly_hour')} 
                  content={t('admin.email.notification_settings.fields.monthly_hour_help', 'Giờ chạy báo cáo tháng (UTC).')} 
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
            <h3 className="notification-section-title">{t('admin.email.notification_settings.sections.thresholds', 'Ngưỡng & Từ khóa')}</h3>
          </div>

          <div className="notification-form-group">
            <label className="notification-label">
              {t('admin.email.notification_settings.fields.lookahead_days', 'Số ngày theo dõi tối đa')}
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.lookahead_days')} 
                content={t('admin.email.notification_settings.fields.lookahead_days_help', 'Bỏ qua các thiết bị có hạn xa hơn con số này (mặc định 180 ngày).')} 
              />
            </label>
            <input
              type="number"
              name="EXPIRY_EMAIL_LOOKAHEAD_DAYS"
              value={formValues.EXPIRY_EMAIL_LOOKAHEAD_DAYS}
              onChange={handleChange}
              className="notification-input"
            />
            <span className="notification-input-hint">Mặc định: 180 ngày.</span>
          </div>

          <div className="notification-form-group">
            <label className="notification-label">
              {t('admin.email.notification_settings.fields.core_threshold_days', 'Ngưỡng nhắc thiết bị Core (ngày)')}
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.core_threshold_days')} 
                content={t('admin.email.notification_settings.fields.core_threshold_days_help', 'Thời điểm bắt đầu gửi email nhắc hàng tuần dành riêng cho thiết bị Core.')} 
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
              {t('admin.email.notification_settings.fields.core_keywords', 'Từ khóa nhận diện Core')}
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.core_keywords')} 
                content={t('admin.email.notification_settings.fields.core_keywords_help', 'Các từ khóa (ngăn cách bởi dấu phẩy) để hệ thống tự lọc thiết bị quan trọng.')} 
              />
            </label>
            <textarea
              name="EXPIRY_EMAIL_CORE_KEYWORDS"
              value={formValues.EXPIRY_EMAIL_CORE_KEYWORDS}
              onChange={handleChange}
              className="notification-textarea"
              placeholder="core center, firewall, server..."
            />
            <span className="notification-input-hint">Cách nhau bởi dấu phẩy.</span>
          </div>
        </Card>

        {/* SECTION 4: SRL EXPORT */}
        <Card className="notification-card">
          <div className="notification-section-header">
            <FileText size={20} className="notification-section-icon" />
            <h3 className="notification-section-title">{t('admin.email.notification_settings.sections.srl_export', 'Cấu hình Xuất SRL')}</h3>
          </div>

          <div className="notification-form-group">
            <label className="notification-label">
              {t('admin.email.notification_settings.fields.dept_code', 'Mã phòng ban (FileName)')}
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.dept_code')} 
                content={t('admin.email.notification_settings.fields.dept_code_help', 'Mã viết tắt của đơn vị sở hữu dữ liệu trong tên file export.')} 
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
              {t('admin.email.notification_settings.fields.doc_type', 'Mã loại tài liệu')}
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.doc_type')} 
                content={t('admin.email.notification_settings.fields.doc_type_help', 'Thành phần thứ 2 trong tên file (VD: LIST, INV, DOC).')} 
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
              {t('admin.email.notification_settings.fields.spec_name', 'Tên định danh')}
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.spec_name')} 
                content={t('admin.email.notification_settings.fields.spec_name_help', 'Tên gợi nhớ cho loại dữ liệu (VD: ThietBiAIT).')} 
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
              {t('admin.email.notification_settings.fields.base_version', 'Version bắt đầu mỗi ngày')}
              <TooltipHelp 
                title={t('admin.email.notification_settings.fields.base_version')} 
                content={t('admin.email.notification_settings.fields.base_version_help', 'Định dạng x.y (ví dụ 0.1 hoặc 1.1). Qua ngày mới, version sẽ reset về giá trị này.')} 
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
          <span className="notification-input-hint">Cấu trúc: DEPT-CODE-SPEC-Version-Date.xlsx</span>
        </Card>

        {/* SECTION 5: PERFORMANCE */}
        <Card className="notification-settings-full notification-card">
          <div className="notification-section-header">
            <Zap size={20} className="notification-section-icon" />
            <h3 className="notification-section-title">{t('admin.email.notification_settings.sections.limits', 'Giới hạn & Hiệu năng')}</h3>
          </div>
          
          <div className="notification-form-grid-3">
              <div className="notification-form-group">
                <label className="notification-label">
                  {t('admin.email.notification_settings.fields.retry_delay', 'Độ trễ quét lại (phút)')}
                  <TooltipHelp 
                    title={t('admin.email.notification_settings.fields.retry_delay')} 
                    content={t('admin.email.notification_settings.fields.retry_delay_help', 'Thời gian nghỉ giữa các lần scheduler quét kiểm tra cơ sở dữ liệu.')} 
                  />
                </label>
               <input type="number" name="EXPIRY_EMAIL_RETRY_DELAY_MINUTES" value={formValues.EXPIRY_EMAIL_RETRY_DELAY_MINUTES} onChange={handleChange} className="notification-input" />
             </div>
              <div className="notification-form-group">
                <label className="notification-label">
                  {t('admin.email.notification_settings.fields.batch_limit', 'Giới hạn mỗi đợt quét')}
                  <TooltipHelp 
                    title={t('admin.email.notification_settings.fields.batch_limit')} 
                    content={t('admin.email.notification_settings.fields.batch_limit_help', 'Số lượng bản ghi tối đa lấy ra từ DB trong 1 lần quét để tránh treo server.')} 
                  />
                </label>
               <input type="number" name="EXPIRY_EMAIL_BATCH_LIMIT" value={formValues.EXPIRY_EMAIL_BATCH_LIMIT} onChange={handleChange} className="notification-input" />
             </div>
              <div className="notification-form-group">
                <label className="notification-label">
                  {t('admin.email.notification_settings.fields.debounce', 'Thời gian debounce (giây)')}
                  <TooltipHelp 
                    title={t('admin.email.notification_settings.fields.debounce')} 
                    content={t('admin.email.notification_settings.fields.debounce_help', 'Khoảng thời gian tối thiểu giữa 2 lần gửi mail tự động cùng 1 nội dung.')} 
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
                {t('admin.email.notification_settings.fields.immediate_milestones', 'Gửi ngay khi chạm mốc 180/90/30/7/0')}
              </span>
              <TooltipHelp
                title={t('admin.email.notification_settings.fields.immediate_milestones', 'Gửi ngay khi chạm mốc 180/90/30/7/0')}
                content={t('admin.email.notification_settings.fields.immediate_milestones_help', 'Nếu bật, hệ thống sẽ gửi ngay khi có thiết bị chạm đúng mốc 180, 90, 30, 7 hoặc 0 ngày, không cần chờ tới giờ gửi daily.')}
              />
            </label>
          </div>

          <div className="notification-form-grid-3">
             <div className="notification-form-group">
               <label className="notification-label">
                {t('admin.email.notification_settings.fields.manual_cooldown', 'Thời gian chờ manual (giây)')}
                <TooltipHelp 
                  title={t('admin.email.notification_settings.fields.manual_cooldown')} 
                  content={t('admin.email.notification_settings.fields.manual_cooldown_help', 'Khoảng nghỉ bắt buộc giữa 2 lần bấm nút gửi mail thủ công của cùng 1 email nhận.')} 
                />
               </label>
               <input type="number" name="EXPIRY_EMAIL_MANUAL_COOLDOWN_SECONDS" value={formValues.EXPIRY_EMAIL_MANUAL_COOLDOWN_SECONDS} onChange={handleChange} className="notification-input" />
             </div>
             <div className="notification-form-group">
               <label className="notification-label">
                {t('admin.email.notification_settings.fields.manual_max_recips', 'Tối đa recipient/lần gửi tay')}
                <TooltipHelp 
                  title={t('admin.email.notification_settings.fields.manual_max_recips')} 
                  content={t('admin.email.notification_settings.fields.manual_max_recips_help', 'Số lượng địa chỉ email tối đa được phép gửi trong 1 yêu cầu gửi tay.')} 
                />
               </label>
               <input type="number" name="EXPIRY_EMAIL_MANUAL_MAX_RECIPIENTS_PER_REQUEST" value={formValues.EXPIRY_EMAIL_MANUAL_MAX_RECIPIENTS_PER_REQUEST} onChange={handleChange} className="notification-input" />
             </div>
             <div className="notification-form-group">
               <label className="notification-label">
                {t('admin.email.notification_settings.fields.manual_throttle', 'Throttle mỗi người dùng (giây)')}
                <TooltipHelp 
                  title={t('admin.email.notification_settings.fields.manual_throttle')} 
                  content={t('admin.email.notification_settings.fields.manual_throttle_help', 'Thời gian giãn cách tối thiểu giữa 2 lần bấm nút gửi của cùng 1 tài khoản Admin.')} 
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
