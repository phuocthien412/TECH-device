import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { History, RefreshCw, Mail, Globe, User, Clock, Layers, ArrowUpDown } from 'lucide-react';
import axios from 'axios';
import axiosClient from '../../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import Button from '../../../components/ui/Button';
import Card from '../../../components/ui/Card';
import Spinner from '../../../components/ui/Spinner';
import AppPagination from '../../../components/common/AppPagination';
import { useNotify } from '../../../hooks/useNotify';
import { formatToVietnamTime } from '../../../utils/timeZoneUtils';
import '../../../styles/admin/email/email-send.css';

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

type ActivityFilter = 'all' | 'expiry_email' | 'srl_export_email' | 'other';
type TimeSort = 'desc' | 'asc';

const renderRecipients = (emails: string[]) => {
  if (!emails || emails.length === 0) return '-';
  if (emails.length <= 2) return emails.join(', ');
  return `${emails.slice(0, 2).join(', ')} + ${emails.length - 2} more`;
};

const getActivityModule = (item: EmailHistoryItem): string => {
  return String(item.context?.module || '').trim().toLowerCase();
};

const getContextFlag = (value: unknown): boolean => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.toLowerCase() === 'true';
  return false;
};

const getActivityLabel = (item: EmailHistoryItem): string => {
  const module = getActivityModule(item);
  const forced = getContextFlag(item.context?.forced);
  const dataChangeTrigger = getContextFlag(item.context?.data_change_trigger);

  if (module === 'srl_export_email') {
    if (dataChangeTrigger) return 'SRL Export - New Import';
    if (forced) return 'SRL Export - Manual Send';
    return 'SRL Export - Scheduled';
  }

  if (module === 'expiry_email') {
    if (forced) return 'Expiry Email - Manual Send';
    return 'Expiry Email - Scheduled';
  }

  if (module === 'account_created') return 'Account Created';
  return module || 'Other';
};

const EmailHistory: React.FC = () => {
  const { t } = useTranslation();
  const { notify } = useNotify();
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [emailHistory, setEmailHistory] = useState<EmailHistoryItem[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all');
  const [timeSort, setTimeSort] = useState<TimeSort>('desc');

  const filteredHistory = useMemo(() => {
    if (activityFilter === 'all') return emailHistory;
    if (activityFilter === 'other') {
      return emailHistory.filter((item) => {
        const module = getActivityModule(item);
        return module !== 'expiry_email' && module !== 'srl_export_email';
      });
    }
    return emailHistory.filter((item) => getActivityModule(item) === activityFilter);
  }, [activityFilter, emailHistory]);

  const sortedHistory = useMemo(() => {
    const toEpoch = (value?: string): number => {
      if (!value) return 0;
      const ts = new Date(value).getTime();
      return Number.isNaN(ts) ? 0 : ts;
    };
    const sorted = [...filteredHistory].sort((a, b) => toEpoch(a.created_at) - toEpoch(b.created_at));
    return timeSort === 'desc' ? sorted.reverse() : sorted;
  }, [filteredHistory, timeSort]);

  const paginatedHistory = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedHistory.slice(start, start + pageSize);
  }, [currentPage, pageSize, sortedHistory]);

  const loadEmailHistory = useCallback(async (): Promise<void> => {
    try {
      setLoadingHistory(true);
      const response = (await axiosClient.get<ApiResponse<EmailHistoryItem[]>>('/admin/smtp-email-history', {
        params: { skip: 0, limit: 500 },
      })) as unknown as ApiResponse<EmailHistoryItem[]>;
      const historyRows = Array.isArray(response.data) ? response.data : [];
      setEmailHistory(historyRows);
      setCurrentPage(1);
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
        </div>

        <div className="email-history-controls">
          <label className="email-history-select-wrap">
            <span>{t('admin.email.history.module', 'Loại hoạt động')}:</span>
            <select
              className="email-history-select"
              value={activityFilter}
              onChange={(event) => {
                setActivityFilter(event.target.value as ActivityFilter);
                setCurrentPage(1);
              }}
            >
              <option value="all">{t('admin.email.history.filter_all', 'Tất cả')}</option>
              <option value="expiry_email">{t('admin.email.history.filter_expiry', 'Expiry Email')}</option>
              <option value="srl_export_email">{t('admin.email.history.filter_srl', 'SRL Export Email')}</option>
              <option value="other">{t('admin.email.history.filter_other', 'Khác')}</option>
            </select>
          </label>

          <div className="email-history-actions">
            <Button
              variant="outline"
              size="icon"
              icon={<RefreshCw size={16} />}
              onClick={loadEmailHistory}
              loading={loadingHistory}
              title={t('common.refresh', 'Làm mới')}
              aria-label={t('common.refresh', 'Làm mới')}
            />
            <Button
              variant="outline"
              size="icon"
              icon={<ArrowUpDown size={16} />}
              onClick={() => {
                setTimeSort((prev) => (prev === 'desc' ? 'asc' : 'desc'));
                setCurrentPage(1);
              }}
              title={timeSort === 'desc'
                ? t('admin.email.history.sort_newest', 'Mới nhất')
                : t('admin.email.history.sort_oldest', 'Cũ nhất')}
              aria-label={timeSort === 'desc'
                ? t('admin.email.history.sort_newest', 'Mới nhất')
                : t('admin.email.history.sort_oldest', 'Cũ nhất')}
            />
          </div>
        </div>

        {loadingHistory ? (
          <div className="email-history-loading">
            <Spinner size={28} label={t('common.loading', 'Đang tải...')} />
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="email-send-empty-state">
            {t('admin.email.history.empty', 'Chưa có lịch sử gửi mail nào')}
          </div>
        ) : (
          <>
            <div className="email-history-list">
              {paginatedHistory.map((item) => {
                const isSent = item.status === 'sent';
                const moduleLabel = getActivityLabel(item);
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
                        <span><Clock size={14} /> {t('admin.email.history.time', 'Thời gian')}: {formatToVietnamTime(item.created_at)}</span>
                      </div>
                      {item.error && <div className="email-history-error">{item.error}</div>}
                    </div>
                  </div>
                );
              })}
            </div>
            <AppPagination
              current={currentPage}
              pageSize={pageSize}
              total={sortedHistory.length}
              pageSizeOptions={[10, 20, 50, 100]}
              onChange={(page, size) => {
                setCurrentPage(page);
                setPageSize(size || pageSize);
              }}
              showTotal={(total, range) => `${range[0]}-${range[1]} / ${total}`}
              size="default"
              align="right"
            />
          </>
        )}
      </Card>
    </div>
  );
};

export default EmailHistory;