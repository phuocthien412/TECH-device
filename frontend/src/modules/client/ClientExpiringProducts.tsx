import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, Clock, RefreshCw, SearchX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import type { ApiResponse, ClientDevice } from '../../types/client';
import AppPagination from '../../components/common/AppPagination';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { getDaysRemaining, getExpiringMilestoneCounts } from '../../utils/dateUtils';
import { getCustomerName } from '../../utils/commonHelpers';
import { useAppStore } from '../../store/useAppStore';
import '../../styles/client/expiring-products/client-expiring-products.css';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;
type ExpiringSegment = 'within30' | 'within90' | 'within180' | 'expired';

const getImageUrl = (path?: string) => {
    if (!path) return '/images/customer-logo.png';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const ClientExpiringProducts: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { confirm } = useConfirmPopup();
    
    // Store
    const setExpiringOverview = useAppStore(state => state.setExpiringOverview);
    
    // State
    const [devices, setDevices] = useState<Array<ClientDevice & { daysRemaining: number | null; endDateValue?: string }>>([]);
    const [loading, setLoading] = useState(false);
    const fetchingRef = useRef(false);
    const [pagination, setPagination] = useState({ current: 1, pageSize: 12 });
    const [selectedSegments, setSelectedSegments] = useState<ExpiringSegment[]>(['within30', 'within90', 'within180', 'expired']);
    const [sortMenuOpen, setSortMenuOpen] = useState(false);
    const sortMenuRef = useRef<HTMLDivElement | null>(null);

    const segmentOptions = useMemo(
        () => ([
            { key: 'within30' as const, label: t('admin.expiring.sort_30', 'Mốc 30 ngày') },
            { key: 'within90' as const, label: t('admin.expiring.sort_90', 'Mốc 90 ngày') },
            { key: 'within180' as const, label: t('admin.expiring.sort_180', 'Mốc 180 ngày') },
            { key: 'expired' as const, label: t('admin.expiring.sort_expired', 'Đã hết hạn') },
        ]),
        [t]
    );

    useEffect(() => {
        const onMouseDown = (event: MouseEvent) => {
            if (!sortMenuRef.current) return;
            if (!sortMenuRef.current.contains(event.target as Node)) {
                setSortMenuOpen(false);
            }
        };
        if (sortMenuOpen) {
            document.addEventListener('mousedown', onMouseDown);
        }
        return () => document.removeEventListener('mousedown', onMouseDown);
    }, [sortMenuOpen]);

    const toggleSegment = (key: ExpiringSegment) => {
        setSelectedSegments((prev) => {
            const exists = prev.includes(key);
            if (exists) {
                return prev.length === 1 ? prev : prev.filter((item) => item !== key);
            }
            return [...prev, key];
        });
    };

    const hasInitialized = useRef(false);

    const fetchDevices = async () => {
        if (hasInitialized.current) return;
        hasInitialized.current = true;

        if (fetchingRef.current) return;
        fetchingRef.current = true;
        setLoading(true);
        try {
            const resp = await axiosClient.get<ApiResponse<ClientDevice[]>>('/srl/devices', {
                params: { limit: 10000 }
            });
            const apiResponse = resp as unknown as ApiResponse<ClientDevice[]>;
            const data = (apiResponse.success && Array.isArray(apiResponse.data)) ? apiResponse.data : [];
            
            const mapped = data.map((d: ClientDevice) => {
                const end = (d.display?.['End Date'] as string) || (d.display?.['end_date'] as string) || '';
                return {
                    ...d,
                    endDateValue: end,
                    daysRemaining: getDaysRemaining(end)
                };
            });
            setDevices(mapped);

            // Update app store overview if needed
            const milestoneSummary = getExpiringMilestoneCounts(mapped.map((d) => d.daysRemaining));
            setExpiringOverview({
                count: milestoneSummary.warningTotal,
                milestones: {
                    within30: milestoneSummary.within30,
                    within90: milestoneSummary.within90,
                    within180: milestoneSummary.within180,
                },
                expiredCount: milestoneSummary.expired,
            });
        } catch (err) {
            console.error('Failed to fetch devices:', err);
            setDevices([]);
        } finally {
            setLoading(false);
            fetchingRef.current = false;
        }
    };

    useEffect(() => {
        fetchDevices();
    }, []);

    const allExpiringDevices = useMemo(
        () =>
            devices
                .filter((d) => d.daysRemaining !== null && ((d.daysRemaining ?? 0) < 0 || (d.daysRemaining ?? 0) <= 180))
                .sort((a, b) => {
                    const aVal = a.daysRemaining ?? Number.POSITIVE_INFINITY;
                    const bVal = b.daysRemaining ?? Number.POSITIVE_INFINITY;
                    return aVal - bVal;
                }),
        [devices]
    );

    const expiringDevices = useMemo(() => {
        if (selectedSegments.length === 0) return allExpiringDevices;
        return allExpiringDevices.filter((device) => {
            const days = device.daysRemaining;
            if (days === null) return false;
            if (days < 0) return selectedSegments.includes('expired');
            if (days <= 30) return selectedSegments.includes('within30');
            if (days <= 90) return selectedSegments.includes('within90');
            if (days <= 180) return selectedSegments.includes('within180');
            return true;
        });
    }, [allExpiringDevices, selectedSegments]);

    const pagedExpiringDevices = useMemo(() => {
        const start = (pagination.current - 1) * pagination.pageSize;
        return expiringDevices.slice(start, start + pagination.pageSize);
    }, [expiringDevices, pagination.current, pagination.pageSize]);

    const milestoneSummary = useMemo(
        () => getExpiringMilestoneCounts(allExpiringDevices.map((d) => d.daysRemaining)),
        [allExpiringDevices]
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
            return { tone: 'danger', label: t('client.expiring.expired', 'Đã hết hạn') };
        }
        if (daysRemaining <= 30) {
            return { tone: 'danger', label: t('client.expiring.soon_label', { days: daysRemaining, defaultValue: `Còn ${daysRemaining} ngày` }) };
        }
        if (daysRemaining <= 90) {
            return { tone: 'warning', label: t('client.expiring.soon_label', { days: daysRemaining, defaultValue: `Còn ${daysRemaining} ngày` }) };
        }
        if (daysRemaining <= 180) {
            return { tone: 'caution', label: t('client.expiring.soon_label', { days: daysRemaining, defaultValue: `Còn ${daysRemaining} ngày` }) };
        }
        return { tone: 'success', label: t('client.expiring.soon_label', { days: daysRemaining, defaultValue: `Còn ${daysRemaining} ngày` }) };
    };

    const totalItemsLabel = t('client.product_list.items') || 'sản phẩm';

    return (
        <div className="client-expiring-page">
            <div className="expiring-card">
                <div className="expiring-card-header">
                    <div className="expiring-title">
                        <div className="expiring-title-icon">
                            <Clock size={18} />
                        </div>
                        <div className="expiring-title-body">
                            <h2>{t('client.expiring.title', 'Sản phẩm sắp hết hạn')}</h2>
                            <p>{t('client.expiring.subtitle', 'Danh sách thiết bị còn 180 ngày (hoặc ít hơn) trước khi hết hạn bảo hành/hợp đồng.')}</p>
                            <div className="expiring-header-toolbar">
                                <div className="expiring-sort-menu" ref={sortMenuRef}>
                                    <button
                                        type="button"
                                        className="expiring-sort-btn"
                                        title={t('admin.expiring.sort_click_hint', 'Bấm để chọn mốc hiển thị')}
                                        aria-label={t('common.sort', 'Sort')}
                                        onClick={() => setSortMenuOpen((prev) => !prev)}
                                    >
                                        <ArrowUpDown size={14} />
                                    </button>
                                    {sortMenuOpen && (
                                        <div className="expiring-sort-dropdown">
                                            {segmentOptions.map((option) => (
                                                <label key={option.key} className="expiring-sort-option">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedSegments.includes(option.key)}
                                                        onChange={() => toggleSegment(option.key)}
                                                    />
                                                    <span>{option.label}</span>
                                                </label>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    className="expiring-refresh"
                                    onClick={() => {
                                        confirm({
                                            title: t('common.confirm', 'Confirm'),
                                            content: t('client.expiring.confirm_refresh', 'Tải lại danh sách sản phẩm?'),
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
                    </div>
                    <div className="expiring-header-actions">
                        <div className="expiring-counts">
                            <span className={`expiring-pill ${milestoneSummary.within30 > 0 ? 'expiring-pill--danger' : ''}`}>
                                {t('admin.expiring.count_within_30', { count: milestoneSummary.within30, defaultValue: `Mốc 30 ngày: ${milestoneSummary.within30}` })}
                            </span>
                            <span className={`expiring-pill ${milestoneSummary.within90 > 0 ? 'expiring-pill--warning' : ''}`}>
                                {t('admin.expiring.count_within_90', { count: milestoneSummary.within90, defaultValue: `Mốc 90 ngày: ${milestoneSummary.within90}` })}
                            </span>
                            <span className={`expiring-pill ${milestoneSummary.within180 > 0 ? 'expiring-pill--caution' : ''}`}>
                                {t('admin.expiring.count_within_180', { count: milestoneSummary.within180, defaultValue: `Mốc 180 ngày: ${milestoneSummary.within180}` })}
                            </span>
                            <span className={`expiring-pill ${milestoneSummary.expired > 0 ? 'expiring-pill--danger' : ''}`}>
                                {t('admin.expiring.count_expired', { count: milestoneSummary.expired, defaultValue: `Đã hết hạn: ${milestoneSummary.expired}` })}
                            </span>
                        </div>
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
                            <span>{t('client.expiring.empty', 'Không có sản phẩm nào sắp hết hạn')}</span>
                        </div>
                    ) : (
                        <table className="expiring-table">
                            <thead>
                                <tr>
                                    <th>{t('client.expiring.product', 'Sản phẩm')}</th>
                                    <th>{t('client.expiring.customer', 'Khách hàng')}</th>
                                    <th>{t('client.expiring.days_left', 'Ngày còn lại')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {pagedExpiringDevices.map((device) => {
                                    const statusMeta = getStatusMeta(device.daysRemaining);
                                    const fallbackImage = '/images/customer-logo.png';
                                    const primaryImage = Array.isArray(device.images) && device.images.length > 0
                                        ? getImageUrl(device.images[0])
                                        : getImageUrl(device.image as string | undefined);
                                    
                                    return (
                                        <tr
                                            key={device._id}
                                            onClick={() => navigate(`/client/products/${device._id}`)}
                                            style={{ cursor: 'pointer' }}
                                        >
                                            <td data-label={t('client.expiring.product', 'Sản phẩm')}>
                                                <div className="expiring-product">
                                                    <div className="expiring-product-avatar">
                                                        <img
                                                            src={primaryImage || fallbackImage}
                                                            alt={device.name}
                                                            onError={(e) => {
                                                                const target = e.target as HTMLImageElement;
                                                                if (target.src !== window.location.origin + fallbackImage) {
                                                                    target.src = fallbackImage;
                                                                }
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="expiring-product-content">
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
                                                </div>
                                            </td>
                                            <td data-label={t('client.expiring.customer', 'Khách hàng')}>
                                                <span className="expiring-customer-name">
                                                    {getCustomerName(device) || '-'}
                                                </span>
                                            </td>
                                            <td data-label={t('client.expiring.days_left', 'Ngày còn lại')}>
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
                        pageSizeOptions={[10, 12, 24, 50]}
                    />
                </div>
            </div>
        </div>
    );
};

export default ClientExpiringProducts;
