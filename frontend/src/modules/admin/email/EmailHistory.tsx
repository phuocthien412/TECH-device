import React, { useCallback, useEffect, useState } from 'react';
import { History, RefreshCw, Mail, Globe, User, Clock, Layers } from 'lucide-react';
import axios from 'axios';
import axiosClient from '../../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import Button from '../../../components/ui/Button';
import Card from '../../../components/ui/Card';
import Spinner from '../../../components/ui/Spinner';
import { useNotify } from '../../../hooks/useNotify';
import '../../../styles/email-send.css';

type ApiErrorResponse = {
  detail?: string;
  message?: string;
};

type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T;
};

type EmailHistoryItem = {
  id?: string;
  mail_provider?: string;
  smtp_user?: string;
  from_email?: string;
  to_emails: string[];
  subject: string;
  status: 'sent' | 'failed';
  error?: string | null;
  context?: Record<string, unknown>;
  created_at?: string;
};

const formatTimestamp = (value?: string): string => {
  if (!value) return '-';
  try {
    return new Date(value).toLocaleString('vi-VN');
  } catch {
    return value;
  }
};

const renderRecipients = (emails: string[]) => {
  if (!emails || emails.length === 0) return '-';
  if (emails.length <= 2) return emails.join(', ');
  return `${emails.slice(0, 2).join(', ')} + ${emails.length - 2} more`;
};

const EmailHistory: React.FC = () => {
  const { t } = useTranslation();
  const { notify } = useNotify();
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [emailHistory, setEmailHistory] = useState<EmailHistoryItem[]>([]);

  const loadEmailHistory = useCallback(async (): Promise<void> => {
    try {
      setLoadingHistory(true);
      const response = (await axiosClient.get<ApiResponse<EmailHistoryItem[]>>('/admin/smtp-email-history')) as unknown as ApiResponse<EmailHistoryItem[]>;
      const historyRows = Array.isArray(response.data) ? response.data : [];
      setEmailHistory(historyRows.slice(0, 100));
    } catch (error) {
      console.error('Failed to load email history:', error);
      const message = axios.isAxiosError(error)
        ? (error.response?.data as ApiErrorResponse)?.detail || t('admin.email.history.load_error', 'Không thể tải lịch sử email')
        : t('admin.email.history.load_error', 'Không thể tải lịch sử email');
      notify('error', t('common.error'), message);
    } finally {
      setLoadingHistory(false);
    }
  }, [notify, t]);

  useEffect(() => {
    void loadEmailHistory();
  }, [loadEmailHistory]);

  return (
    <div className="email-send-page">
      <div className="email-send-header">
        <h2 className="email-send-title">
          <History size={24} />
          {t('admin.email.history.title', 'Lịch sử hoạt động gửi mail')}
        </h2>
        <p className="email-send-subtitle">
          {t('admin.email.history.subtitle', 'Các hoạt động liên quan tới SMTP, gửi digest và kiểm tra kết nối.')}
        </p>
      </div>

      <Card title={t('admin.email.history.title', 'Lịch sử hoạt động gửi mail')} className="email-send-card">
        <div className="email-history-toolbar">
          <span className="email-history-hint">
            {t('admin.email.history.hint', 'Xem tất cả hoạt động gửi mail, trạng thái và người nhận trong hệ thống.')}
          </span>
          <Button variant="outline" icon={<RefreshCw size={16} />} onClick={loadEmailHistory} loading={loadingHistory}>
            {t('common.refresh', 'Làm mới')}
          </Button>
        </div>

        {loadingHistory ? (
          <div className="email-history-loading">
            <Spinner size={28} label={t('common.loading', 'Đang tải...')} />
          </div>
        ) : emailHistory.length === 0 ? (
          <div className="email-send-empty-state">
            {t('admin.email.history.empty', 'Chưa có lịch sử gửi mail nào')}
          </div>
        ) : (
          <div className="email-history-list">
            {emailHistory.map((item) => {
              const isSent = item.status === 'sent';
              const moduleLabel = String(item.context?.module || item.subject || '-');
              return (
                <div key={item.id || `${item.subject}-${item.created_at}`} className={`email-history-item ${isSent ? 'is-sent' : 'is-failed'}`}>
                  <div className="email-history-main">
                    <div className="email-history-title-row">
                      <strong>{item.subject}</strong>
                      <span className={`email-history-badge ${isSent ? 'is-sent' : 'is-failed'}`}>
                        {isSent ? t('common.success', 'Thành công') : t('common.error', 'Thất bại')}
                      </span>
                    </div>
                    <div className="email-history-meta">
                      <span><Mail size={14} /> {t('admin.email.history.recipients', 'Người nhận')}: {renderRecipients(item.to_emails)}</span>
                      <span><Globe size={14} /> {t('admin.email.history.provider', 'Nhà cung cấp')}: {item.mail_provider || '-'}</span>
                      <span><User size={14} /> {t('admin.email.history.sender', 'Người gửi')}: {item.from_email || '-'}</span>
                      <span><Layers size={14} /> {t('admin.email.history.module', 'Loại hoạt động')}: {moduleLabel}</span>
                      <span><Clock size={14} /> {t('admin.email.history.time', 'Thời gian')}: {formatTimestamp(item.created_at)}</span>
                    </div>
                    {item.error && <div className="email-history-error">{item.error}</div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};

export default EmailHistory;