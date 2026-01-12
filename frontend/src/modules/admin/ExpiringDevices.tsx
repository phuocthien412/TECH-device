import React, { useEffect, useMemo, useState } from 'react';
import { Clock, RefreshCw, Eye, SearchX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import type { ApiResponse, Device } from '../../types/device';
import AppPagination from '../../components/common/AppPagination';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import '../../styles/admin-expiring-devices.css';

const parseDateSafe = (value?: string): Date | null => {
    if (!value) return null;
    const iso = new Date(value);
    if (!Number.isNaN(iso.getTime())) return iso;
    const parts = value.split(/[/-]/).map((p) => Number(p));
    if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
        const [a, b, c] = parts;
        const day = a > 12 ? a : b;
        const month = a > 12 ? b : a;
        const year = c;
        const parsed = new Date(Date.UTC(year, month - 1, day));
        if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return null;
};

const getDaysRemaining = (endDateValue?: string): number | null => {
    if (!endDateValue) return null;
    const end = parseDateSafe(endDateValue);
    if (!end) return null;
    const today = new Date();
    const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    const diffMs = end.getTime() - todayUTC;
    return Math.floor(diffMs / (1000 * 60 * 60 * 24));
};

const ExpiringDevices: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { confirm } = useConfirmPopup();
    const [devices, setDevices] = useState<Array<Device & { daysRemaining: number | null; endDateValue?: string }>>([]);
    const [loading, setLoading] = useState(false);
    const [pagination, setPagination] = useState({ current: 1, pageSize: 10 });

    const fetchDevices = async () => {
        setLoading(true);
        try {
            const resp = await axiosClient.get<ApiResponse<Device[]>>('/cmp/devices', {
                params: { limit: 1000 }
            });
            const apiResponse = resp as unknown as ApiResponse<Device[]>;
            const data = (apiResponse.success && Array.isArray(apiResponse.data)) ? apiResponse.data : [];
            const mapped = data.map((d: Device) => {
                const end = (d.specs?.['End Date'] as string) || (d.specs?.['end_date'] as string) || '';
                return {
                    ...d,
                    endDateValue: end,
                    daysRemaining: getDaysRemaining(end)
                };
            });
            setDevices(mapped);
        } catch {
            setDevices([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDevices();
    }, []);

    const expiringDevices = useMemo(
        () =>
            devices
                .filter((d) => d.daysRemaining !== null)
                .sort((a, b) => {
                    const aVal = a.daysRemaining ?? Number.POSITIVE_INFINITY;
                    const bVal = b.daysRemaining ?? Number.POSITIVE_INFINITY;
                    return aVal - bVal;
                }),
        [devices]
    );
    const pagedExpiringDevices = useMemo(() => {
        const start = (pagination.current - 1) * pagination.pageSize;
        return expiringDevices.slice(start, start + pagination.pageSize);
    }, [expiringDevices, pagination.current, pagination.pageSize]);
    const expiringSoonCount = useMemo(
        () =>
            devices.filter(
                (d) => d.daysRemaining !== null && d.daysRemaining >= 0 && d.daysRemaining <= 90
            ).length,
        [devices]
    );
    const expiredCount = useMemo(
        () => devices.filter((d) => d.daysRemaining !== null && d.daysRemaining < 0).length,
        [devices]
    );
    const totalPages = useMemo(
        () => Math.max(1, Math.ceil(expiringDevices.length / pagination.pageSize)),
        [expiringDevices.length, pagination.pageSize]
    );

    useEffect(() => {
        if (pagination.current > totalPages) {
            setPagination((prev) => ({ ...prev, current: totalPages }));
        }
    }, [pagination.current, totalPages]);

    const getStatusMeta = (daysRemaining: number | null) => {
        if (daysRemaining === null) {
            return { tone: 'muted', label: '-' };
        }
        if (daysRemaining < 0) {
            return { tone: 'danger', label: t('admin.expiring.expired') };
        }
        if (daysRemaining <= 10) {
            return { tone: 'danger', label: t('admin.expiring.soon_label', { days: daysRemaining }) };
        }
        if (daysRemaining <= 90) {
            return { tone: 'warning', label: t('admin.expiring.soon_label', { days: daysRemaining }) };
        }
        return { tone: 'success', label: t('admin.expiring.active') };
    };

    const totalItemsLabel = t('client.product_list.items') || 'items';

    return (
        <div className="admin-expiring">
            <div className="expiring-card">
                <div className="expiring-card-header">
                    <div className="expiring-title">
                        <div className="expiring-title-icon">
                            <Clock size={18} />
                        </div>
                        <div>
                            <h2>{t('admin.expiring.title')}</h2>
                            <p>{t('admin.expiring.subtitle')}</p>
                        </div>
                    </div>
                    <div className="expiring-header-actions">
                        <div className="expiring-counts">
                            <span className={`expiring-pill ${expiringSoonCount > 0 ? 'expiring-pill--warning' : ''}`}>
                                {t('admin.expiring.count_expiring', { count: expiringSoonCount })}
                            </span>
                            <span className={`expiring-pill ${expiredCount > 0 ? 'expiring-pill--danger' : ''}`}>
                                {t('admin.expiring.count_expired', { count: expiredCount })}
                            </span>
                        </div>
                        <button
                            type="button"
                            className="expiring-refresh"
                            onClick={() => {
                                confirm({
                                    title: t('common.confirm', 'Confirm'),
                                    content: t('admin.expiring.confirm_refresh', 'Refresh expiring devices list?'),
                                    onConfirm: fetchDevices,
                                });
                            }}
                            title={t('common.refresh')}
                            aria-label={t('common.refresh')}
                        >
                            <RefreshCw size={18} />
                        </button>
                    </div>
                </div>

                <div className="expiring-table-wrap">
                    {loading && (
                        <div className="expiring-loading">
                            <div className="expiring-spinner" />
                        </div>
                    )}

                    {expiringDevices.length === 0 && !loading ? (
                        <div className="expiring-empty">
                            <SearchX size={28} />
                            <span>{t('admin.expiring.empty')}</span>
                        </div>
                    ) : (
                        <table className="expiring-table">
                            <thead>
                                <tr>
                                    <th>{t('admin.expiring.product')}</th>
                                    <th>{t('admin.expiring.end_date')}</th>
                                    <th>{t('admin.expiring.days_left')}</th>
                                    <th>{t('client.shared.actions')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {pagedExpiringDevices.map((device) => {
                                    const statusMeta = getStatusMeta(device.daysRemaining);
                                    return (
                                        <tr key={device._id}>
                                            <td data-label={t('admin.expiring.product')}>
                                                <div className="expiring-product">
                                                    <span className="expiring-product-name">{device.name}</span>
                                                    <div className="expiring-tags">
                                                        {device.brand && (
                                                            <span className="expiring-tag expiring-tag--blue">
                                                                {device.brand}
                                                            </span>
                                                        )}
                                                        {device.category && (
                                                            <span className="expiring-tag expiring-tag--green">
                                                                {device.category}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td data-label={t('admin.expiring.end_date')}>{device.endDateValue || '-'}</td>
                                            <td data-label={t('admin.expiring.days_left')}>
                                                <span className={`expiring-status expiring-status--${statusMeta.tone}`}>
                                                    {statusMeta.label}
                                                </span>
                                            </td>
                                            <td data-label={t('client.shared.actions')}>
                                                <button
                                                    type="button"
                                                    className="expiring-link"
                                                    onClick={() => navigate(`/admin/cmp/devices/${device._id}`)}
                                                >
                                                    <Eye size={16} />
                                                    {t('client.product_list.view_button')}
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </div>

                <div className="expiring-footer">
                    <div className="expiring-total">
                        {expiringDevices.length} {totalItemsLabel}
                    </div>
                    <AppPagination
                        current={pagination.current}
                        pageSize={pagination.pageSize}
                        total={expiringDevices.length}
                        onChange={(page, pageSize) => {
                            setPagination({
                                current: page,
                                pageSize: pageSize || pagination.pageSize,
                            });
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        showSizeChanger
                        showQuickJumper={!loading}
                        showTotal={(total, range) =>
                            `${range[0]}-${range[1]} / ${total} ${totalItemsLabel}`
                        }
                        align="right"
                        pageSizeOptions={[10, 20, 50]}
                    />
                </div>
            </div>
        </div>
    );
};

export default ExpiringDevices;
