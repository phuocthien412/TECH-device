import React, { useEffect, useMemo, useState } from 'react';
import { Clock, RefreshCw, SearchX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import type { ApiResponse, Device } from '../../types/device';
import AppPagination from '../../components/common/AppPagination';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { getDaysRemaining } from '../../utils/dateUtils';
import { useAppStore } from '../../store/useAppStore';
import '../../styles/admin-expiring-devices.css';



const ExpiringDevices: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { confirm } = useConfirmPopup();
    
    // Selectors
    const setExpiringCount = useAppStore(state => state.setExpiringCount);
    const [devices, setDevices] = useState<Array<Device & { daysRemaining: number | null; endDateValue?: string }>>([]);
    const [loading, setLoading] = useState(false);
    const fetchingRef = React.useRef(false);
    const [pagination, setPagination] = useState({ current: 1, pageSize: 10 });

    const fetchDevices = async () => {
        if (fetchingRef.current) return;
        fetchingRef.current = true;
        setLoading(true);
        try {
            const resp = await axiosClient.get<ApiResponse<Device[]>>('/srl/devices', {
                params: { limit: 10000 }
            });
            const apiResponse = resp as unknown as ApiResponse<Device[]>;
            const data = (apiResponse.success && Array.isArray(apiResponse.data)) ? apiResponse.data : [];
            const mapped = data.map((d: Device) => {
                const end = (d.display?.['End Date'] as string) || (d.display?.['end_date'] as string) || '';
                return {
                    ...d,
                    endDateValue: end,
                    daysRemaining: getDaysRemaining(end)
                };
            });
            setDevices(mapped);
            
            // Update global expiring count
            const expiringSoon = mapped.filter(
                (d) => d.daysRemaining !== null && d.daysRemaining >= 0 && d.daysRemaining <= 90
            ).length;
            setExpiringCount(expiringSoon);
        } catch {
            setDevices([]);
        } finally {
            setLoading(false);
            fetchingRef.current = false;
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
        return { tone: 'success', label: t('admin.expiring.soon_label', { days: daysRemaining }) };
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
                                    <th>{t('admin.expiring.days_left')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {pagedExpiringDevices.map((device) => {
                                    const statusMeta = getStatusMeta(device.daysRemaining);
                                    return (
                                        <tr
                                            key={device._id}
                                            onClick={() => navigate(`/admin/srl/devices/${device._id}`)}
                                            style={{ cursor: 'pointer' }}
                                        >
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
                                            <td data-label={t('admin.expiring.days_left')}>
                                                <span className={`expiring-status expiring-status--${statusMeta.tone}`}>
                                                    {statusMeta.label}
                                                </span>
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
