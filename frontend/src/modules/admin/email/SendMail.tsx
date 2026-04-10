import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit2, MailPlus, RefreshCw, Save, Send, Trash2, Info, Plus, Users, AlertCircle, FileSpreadsheet, ShieldAlert } from 'lucide-react';
import axios from 'axios';
import axiosClient from '../../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import Button from '../../../components/ui/Button';
import Card from '../../../components/ui/Card';
import Modal from '../../../components/ui/Modal';
import Spinner from '../../../components/ui/Spinner';
import { useConfirmPopup } from '../../../components/common/ConfirmPopup';
import { useNotify } from '../../../hooks/useNotify';
import { formatToVietnamTime, formatDuration } from '../../../utils/timeZoneUtils';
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

type SendResult = {
  success: boolean;
  sent: number;
  skipped: boolean;
  reason?: string;
  attempted?: number;
  accepted_recipients?: string[];
  blocked_recipients?: string[];
  blocked_cooldown_seconds?: Record<string, number>;
};

type SavedRecipientItem = {
  id?: string;
  email: string;
  recipient_group?: 'expiry' | 'srl';
  created_at?: string;
  updated_at?: string;
  last_sent_at?: string;
  send_count: number;
  can_send_now?: boolean;
  cooldown_remaining_seconds?: number;
};

type SendOption = 'expiry' | 'srl';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;

const normalizeEmail = (value: string): string => value.trim().toLowerCase();

