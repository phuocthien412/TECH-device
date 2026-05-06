import React, { useEffect, useMemo, useState } from 'react';
import {
    History, RefreshCw, Mail, Globe, User, Clock, Layers,
    ChevronUp, ChevronDown, CheckCircle2, XCircle,
    ExternalLink, AlertTriangle, Info, ArrowUp, ArrowDown,
} from 'lucide-react';
import axios from 'axios';
import { useQuery } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import axiosClient from '../../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import Button from '../../../components/ui/Button';
import Spinner from '../../../components/ui/Spinner';
import AppPagination from '../../../components/common/AppPagination';
import { useNotify } from '../../../hooks/useNotify';
import { formatToVietnamTime } from '../../../utils/timeZoneUtils';
import '../../../styles/admin/email/email-send.css';
import '../../../styles/admin/email/email-history.css';
import type { ApiResponse } from '../../../types/common';

// ── Types ─────────────────────────────────────────────────────────────────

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

type ApiErrorResponse = { detail?: string; message?: string };
type ActivityFilter = 'all' | 'expiry_email' | 'srl_export_email' | 'srl_crud_notification' | 'account_created' | 'other';
type TimeSort = 'desc' | 'asc';
type ChipVariant = 'blue' | 'green' | 'orange' | 'purple' | 'gray';

// ── Helpers ───────────────────────────────────────────────────────────────

const getModule = (item: EmailHistoryItem) =>
    String(item.context?.module || '').trim().toLowerCase();

const flag = (v: unknown): boolean =>
    typeof v === 'boolean' ? v : String(v).toLowerCase() === 'true';

const getActivity = (item: EmailHistoryItem, t: TFunction): { label: string; variant: ChipVariant } => {
    const m = getModule(item);
    const forced = flag(item.context?.forced);
    const dc = flag(item.context?.data_change_trigger);
    if (m === 'srl_export_email') return { label: dc ? t('admin.email.history.modules.srl_import', 'SRL Export · Import') : forced ? t('admin.email.history.modules.srl_manual', 'SRL Export · Manual') : t('admin.email.history.modules.srl_scheduled', 'SRL Export · Scheduled'), variant: 'green' };
    if (m === 'expiry_email')     return { label: forced ? t('admin.email.history.modules.expiry_manual', 'Expiry · Manual') : t('admin.email.history.modules.expiry_scheduled', 'Expiry · Scheduled'), variant: 'orange' };
    if (m === 'account_created')  return { label: t('admin.email.history.modules.account_created', 'Account Created'), variant: 'blue' };
    if (m === 'srl_crud_notification') return { label: t('admin.email.history.modules.srl_crud', 'SRL CRUD Notify'), variant: 'purple' };
    return { label: m || t('admin.email.history.modules.other', 'Other'), variant: 'gray' };
};

const FILTERS = (t: TFunction): { key: ActivityFilter; label: string }[] => [
    { key: 'all', label: t('admin.email.history.filters.all', 'Tất cả') },
    { key: 'expiry_email', label: 'Expiry Email' },
    { key: 'srl_export_email', label: 'SRL Export' },
    { key: 'srl_crud_notification', label: 'SRL CRUD' },
    { key: 'account_created', label: 'Account Created' },
    { key: 'other', label: t('admin.email.history.filters.other', 'Khác') },
];

// ── HistoryCard ───────────────────────────────────────────────────────────

