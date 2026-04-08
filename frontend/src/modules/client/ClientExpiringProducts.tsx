import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowUpDown, Eye, RefreshCw } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { ClientDevice, ApiResponse } from '../../types/client';
import Card from '../../components/ui/Card';
import Tag from '../../components/ui/Tag';
import Empty from '../../components/ui/Empty';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { SimpleTable, type ColumnType } from '../../components/common/SimpleTable';
import { getDaysRemaining, getExpiringMilestoneCounts } from '../../utils/dateUtils';
import { getCustomerName } from '../../utils/commonHelpers';
import { useAppStore } from '../../store/useAppStore';
import '../../styles/common/table/simple-table.css';
import '../../styles/client/expiring-products/client-expiring-products.css';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;
type ExpiringSegment = 'within30' | 'within90' | 'within180' | 'expired';

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};



const ClientExpiringProducts: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { confirm } = useConfirmPopup();
    
    // Selectors
    const setExpiringOverview = useAppStore(state => state.setExpiringOverview);

    const [devices, setDevices] = useState<ClientDevice[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedSegments, setSelectedSegments] = useState<ExpiringSegment[]>(['within30', 'within90', 'within180', 'expired']);
    const [sortMenuOpen, setSortMenuOpen] = useState(false);
    const sortMenuRef = useRef<HTMLDivElement | null>(null);

    const segmentOptions = useMemo(
        () => ([
            { key: 'within30' as const, label: t('client.expiring.sort_30', 'Mốc 30 ngày') },
            { key: 'within90' as const, label: t('client.expiring.sort_90', 'Mốc 90 ngày') },
            { key: 'within180' as const, label: t('client.expiring.sort_180', 'Mốc 180 ngày') },
            { key: 'expired' as const, label: t('client.expiring.sort_expired', 'Đã hết hạn') },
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
    
    const fetchDevices = async () => {
        setLoading(true);
        try {
            const response = await axiosClient.get<ApiResponse<ClientDevice[]>>('/srl/devices', {
                params: { limit: 10000 },
            });
            const apiResponse = response as unknown as ApiResponse<ClientDevice[]>;
            const data = apiResponse.data || [];
            setDevices(data);

            const milestoneSummary = getExpiringMilestoneCounts(data.map((d) => {
                const end = (d.display?.['End Date'] as string) || (d.display?.['end_date'] as string) || '';
                return getDaysRemaining(end);
            }));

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
        }
    };

    useEffect(() => {
        fetchDevices();
    }, []);

    const allExpiringDevices = useMemo(() => {
        return devices
            .map((d) => {
                const end = (d.display?.['End Date'] as string) || (d.display?.['end_date'] as string) || '';
                const days = getDaysRemaining(end);
                return { ...d, daysRemaining: days, endDateValue: end };
            })
            .filter((d) => d.daysRemaining !== null && (d.daysRemaining < 0 || d.daysRemaining <= 180))
            .sort((a, b) => {
                const aVal = a.daysRemaining ?? Number.POSITIVE_INFINITY;
                const bVal = b.daysRemaining ?? Number.POSITIVE_INFINITY;
                return aVal - bVal;
            });
    }, [devices]);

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

    const milestoneSummary = useMemo(
        () => getExpiringMilestoneCounts(allExpiringDevices.map((d) => d.daysRemaining)),
        [allExpiringDevices]
    );

    const columns: ColumnType<ClientDevice & { daysRemaining: number | null, endDateValue: string }>[] = useMemo(() => [
        {
            title: t('client.expiring.product', 'Sản phẩm'),
            key: 'product',
            render: (_: any, record) => {
                const images: string[] = [];
                if (record.images && Array.isArray(record.images)) {
                    record.images.forEach((img: string) => {
                        if (img) images.push(getImageUrl(img));
                    });
                } else if (record.image) {
                    images.push(getImageUrl(record.image));
                }
                const primaryImage = images.length > 0 ? images[0] : '/images/customer-logo.png';

                return (
                    <div className="client-expiring-product">
                        <div className="client-expiring-image">
                            <img
                                src={primaryImage}
                                alt={record.name}
                                onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    if (target.src !== window.location.origin + '/images/customer-logo.png') {
                                        target.src = '/images/customer-logo.png';
                                    }
                                }}
                            />
                        </div>
                        <div className="client-expiring-info">
                            <div className="client-expiring-name">{record.name}</div>
                            <div className="client-expiring-tags">
                                {record.brand && <Tag tone="blue">{record.brand}</Tag>}
                                {record.category && <Tag tone="green">{record.category}</Tag>}
                            </div>
                        </div>
                    </div>
                );
            }
        },
        {
            title: t('client.expiring.customer', 'Khách hàng'),
            key: 'customer',
            render: (_: any, record) => getCustomerName(record) || '-'
        },
        {
            title: t('client.expiring.end_date', 'Ngày hết hạn'),
            dataIndex: 'endDateValue',
            key: 'endDate',
            render: (val: string) => val || '-'
        },
        {
            title: t('client.expiring.days_left', 'Ngày còn lại'),
            key: 'daysLeft',
            render: (_: any, record) => {
                let statusTone: React.ComponentProps<typeof Tag>['tone'] = 'green';
                let statusLabel = t('client.expiring.active', 'Còn hạn');

                if (record.daysRemaining === null) {
                    statusTone = 'neutral';
                    statusLabel = '-';
                } else if (record.daysRemaining < 0) {
                    statusTone = 'red';
                    statusLabel = t('client.expiring.expired', 'Đã hết hạn');
                } else if (record.daysRemaining <= 30) {
                    statusTone = 'red';
                    statusLabel = t('client.expiring.soon_label', {
                        days: record.daysRemaining,
                        defaultValue: `Còn ${record.daysRemaining} ngày`,
                    });
                } else if (record.daysRemaining <= 90) {
                    statusTone = 'orange';
                    statusLabel = t('client.expiring.soon_label', {
                        days: record.daysRemaining,
                        defaultValue: `Còn ${record.daysRemaining} ngày`,
                    });
                } else if (record.daysRemaining <= 180) {
                    statusTone = 'yellow';
                    statusLabel = t('client.expiring.soon_label', {
                        days: record.daysRemaining,
                        defaultValue: `Còn ${record.daysRemaining} ngày`,
                    });
                }
                return <Tag tone={statusTone}>{statusLabel}</Tag>;
            }
        },
        {
            title: t('client.shared.actions'),
            key: 'actions',
            render: (_: any, record) => (
                <button
                    type="button"
                    className="ui-button ui-button-ghost"
                    onClick={() => navigate(`/client/products/${record._id}`)}
                >
                    <Eye size={16} />
                    {t('client.product_list.view_button')}
                </button>
            )
        }
    ], [t, navigate]);

    return (
        <div className="client-expiring-page">
            <Card
                className="client-expiring-card"
                title={
                    <div className="client-expiring-title">
                        <span className="client-expiring-title-icon">
                            <AlertTriangle size={20} />
                        </span>
                        <div>
                            <h2>{t('client.expiring.title', 'Sản phẩm sắp hết hạn')}</h2>
                            <p>{t('client.expiring.subtitle', 'Danh sách thiết bị còn 180 ngày (hoặc ít hơn) trước khi hết hạn bảo hành/hợp đồng.')}</p>

                            <div className="client-expiring-milestones">
                                <Tag tone="red">30d: {milestoneSummary.within30}</Tag>
                                <Tag tone="orange">90d: {milestoneSummary.within90}</Tag>
                                <Tag tone="yellow">180d: {milestoneSummary.within180}</Tag>
                                {milestoneSummary.expired > 0 && (
                                    <Tag tone="magenta">
                                        {t('client.expiring.count_expired', {
                                            count: milestoneSummary.expired,
                                            defaultValue: 'Đã hết hạn: {{count}}',
                                        })}
                                    </Tag>
                                )}
                            </div>

                            <div className="client-expiring-controls">
                                <div className="client-expiring-sort-menu" ref={sortMenuRef}>
                                    <button
                                        type="button"
                                        className="client-expiring-sort-btn"
                                        title={t('client.expiring.sort_click_hint', 'Bấm để chọn mốc hiển thị')}
                                        aria-label={t('common.sort', 'Sort')}
                                        onClick={() => setSortMenuOpen((prev) => !prev)}
                                    >
                                        <ArrowUpDown size={14} />
                                    </button>

                                    {sortMenuOpen && (
                                        <div className="client-expiring-sort-dropdown">
                                            {segmentOptions.map((option) => (
                                                <label key={option.key} className="client-expiring-sort-option">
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
                                    className="ui-button ui-button-outline client-expiring-refresh-btn"
                                    onClick={() =>
                                        confirm({
                                            title: t('common.confirm', 'Confirm'),
                                            content: t('client.expiring.confirm_refresh', 'Refresh expiring products?'),
                                            onConfirm: fetchDevices,
                                        })
                                    }
                                >
                                    <RefreshCw size={16} />
                                </button>
                            </div>
                        </div>
                    </div>
                }
            >
                <SimpleTable
                    columns={columns}
                    dataSource={expiringDevices}
                    loading={loading}
                    rowKey="_id"
                    pagination={{ pageSize: 12 }}
                    emptyText={<Empty description={t('client.expiring.empty', 'Chưa có thiết bị sắp hết hạn')} />}
                />
            </Card>
        </div>
    );
};

export default ClientExpiringProducts;
