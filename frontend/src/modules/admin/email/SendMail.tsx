import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit2, MailPlus, RefreshCw, Save, Send, Trash2, Info, Plus, Users, AlertCircle } from 'lucide-react';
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

type SendResult = {
  success: boolean;
  sent: number;
  skipped: boolean;
  reason?: string;
};

type SavedRecipientItem = {
  id?: string;
  email: string;
  created_at?: string;
  updated_at?: string;
  last_sent_at?: string;
  send_count: number;
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;

const normalizeEmail = (value: string): string => value.trim().toLowerCase();

const formatTimestamp = (value?: string): string => {
  if (!value) return '-';
  try {
    return new Date(value).toLocaleString('vi-VN');
  } catch {
    return value;
  }
};

const SendMail: React.FC = () => {
  const { t } = useTranslation();
  const { notify } = useNotify();

  const [gmailInput, setGmailInput] = useState('');
  const [savedRecipients, setSavedRecipients] = useState<SavedRecipientItem[]>([]);
  const [editingRecipient, setEditingRecipient] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [loadingRecipients, setLoadingRecipients] = useState(false);
  const [result, setResult] = useState<SendResult | null>(null);

  const validInputEmail = useMemo(() => normalizeEmail(gmailInput), [gmailInput]);
  const isInputValid = EMAIL_REGEX.test(validInputEmail);

  const loadRecipients = useCallback(async (): Promise<void> => {
    try {
      setLoadingRecipients(true);
      const response = (await axiosClient.get<ApiResponse<SavedRecipientItem[]>>('/admin/email-recipients')) as unknown as ApiResponse<SavedRecipientItem[]>;
      const rows = Array.isArray(response.data) ? response.data : [];
      setSavedRecipients(
        rows
          .map((item) => ({
            ...item,
            email: normalizeEmail(item.email),
            send_count: Number(item.send_count || 0),
          }))
          .filter((item) => EMAIL_REGEX.test(item.email))
      );
    } catch (error) {
      console.error('Failed to load saved recipients:', error);
      const message = axios.isAxiosError(error)
        ? (error.response?.data as ApiErrorResponse)?.detail || t('admin.email.saved.load_error', 'Không thể tải danh sách email đã lưu')
        : t('admin.email.saved.load_error', 'Không thể tải danh sách email đã lưu');
      notify('error', t('common.error'), message);
    } finally {
      setLoadingRecipients(false);
    }
  }, [notify, t]);

  useEffect(() => {
    void loadRecipients();
  }, [loadRecipients]);

  const handleAddOrUpdateRecipient = async (): Promise<void> => {
    if (!validInputEmail) {
      notify('error', t('common.error'), t('admin.email.saved.invalid', 'Vui lòng nhập Gmail hợp lệ'));
      return;
    }

    try {
      const response = (await axiosClient.post<ApiResponse<SavedRecipientItem>>('/admin/email-recipients', {
        email: validInputEmail,
      })) as unknown as ApiResponse<SavedRecipientItem>;

      if (response.success) {
        await loadRecipients();
        setEditingRecipient(null);
        setGmailInput('');
        notify('success', t('common.success'), t('admin.email.saved.save_success', 'Đã lưu Gmail vào danh sách'));
      }
    } catch (error) {
      const message = axios.isAxiosError(error)
        ? (error.response?.data as ApiErrorResponse)?.detail || t('admin.email.saved.save_error', 'Không thể lưu Gmail')
        : t('admin.email.saved.save_error', 'Không thể lưu Gmail');
      notify('error', t('common.error'), message);
    }
  };

  const handleEditRecipient = (email: string): void => {
    setEditingRecipient(email);
    setGmailInput(email);
  };

  const handleDeleteRecipient = async (email: string): Promise<void> => {
    try {
      await axiosClient.delete(`/admin/email-recipients/${encodeURIComponent(email)}`);
      await loadRecipients();
      if (editingRecipient === email) {
        setEditingRecipient(null);
        setGmailInput('');
      }
      notify('success', t('common.success'), t('admin.email.saved.delete_success', 'Đã xóa Gmail khỏi danh sách'));
    } catch (error) {
      const message = axios.isAxiosError(error)
        ? (error.response?.data as ApiErrorResponse)?.detail || t('admin.email.saved.delete_error', 'Không thể xóa Gmail')
        : t('admin.email.saved.delete_error', 'Không thể xóa Gmail');
      notify('error', t('common.error'), message);
    }
  };

  const handleCancelEdit = (): void => {
    setEditingRecipient(null);
    setGmailInput('');
  };

  const handleSend = async (): Promise<void> => {
    if (!savedRecipients.length) {
      notify('error', t('common.error'), t('admin.email.send.empty', 'Vui lòng thêm ít nhất 1 Gmail'));
      return;
    }

    try {
      setSending(true);
      setResult(null);
      const recipients = savedRecipients.map((item) => item.email);
      const response = (await axiosClient.post<ApiResponse<SendResult>>('/admin/expiry-email/send', {
        recipients,
      })) as unknown as ApiResponse<SendResult>;

      setResult(response.data);
      await loadRecipients();
      if (response.data.success) {
        notify('success', t('common.success'), t('admin.email.send.success', 'Gửi email thông báo thành công'));
      } else {
        notify(
          'error',
          t('common.error'),
          response.data.reason || t('admin.email.send.skipped', 'Hệ thống đã bỏ qua gửi email')
        );
      }
    } catch (error) {
      const message = axios.isAxiosError(error)
        ? (error.response?.data as ApiErrorResponse)?.detail || t('admin.email.send.error', 'Gửi email thất bại')
        : t('admin.email.send.error', 'Gửi email thất bại');
      notify('error', t('common.error'), message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="email-send-page">
      <div className="email-send-header">
        <h2 className="email-send-title">
          <MailPlus size={24} />
          {t('admin.email.send.title', 'Gửi mail thông báo thiết bị')}
        </h2>
        <p className="email-send-subtitle">
          {t(
            'admin.email.send.subtitle',
            'Nhập Gmail, lưu lại danh sách nhận và gửi ngay digest thiết bị sắp hết hạn từ hệ thống.'
          )}
        </p>
      </div>

      <Card title={t('admin.email.send.recipient_card', 'Danh sách Gmail đã lưu')} className="email-send-card">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '20px', marginBottom: '28px' }}>
          <div style={{ width: '100%' }}>
            <input
              type="email"
              className="email-send-input"
              style={{ width: '100%', display: 'block', boxSizing: 'border-box' }}
              placeholder={t('admin.email.send.placeholder', 'a@example.com')}
              value={gmailInput}
              onChange={(event) => setGmailInput(event.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', width: '100%' }}>
            <Button
              variant="primary"
              icon={editingRecipient !== null ? <Save size={16} /> : <Plus size={16} />}
              onClick={handleAddOrUpdateRecipient}
              disabled={!isInputValid}
            >
              {editingRecipient !== null ? t('common.save', 'Lưu') : t('common.add', 'Thêm mới')}
            </Button>
            
            {editingRecipient !== null && (
              <Button variant="outline" onClick={handleCancelEdit} disabled={sending}>
                {t('common.cancel', 'Hủy')}
              </Button>
            )}
          </div>
        </div>

        <div className="email-send-meta">
          <div className="email-send-meta-item total">
            <div className="email-send-meta-icon">
              <Users size={20} />
            </div>
            <div className="email-send-meta-content">
              <span className="email-send-meta-label">{t('admin.email.send.total', 'Tổng Gmail đã lưu')}</span>
              <strong className="email-send-meta-value">{savedRecipients.length}</strong>
            </div>
          </div>
          <div className="email-send-meta-item invalid">
            <div className="email-send-meta-icon">
              <AlertCircle size={20} />
            </div>
            <div className="email-send-meta-content">
              <span className="email-send-meta-label">{t('admin.email.send.invalid_count', 'Email không hợp lệ')}</span>
              <strong className="email-send-meta-value">{gmailInput && !isInputValid ? 1 : 0}</strong>
            </div>
          </div>
        </div>

        {gmailInput && !isInputValid && (
          <div className="email-send-warning">
            <Info size={16} />
            <span>{t('admin.email.saved.invalid', 'Vui lòng nhập Gmail hợp lệ trước khi thêm')}</span>
          </div>
        )}

        <div className="email-send-saved-list">
          {loadingRecipients ? (
            <div className="email-history-loading">
              <Spinner size={28} label={t('common.loading', 'Đang tải...')} />
            </div>
          ) : savedRecipients.length === 0 ? (
            <div className="email-send-empty-state">
              {t('admin.email.saved.empty', 'Chưa có Gmail nào được lưu')}
            </div>
          ) : (
            savedRecipients.map((item) => (
              <div key={item.email} className="email-send-saved-item">
                <div className="email-send-saved-main">
                  <div className="email-send-saved-email">{item.email}</div>
                  <div className="email-send-saved-meta">
                    <span className="email-send-saved-meta-item">
                      <span className="email-send-saved-meta-label">{t('admin.email.saved.send_count', 'Lần dùng')}:</span>
                      <span className="email-send-saved-meta-value">{item.send_count || 0}</span>
                    </span>
                    <span className="email-send-saved-meta-item">
                      <span className="email-send-saved-meta-label">{t('admin.email.saved.last_sent', 'Gửi cuối')}:</span>
                      <span className="email-send-saved-meta-value">{formatTimestamp(item.last_sent_at)}</span>
                    </span>
                  </div>
                </div>
                <div className="email-send-saved-actions">
                  <button type="button" className="email-send-icon-button" title={t('common.edit', 'Sửa')} onClick={() => handleEditRecipient(item.email)}>
                    <Edit2 size={16} />
                  </button>
                  <button type="button" className="email-send-icon-button danger" title={t('common.delete', 'Xóa')} onClick={() => handleDeleteRecipient(item.email)}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="email-send-actions">
          <Button
            variant="outline"
            icon={<RefreshCw size={16} />}
            onClick={() => {
              setGmailInput('');
              setEditingRecipient(null);
              setResult(null);
              void loadRecipients();
            }}
            disabled={sending}
          >
            {t('common.reset', 'Thiết lập lại')}
          </Button>

          <Button
            variant="primary"
            icon={<Send size={16} />}
            onClick={handleSend}
            loading={sending}
            disabled={!savedRecipients.length}
          >
            {t('admin.email.send.action', 'Gửi thông báo')}
          </Button>
        </div>
      </Card>

      {result && (
        <Card title={t('admin.email.send.result', 'Kết quả gửi')} className="email-send-card">
          <div className="email-send-result-row">
            <strong>{t('admin.email.send.sent', 'Đã gửi thành công')}:</strong>
            <span>{result.sent}</span>
          </div>
          <div className="email-send-result-row">
            <strong>{t('admin.email.send.skipped_state', 'Bỏ qua')}:</strong>
            <span>{result.skipped ? t('common.yes', 'Có') : t('common.no', 'Không')}</span>
          </div>
          {result.reason && <div className="email-send-result-reason">{result.reason}</div>}
        </Card>
      )}
    </div>
  );
};

export default SendMail;
