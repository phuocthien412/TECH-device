import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Eye, RefreshCw } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { ClientDevice, ApiResponse } from '../../types/client';
import Card from '../../components/ui/Card';
import Tag from '../../components/ui/Tag';
import Empty from '../../components/ui/Empty';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { SimpleTable, type ColumnType } from '../../components/common/SimpleTable';
import '../../styles/simple-table.css';
import '../../styles/client-expiring-products.css';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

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

const ClientExpiringProducts: React.FC = () => {
    const [devices, setDevices] = useState<ClientDevice[]>([]);
    const [loading, setLoading] = useState(false);
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { confirm } = useConfirmPopup();

    const fetchDevices = async () => {
        setLoading(true);
        try {
            const response = await axiosClient.get<ApiResponse<ClientDevice[]>>('/srl/devices', {
                params: { limit: 1000 },
            });
            const apiResponse = response as unknown as ApiResponse<ClientDevice[]>;
            setDevices(apiResponse.data || []);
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

    const expiringDevices = useMemo(() => {
        return devices
            .map((d) => {
                const end = (d.specs?.['End Date'] as string) || (d.specs?.['end_date'] as string) || '';
                const days = getDaysRemaining(end);
                return { ...d, daysRemaining: days, endDateValue: end };
            })
            .filter((d) => d.daysRemaining !== null && d.daysRemaining <= 90)
            .sort((a, b) => {
                const aVal = a.daysRemaining ?? Number.POSITIVE_INFINITY;
                const bVal = b.daysRemaining ?? Number.POSITIVE_INFINITY;
                return aVal - bVal;
            });
    }, [devices]);

    const columns: ColumnType<ClientDevice & { daysRemaining: number | null, endDateValue: string }>[] = useMemo(() => [
        {
            title: t('client.expiring.product', 'Sản phẩm'),
            key: 'product',
            render: (_: any, record) => {
                const images: string[] = [];
                if (record.raw_data?.images && Array.isArray(record.raw_data.images)) {
                    record.raw_data.images.forEach((img: string) => {
                        if (img) images.push(getImageUrl(img));
                    });
                } else if (record.raw_data?.image) {
                    images.push(getImageUrl(record.raw_data.image));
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
                } else if (record.daysRemaining <= 90) {
                    statusTone = record.daysRemaining <= 10 ? 'red' : 'orange';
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
                            <p>{t('client.expiring.subtitle', 'Danh sách thiết bị còn 90 ngày (hoặc ít hơn) trước khi hết hạn bảo hành/hợp đồng.')}</p>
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