const SendMail: React.FC = () => {
  const { t } = useTranslation();
  const { notify } = useNotify();
  const { confirm } = useConfirmPopup();

  const [gmailInput, setGmailInput] = useState('');
  const [editEmailOriginal, setEditEmailOriginal] = useState<string | null>(null);
  const [editEmailInput, setEditEmailInput] = useState('');
  const [showEditModal, setShowEditModal] = useState(false);
  const [sendOption, setSendOption] = useState<SendOption>('expiry');
  const [syncing, setSyncing] = useState(false);
  const [savedRecipients, setSavedRecipients] = useState<SavedRecipientItem[]>([]);
  const [sending, setSending] = useState(false);
  const [loadingRecipients, setLoadingRecipients] = useState(false);
  const [result, setResult] = useState<SendResult | null>(null);
  const hasInitialized = React.useRef(false);

  const validInputEmail = useMemo(() => normalizeEmail(gmailInput), [gmailInput]);
  const validEditEmail = useMemo(() => normalizeEmail(editEmailInput), [editEmailInput]);
  const isInputValid = EMAIL_REGEX.test(validInputEmail);
  const isEditInputValid = EMAIL_REGEX.test(validEditEmail);
  const sendableRecipients = useMemo(
    () => savedRecipients.filter((item) => Boolean(item.can_send_now !== false)).map((item) => item.email),
    [savedRecipients]
  );
  const blockedRecipients = useMemo(
    () => savedRecipients.filter((item) => item.can_send_now === false),
    [savedRecipients]
  );

  const optionMeta = useMemo(() => {
    if (sendOption === 'srl') {
      return {
        title: t('admin.email.send.type_srl', 'SRL Export'),
        subtitle: t(
          'admin.email.send.subtitle_srl',
          'Send SRL export file and manage specific Gmail list for SRL flow.'
        ),
      };
    }
    return {
      title: t('admin.email.send.type_expiry', 'Expiring Devices'),
      subtitle: t(
        'admin.email.send.subtitle_expiry',
        'Send expiring devices digest and manage specific Gmail list for expiry alerts.'
      ),
    };
  }, [sendOption, t]);

  const loadRecipients = useCallback(async (): Promise<void> => {
    try {
      setLoadingRecipients(true);
      const response = (await axiosClient.get<ApiResponse<SavedRecipientItem[]>>('/admin/email-recipients', {
        params: { group: sendOption },
      })) as unknown as ApiResponse<SavedRecipientItem[]>;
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
        ? (error.response?.data as ApiErrorResponse)?.detail || t('admin.email.saved.load_error', 'Failed to load saved recipients')
        : t('admin.email.saved.load_error', 'Failed to load saved recipients');
      notify('error', t('common.error'), message);
    } finally {
      setLoadingRecipients(false);
    }
  }, [notify, sendOption, t]);

  useEffect(() => {
    if (hasInitialized.current) return;
    hasInitialized.current = true;
    void loadRecipients();
  }, [loadRecipients]);

  const handleAddRecipient = async (): Promise<void> => {
    if (!validInputEmail) {
      notify('error', t('common.error'), t('admin.email.saved.invalid', 'Please enter a valid Gmail address'));
      return;
    }

    try {
      const response = (await axiosClient.post<ApiResponse<SavedRecipientItem>>('/admin/email-recipients', {
        email: validInputEmail,
        recipient_group: sendOption,
      })) as unknown as ApiResponse<SavedRecipientItem>;

      if (response.success) {
        await loadRecipients();
        setGmailInput('');
        notify('success', t('common.success'), t('admin.email.saved.save_success', 'Gmail saved to list'));
      }
    } catch (error) {
      const message = axios.isAxiosError(error)
        ? (error.response?.data as ApiErrorResponse)?.detail || t('admin.email.saved.save_error', 'Failed to save Gmail')
        : t('admin.email.saved.save_error', 'Failed to save Gmail');
      notify('error', t('common.error'), message);
    }
  };

  const handleEditRecipient = (email: string): void => {
    setEditEmailOriginal(email);
    setEditEmailInput(email);
    setShowEditModal(true);
  };

  const handleSaveEditedRecipient = async (): Promise<void> => {
    if (!editEmailOriginal) return;
    if (!isEditInputValid) {
      notify('error', t('common.error'), t('admin.email.saved.invalid', 'Please enter a valid Gmail address'));
      return;
    }

    try {
      await axiosClient.post('/admin/email-recipients', {
        email: validEditEmail,
        recipient_group: sendOption,
      });

      if (validEditEmail !== editEmailOriginal) {
        await axiosClient.delete(`/admin/email-recipients/${encodeURIComponent(editEmailOriginal)}`, {
          params: { group: sendOption },
        });
      }

      await loadRecipients();
      setEditEmailOriginal(null);
      setEditEmailInput('');
      setShowEditModal(false);
      notify('success', t('common.success'), t('admin.email.saved.save_success', 'Gmail saved to list'));
    } catch (error) {
      const message = axios.isAxiosError(error)
        ? (error.response?.data as ApiErrorResponse)?.detail || t('admin.email.saved.save_error', 'Failed to save Gmail')
        : t('admin.email.saved.save_error', 'Failed to save Gmail');
      notify('error', t('common.error'), message);
    }
  };

  const handleDeleteRecipient = async (email: string): Promise<void> => {
    confirm({
      title: t('common.confirm', 'Confirm'),
      content: t('admin.email.saved.delete_confirm', 'Are you sure you want to delete this email?'),
      okText: t('common.delete', 'Delete'),
      okType: 'danger',
      onConfirm: async () => {
        try {
          await axiosClient.delete(`/admin/email-recipients/${encodeURIComponent(email)}`, {
            params: { group: sendOption },
          });
          await loadRecipients();
          if (editEmailOriginal === email) {
            setEditEmailOriginal(null);
            setEditEmailInput('');
            setShowEditModal(false);
          }
          notify('success', t('common.success'), t('admin.email.saved.delete_success', 'Gmail removed from list'));
        } catch (error) {
          const message = axios.isAxiosError(error)
            ? (error.response?.data as ApiErrorResponse)?.detail || t('admin.email.saved.delete_error', 'Failed to delete Gmail')
            : t('admin.email.saved.delete_error', 'Failed to delete Gmail');
          notify('error', t('common.error'), message);
          throw error;
        }
      },
    });
  };

  const handleCancelEdit = (): void => {
    setEditEmailOriginal(null);
    setEditEmailInput('');
    setShowEditModal(false);
  };
  
  const handleSyncWithDefaults = async (): Promise<void> => {
    try {
      setSyncing(true);
      const configKey = sendOption === 'srl' ? 'EXPIRY_EMAIL_RECIPIENTS' : 'EXPIRY_EMAIL_RECIPIENTS'; 
      // Note: both use same for now, or srl uses different? 
      // Actually srl usually uses different if we have srl recipients config, but currently we only have EXPIRY_EMAIL_RECIPIENTS in our new settings.
      
      const response = (await axiosClient.get<ApiResponse<{ key: string, value: string }>>(`/admin/configs/${configKey}`)) as unknown as ApiResponse<{ key: string, value: string }>;
      
      if (!response.data.value) {
        notify('info', t('common.info', 'Information'), t('admin.email.send.sync_empty_config', 'Default configuration is empty'));
        return;
      }

      const defaultEmails = response.data.value
        .split(',')
        .map(e => e.trim().toLowerCase())
        .filter(e => EMAIL_REGEX.test(e));
      
      if (defaultEmails.length === 0) {
        notify('info', t('common.info'), t('admin.email.send.sync_empty_config', 'Default configuration contains no valid emails'));
        return;
      }

      const existingEmails = new Set(savedRecipients.map(r => r.email));
      const newEmails = defaultEmails.filter(e => !existingEmails.has(e));

      if (newEmails.length === 0) {
        notify('info', t('common.info'), t('admin.email.send.sync_no_new', 'All default emails are already in the list'));
        return;
      }

      let count = 0;
      for (const email of newEmails) {
        try {
          await axiosClient.post('/admin/email-recipients', {
            email,
            recipient_group: sendOption,
          });
          count++;
        } catch (e) {
          console.error('Failed to sync individual email:', email, e);
        }
      }

      await loadRecipients();
      notify('success', t('common.success'), t('admin.email.send.sync_success', 'Synced {{count}} emails from default configuration', { count }));
    } catch (error) {
      console.error('Sync failed:', error);
      notify('error', t('common.error'), t('admin.email.send.sync_failed', 'Sync failed'));
    } finally {
      setSyncing(false);
    }
  };

  const executeSend = async (): Promise<void> => {
    if (!savedRecipients.length) {
      notify('error', t('common.error'), t('admin.email.send.empty', 'Please add at least 1 Gmail address'));
      return;
    }
    if (!sendableRecipients.length) {
      notify('error', t('common.error'), t('admin.email.send.cooldown_all', 'All emails are in 1-hour cooldown'));
      return;
    }

    try {
      setSending(true);
      setResult(null);
      const response = (await axiosClient.post<ApiResponse<SendResult>>('/admin/expiry-email/send', {
        recipients: savedRecipients.map((item) => item.email),
        send_type: sendOption,
      })) as unknown as ApiResponse<SendResult>;
      setResult(response.data);
      await loadRecipients();
      if (response.data.success) {
        notify('success', t('common.success'), t('admin.email.send.success', 'Notification email sent successfully'));
      } else {
        notify(
          'error',
          t('common.error'),
          response.data.reason || t('admin.email.send.skipped', 'System skipped sending email')
        );
      }
    } catch (error) {
      const message = axios.isAxiosError(error)
        ? (error.response?.data as ApiErrorResponse)?.detail || t('admin.email.send.error', 'Failed to send email')
        : t('admin.email.send.error', 'Failed to send email');
      notify('error', t('common.error'), message);
    } finally {
      setSending(false);
    }
  };

  const handleSend = async (): Promise<void> => {
    confirm({
      title: t('common.confirm', 'Confirm'),
      content: t(
        'admin.email.send.confirm',
        'Are you sure you want to send notifications? Emails in cooldown will be skipped.'
      ),
      okText: t('admin.email.send.action', 'Send Notification'),
      onConfirm: () => {
        setSending(true);
        void executeSend();
      },
    });
  };

  return (
    <div className="email-send-page">
      <div className="email-send-header">
        <h2 className="email-send-title">
          <MailPlus size={24} />
          {t('admin.email.send.title', 'Device Notification Email')}
        </h2>
        <p className="email-send-subtitle">
          {optionMeta.subtitle}
        </p>
      </div>

      <Card title={t('admin.email.send.type_card', 'Email Send Type')} className="email-send-card">
        <div className="email-send-type-wrap">
          <button
            type="button"
            className={`email-send-type-option ${sendOption === 'expiry' ? 'is-active is-expiry' : ''}`}
            onClick={() => {
              setSendOption('expiry');
              setResult(null);
              setEditEmailOriginal(null);
              setEditEmailInput('');
              setShowEditModal(false);
              setGmailInput('');
            }}
          >
            <span className="email-send-type-icon"><ShieldAlert size={18} /></span>
            <span className="email-send-type-content">
              <strong>{t('admin.email.send.type_expiry', 'Expiring Devices')}</strong>
              <small>{t('admin.email.send.type_expiry_desc', 'Digest for 180/90/30/7/0 day milestones')}</small>
            </span>
          </button>

          <button
            type="button"
            className={`email-send-type-option ${sendOption === 'srl' ? 'is-active is-srl' : ''}`}
            onClick={() => {
              setSendOption('srl');
              setResult(null);
              setEditEmailOriginal(null);
              setEditEmailInput('');
              setShowEditModal(false);
              setGmailInput('');
            }}
          >
            <span className="email-send-type-icon"><FileSpreadsheet size={18} /></span>
            <span className="email-send-type-content">
              <strong>{t('admin.email.send.type_srl', 'SRL Export')}</strong>
              <small>{t('admin.email.send.type_srl_desc', 'Send latest SRL export attachment')}</small>
            </span>
          </button>
        </div>
      </Card>

      <Card title={`${t('admin.email.send.recipient_card', 'Saved Gmail list')} - ${optionMeta.title}`} className="email-send-card">
        <div className="email-send-form-stack">
          <div className="email-send-input-full">
            <input
              type="email"
              className="email-send-input"
              placeholder={t('admin.email.send.placeholder', 'a@example.com')}
              value={gmailInput}
              onChange={(event) => setGmailInput(event.target.value)}
            />
          </div>

          <div className="email-send-inline-actions">
            <Button
              variant="primary"
              icon={<Plus size={16} />}
              onClick={handleAddRecipient}
              disabled={!isInputValid}
            >
              {t('common.add', 'Add')}
            </Button>
          </div>
        </div>

        <div className="email-send-meta">
          <div className="email-send-meta-item total">
            <div className="email-send-meta-icon">
              <Users size={20} />
            </div>
            <div className="email-send-meta-content">
              <span className="email-send-meta-label">{t('admin.email.send.total', 'Total saved Gmail')}</span>
              <strong className="email-send-meta-value">{savedRecipients.length}</strong>
            </div>
          </div>
          <div className="email-send-meta-item invalid">
            <div className="email-send-meta-icon">
              <AlertCircle size={20} />
            </div>
            <div className="email-send-meta-content">
              <span className="email-send-meta-label">{t('admin.email.send.invalid_count', 'Invalid email count')}</span>
              <strong className="email-send-meta-value">{gmailInput && !isInputValid ? 1 : 0}</strong>
            </div>
          </div>
        </div>

        {gmailInput && !isInputValid && (
          <div className="email-send-warning">
            <Info size={16} />
            <span>{t('admin.email.saved.invalid', 'Please enter a valid Gmail address before adding')}</span>
          </div>
        )}

        <div className="email-send-saved-list">
          {loadingRecipients ? (
            <div className="email-history-loading">
              <Spinner size={28} label={t('common.loading', 'Loading...')} />
            </div>
          ) : savedRecipients.length === 0 ? (
            <div className="email-send-empty-state">
              {t('admin.email.saved.empty', 'No saved Gmail addresses found')}
            </div>
          ) : (
            savedRecipients.map((item) => (
              <div key={item.email} className="email-send-saved-item">
                <div className="email-send-saved-main">
                  <div className="email-send-saved-email">{item.email}</div>
                  <div className="email-send-saved-meta">
                    <span className="email-send-saved-meta-item">
                      <span className="email-send-saved-meta-label">{t('admin.email.saved.send_count', 'Use count')}:</span>
                      <span className="email-send-saved-meta-value">{item.send_count || 0}</span>
                    </span>
                    <span className="email-send-saved-meta-item">
                      <span className="email-send-saved-meta-label">{t('admin.email.saved.last_sent', 'Last sent')}:</span>
                      <span className="email-send-saved-meta-value">{formatToVietnamTime(item.last_sent_at)}</span>
                    </span>
                    <span className="email-send-saved-meta-item is-status">
                      <span className="email-send-saved-meta-label">{t('admin.email.saved.cooldown', 'Send Status')}:</span>
                      <span className={`email-send-saved-meta-value ${item.can_send_now === false ? 'is-cooldown' : 'is-ready'}`}>
                        {item.can_send_now === false
                          ? t('admin.email.saved.cooldown_left', { duration: formatDuration(item.cooldown_remaining_seconds || 0) })
                          : t('admin.email.saved.ready', 'Ready')}
                      </span>
                    </span>
                  </div>
                </div>
                <div className={`email-send-status-badge ${item.can_send_now === false ? 'is-cooldown' : 'is-ready'}`}>
                  {item.can_send_now === false
                    ? t('admin.email.saved.badge_cooldown', 'In cooldown')
                    : t('admin.email.saved.badge_ready', 'Will send')}
                </div>
                <div className="email-send-saved-actions">
                  <button type="button" className="email-send-icon-button" title={t('common.edit', 'Edit')} onClick={() => handleEditRecipient(item.email)}>
                    <Edit2 size={16} />
                  </button>
                  <button type="button" className="email-send-icon-button danger" title={t('common.delete', 'Delete')} onClick={() => handleDeleteRecipient(item.email)}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {blockedRecipients.length > 0 && (
          <div className="email-send-warning">
            <Info size={16} />
            <span>
              {t(
                'admin.email.send.cooldown_hint',
                {
                  blocked: blockedRecipients.length,
                  ready: sendableRecipients.length,
                }
              )}
            </span>
          </div>
        )}

        <div className="email-send-actions">
          <Button
            variant="outline"
            icon={<RefreshCw size={16} />}
            onClick={() => {
              setGmailInput('');
              setEditEmailOriginal(null);
              setEditEmailInput('');
              setShowEditModal(false);
              setResult(null);
              void loadRecipients();
            }}
            disabled={sending}
          >
            {t('common.reset', 'Reset')}
          </Button>

          <Button
            variant="outline"
            icon={<RefreshCw size={16} />}
            onClick={handleSyncWithDefaults}
            loading={syncing}
            disabled={sending}
          >
            {t('admin.email.send.sync_btn', 'Sync with defaults')}
          </Button>

          <Button
            variant="primary"
            icon={<Send size={16} />}
            onClick={handleSend}
            loading={sending}
            disabled={!savedRecipients.length || !sendableRecipients.length}
          >
            {t('admin.email.send.action', 'Send Notification')}
          </Button>
        </div>
      </Card>

      <Modal
        isOpen={showEditModal}
        title={t('admin.email.saved.edit_form_title', 'Edit Gmail Form')}
        onClose={handleCancelEdit}
        width={450}
        footer={
          <div className="email-send-inline-actions" style={{ justifyContent: 'flex-end', gap: '8px' }}>
            <Button variant="outline" onClick={handleCancelEdit}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              variant="primary"
              icon={<Save size={16} />}
              onClick={handleSaveEditedRecipient}
              disabled={!isEditInputValid}
            >
              {t('common.save', 'Save')}
            </Button>
          </div>
        }
      >
        <div className="email-send-edit-panel" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="email-send-edit-title">{t('admin.email.saved.edit_title', 'Edit email')}</div>
          <input
            type="email"
            className="email-send-input"
            value={editEmailInput}
            onChange={(event) => setEditEmailInput(event.target.value)}
            style={{ width: '100%', boxSizing: 'border-box' }}
          />
        </div>
      </Modal>

      {result && (
        <Card title={t('admin.email.send.result', 'Send Result')} className="email-send-card">
          <div className="email-send-result-row">
            <strong>{t('admin.email.send.sent', 'Successfully sent')}:</strong>
            <span>{result.sent}</span>
          </div>
          <div className="email-send-result-row">
            <strong>{t('admin.email.send.skipped_state', 'Skipped')}:</strong>
            <span>{result.skipped ? t('common.yes', 'Yes') : t('common.no', 'No')}</span>
          </div>
          {result.reason && <div className="email-send-result-reason">{result.reason}</div>}
          {Array.isArray(result.accepted_recipients) && result.accepted_recipients.length > 0 && (
            <div className="email-send-result-reason">
              {t('admin.email.send.accepted', 'Sent to')}: {result.accepted_recipients.join(', ')}
            </div>
          )}
          {Array.isArray(result.blocked_recipients) && result.blocked_recipients.length > 0 && (
            <div className="email-send-result-reason">
              {t('admin.email.send.blocked', 'Blocked by cooldown')}: {result.blocked_recipients.join(', ')}
            </div>
          )}
        </Card>
      )}
    </div>
  );
};

export default SendMail;