const HistoryCard: React.FC<{ item: EmailHistoryItem }> = ({ item }) => {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const isSent = item.status === 'sent';
    const { label, variant } = getActivity(item, t);
    const emails = item.to_emails ?? [];
    const preview = emails.slice(0, 2).join(', ');
    const rest = emails.length > 2 ? emails.length - 2 : 0;

    return (
        <div className={`eh2-card ${isSent ? 'eh2-card--sent' : 'eh2-card--failed'}`}>
            <div className={`eh2-stripe ${isSent ? 'eh2-stripe--sent' : 'eh2-stripe--failed'}`} />
            <div className="eh2-card-inner">

                {/* Header */}
                <div className="eh2-header-row">
                    <div className="eh2-subject-wrap">
                        <span className={`eh2-status-icon ${isSent ? 'is-sent' : 'is-failed'}`}>
                            {isSent ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                        </span>
                        <span className="eh2-subject">{item.subject}</span>
                    </div>
                    <div className="eh2-header-right">
                        <span className={`eh2-status-badge ${isSent ? 'is-sent' : 'is-failed'}`}>
                            {isSent ? <><CheckCircle2 size={12} /> {t('admin.email.history.status_success', 'SUCCESS')}</> : <><XCircle size={12} /> {t('admin.email.history.status_failed', 'FAILED')}</>}
                        </span>
                        <button type="button" className="eh2-expand-btn" onClick={() => setOpen(p => !p)}>
                            <ExternalLink size={13} />
                            <span>{open ? t('common.collapse', 'Thu gọn') : t('admin.email.history.details', 'Chi tiết kỹ thuật')}</span>
                            {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        </button>
                    </div>
                </div>

                {/* Meta */}
                <div className="eh2-meta-grid">
                    {[
                        { icon: <Mail size={13} />, label: t('admin.email.history.meta_recipients', 'RECIPIENTS'), value: <>{preview}{rest > 0 && <em className="eh2-meta-more"> +{rest} more</em>}</> },
                        { icon: <Globe size={13} />, label: t('admin.email.history.meta_provider', 'PROVIDER'), value: item.mail_provider || '-' },
                        { icon: <User size={13} />, label: t('admin.email.history.meta_sender', 'SENDER'), value: item.from_email || '-' },
                        { icon: <Layers size={13} />, label: t('admin.email.history.meta_activity', 'ACTIVITY TYPE'), value: <span className={`eh2-activity-chip eh2-activity-chip--${variant}`}>{label}</span> },
                    ].map(({ icon, label: lbl, value }) => (
                        <div key={lbl} className="eh2-meta-item">
                            <span className="eh2-meta-icon">{icon}</span>
                            <div>
                                <span className="eh2-meta-label">{lbl}</span>
                                <span className="eh2-meta-value">{value}</span>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Footer */}
                <div className="eh2-footer-row">
                    <span className="eh2-time">
                        <Clock size={13} />
                        {t('admin.email.history.executed_at', 'Thời gian thực hiện:')}&nbsp;<strong>{formatToVietnamTime(item.created_at)}</strong>
                    </span>
                </div>

                {/* Error */}
                {item.error && (
                    <div className="eh2-error-box">
                        <AlertTriangle size={14} /><span>{item.error}</span>
                    </div>
                )}

                {/* Expanded detail */}
                {open && (
                    <div className="eh2-detail-panel">
                        <div className="eh2-detail-title"><Info size={13} /> {t('admin.email.history.technical_info', 'Thông tin kỹ thuật (context)')}</div>
                        {emails.length > 0 && (
                            <div className="eh2-detail-section">
                                <span className="eh2-detail-label">{t('admin.email.history.all_recipients', 'Tất cả người nhận')} ({emails.length})</span>
                                <div className="eh2-recipients-list">
                                    {emails.map((e, i) => <span key={i} className="eh2-recipient-chip">{e}</span>)}
                                </div>
                            </div>
                        )}
                        {item.smtp_user && (
                            <div className="eh2-detail-section">
                                <span className="eh2-detail-label">SMTP Account</span>
                                <span className="eh2-detail-val">{item.smtp_user}</span>
                            </div>
                        )}
                        {item.context && Object.entries(item.context).filter(([, v]) => v !== null && v !== '').length > 0 && (
                            <div className="eh2-context-grid">
                                {Object.entries(item.context).filter(([, v]) => v !== null && v !== '').map(([k, v]) => (
                                    <div key={k} className="eh2-context-row">
                                        <span className="eh2-context-key">{k}</span>
                                        <span className="eh2-context-val">{String(v)}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

// ── Main ──────────────────────────────────────────────────────────────────

const EmailHistory: React.FC = () => {
    const { t } = useTranslation();
    const { notify } = useNotify();
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [filter, setFilter] = useState<ActivityFilter>('all');
    const [sort, setSort] = useState<TimeSort>('desc');

    const filters = useMemo(() => FILTERS(t), [t]);

    const { data: history = [], isLoading: loading, error, refetch: load } = useQuery({
        queryKey: ['emailHistory'],
        queryFn: async () => {
            const res = (await axiosClient.get<ApiResponse<EmailHistoryItem[]>>('/admin/smtp-email-history', {
                params: { skip: 0, limit: 500 },
            })) as unknown as ApiResponse<EmailHistoryItem[]>;
            return Array.isArray(res.data) ? res.data : [];
        },
        staleTime: 60 * 1000,
    });

    const filtered = useMemo(() => {
        if (filter === 'all') return history;
        if (filter === 'other')
            return history.filter(i => !['expiry_email', 'srl_export_email', 'account_created', 'srl_crud_notification'].includes(getModule(i)));
        return history.filter(i => getModule(i) === filter);
    }, [filter, history]);

    const sorted = useMemo(() => {
        const epoch = (v?: string) => { const ts = new Date(v ?? '').getTime(); return Number.isNaN(ts) ? 0 : ts; };
        const arr = [...filtered].sort((a, b) => epoch(a.created_at) - epoch(b.created_at));
        return sort === 'desc' ? arr.reverse() : arr;
    }, [filtered, sort]);

    const paginated = useMemo(() => sorted.slice((page - 1) * pageSize, page * pageSize), [sorted, page, pageSize]);

    const stats = useMemo(() => ({
        total: history.length,
        sent: history.filter(i => i.status === 'sent').length,
        failed: history.filter(i => i.status === 'failed').length,
    }), [history]);

    useEffect(() => {
        if (error) {
            const msg = axios.isAxiosError(error) ? (error.response?.data as ApiErrorResponse)?.detail ?? '' : '';
            notify('error', t('common.error'), msg || t('admin.email.history.load_error', 'Could not load email history'));
        }
    }, [error, notify, t]);

    return (
        <div className="eh2-page">
            {/* Header */}
            <div className="eh2-page-header">
                <div className="eh2-page-title-block">
                    <div className="eh2-page-icon"><History size={22} /></div>
                    <div>
                        <h2 className="eh2-page-title">{t('admin.email.history.title', 'Email Activity History')}</h2>
                        <p className="eh2-page-subtitle">{t('admin.email.history.subtitle', 'Toàn bộ lịch sử gửi email từ hệ thống — tự động và thủ công.')}</p>
                    </div>
                </div>
                <Button variant="outline" icon={<RefreshCw size={15} />} onClick={() => load()} loading={loading}>
                    {t('common.refresh', 'Làm mới')}
                </Button>
            </div>

            {/* Stat bar */}
            <div className="eh2-stat-bar">
                <div className="eh2-stat-item eh2-stat-item--total">
                    <span className="eh2-stat-num">{stats.total}</span>
                    <span className="eh2-stat-label">{t('admin.email.history.stats_total', 'Tổng email')}</span>
                </div>
                <div className="eh2-stat-divider" />
                <div className="eh2-stat-item eh2-stat-item--sent">
                    <CheckCircle2 size={15} />
                    <span className="eh2-stat-num">{stats.sent}</span>
                    <span className="eh2-stat-label">{t('admin.email.history.stats_sent', 'Thành công')}</span>
                </div>
                <div className="eh2-stat-divider" />
                <div className="eh2-stat-item eh2-stat-item--failed">
                    <XCircle size={15} />
                    <span className="eh2-stat-num">{stats.failed}</span>
                    <span className="eh2-stat-label">{t('admin.email.history.stats_failed', 'Thất bại')}</span>
                </div>
            </div>

            {/* Toolbar */}
            <div className="eh2-toolbar">
                <div className="eh2-filter-chips">
                    {filters.map(opt => (
                        <button
                            key={opt.key} type="button"
                            className={`eh2-chip ${filter === opt.key ? 'is-active' : ''}`}
                            onClick={() => { setFilter(opt.key); setPage(1); }}
                        >
                            {opt.label}
                            {filter === opt.key && filtered.length > 0 && (
                                <span className="eh2-chip-count">{filtered.length}</span>
                            )}
                        </button>
                    ))}
                </div>
                <button type="button" className="eh2-sort-btn"
                    onClick={() => { setSort(p => p === 'desc' ? 'asc' : 'desc'); setPage(1); }}>
                    {sort === 'desc' ? <ArrowDown size={14} /> : <ArrowUp size={14} />}
                    {sort === 'desc' ? t('admin.email.history.sort_newest', 'Mới nhất') : t('admin.email.history.sort_oldest', 'Cũ nhất')}
                </button>
            </div>

            {/* Content */}
            {loading ? (
                <div className="eh2-loading"><Spinner size={32} label={t('common.loading', 'Đang tải...')} /></div>
            ) : sorted.length === 0 ? (
                <div className="eh2-empty"><Mail size={40} /><p>{t('admin.email.history.empty', 'Chưa có lịch sử email nào')}</p></div>
            ) : (
                <>
                    <div className="eh2-list">
                        {paginated.map(item => (
                            <HistoryCard key={item.id || `${item.subject}-${item.created_at}`} item={item} />
                        ))}
                    </div>
                    <div className="eh2-pagination-wrap">
                        <span className="eh2-total-label">
                            <span className="eh2-tl-sent">{stats.sent} {t('admin.email.history.label_sent', 'thành công')}</span>
                            {' · '}
                            <span className="eh2-tl-failed">{stats.failed} {t('admin.email.history.label_failed', 'thất bại')}</span>
                            {' · '}
                            {filtered.length} {t('admin.email.history.label_results', 'kết quả')}
                        </span>
                        <AppPagination
                            current={page} pageSize={pageSize} total={sorted.length}
                            pageSizeOptions={[10, 20, 50, 100]}
                            onChange={(p, s) => { setPage(p); setPageSize(s || pageSize); }}
                            showTotal={(total, range) => `${range[0]}–${range[1]} / ${total}`}
                            size="default" align="right"
                        />
                    </div>
                </>
            )}
        </div>
    );
};

export default EmailHistory;