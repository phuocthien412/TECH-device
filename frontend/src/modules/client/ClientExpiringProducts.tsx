import React, { useEffect, useMemo, useState } from 'react';
import { Card, Table, Tag, Typography, Space, Grid, Button, Spin, Empty, Tooltip } from 'antd';
import { ReloadOutlined, EyeOutlined, WarningOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { ClientDevice, ApiResponse } from '../../types/client';

const { Title, Text } = Typography;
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
    const screens = Grid.useBreakpoint();

    const fetchDevices = async () => {
        setLoading(true);
        try {
            const response = await axiosClient.get<ApiResponse<ClientDevice[]>>('/cmp/devices', {
                params: { limit: 1000 }
            });
            const apiResponse = response as unknown as ApiResponse<ClientDevice[]>;
            setDevices(apiResponse.data || []);
        } catch (error) {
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
            .filter((d) => d.daysRemaining !== null && d.daysRemaining <= 90);
    }, [devices]);

    const columns = [
        {
            title: t('client.expiring.product', 'Sản phẩm'),
            key: 'product',
            width: screens.xs ? 260 : 320,
            render: (_: unknown, record: ClientDevice & { daysRemaining: number | null; endDateValue?: string }) => {
                const images: string[] = [];
                if (record.raw_data?.images && Array.isArray(record.raw_data.images)) {
                    record.raw_data.images.forEach((img: string) => {
                        if (img) images.push(getImageUrl(img));
                    });
                } else if (record.raw_data?.image) {
                    images.push(getImageUrl(record.raw_data.image));
                } else if ((record as ClientDevice).image) {
                    images.push(getImageUrl((record as ClientDevice).image));
                }
                const primaryImage = images.length > 0 ? images[0] : '/images/customer-logo.png';

                return (
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                        <div style={{ width: 52, height: 52, borderRadius: 10, overflow: 'hidden', background: '#f5f5f5', flexShrink: 0 }}>
                            <img
                                src={primaryImage}
                                alt={record.name}
                                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                                onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    if (target.src !== window.location.origin + '/images/customer-logo.png') {
                                        target.src = '/images/customer-logo.png';
                                    }
                                }}
                            />
                        </div>
                        <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 600, color: '#1f2937' }}>{record.name}</div>
                            <Space size={6} wrap>
                                {record.brand && <Tag color="blue">{record.brand}</Tag>}
                                {record.category && <Tag color="green">{record.category}</Tag>}
                            </Space>
                        </div>
                    </div>
                );
            }
        },
        {
            title: t('client.expiring.end_date', 'Ngày hết hạn'),
            key: 'end_date',
            width: 150,
            dataIndex: 'endDateValue',
            render: (value: string) => value || '-'
        },
        {
            title: t('client.expiring.days_left', 'Ngày còn lại'),
            key: 'days_remaining',
            width: 150,
            defaultSortOrder: 'ascend' as const,
            sorter: (a: { daysRemaining: number | null }, b: { daysRemaining: number | null }) => {
                const aValue = a.daysRemaining === null ? Number.POSITIVE_INFINITY : a.daysRemaining;
                const bValue = b.daysRemaining === null ? Number.POSITIVE_INFINITY : b.daysRemaining;
                return aValue - bValue;
            },
            render: (_: unknown, record: { daysRemaining: number | null }) => {
                if (record.daysRemaining === null) return <Text type="secondary">-</Text>;
                if (record.daysRemaining < 0) return <Tag color="red">{t('client.expiring.expired', 'Đã hết hạn')}</Tag>;
                if (record.daysRemaining <= 90) {
                    return (
                        <Tag color={record.daysRemaining <= 10 ? 'red' : 'orange'}>
                            {t('client.expiring.soon_label', { days: record.daysRemaining, defaultValue: `Còn ${record.daysRemaining} ngày` })}
                        </Tag>
                    );
                }
                return <Tag color="green">{t('client.expiring.active', 'Còn hạn')}</Tag>;
            }
        },
        {
            title: t('client.shared.actions'),
            key: 'actions',
            width: 140,
            render: (_: unknown, record: ClientDevice) => (
                <Space>
                    <Tooltip title={t('client.product_list.view_details_tooltip')}>
                        <Button
                            type="default"
                            size="small"
                            icon={<EyeOutlined />}
                            onClick={() => navigate(`/client/products/${record._id}`)}
                            style={{ borderRadius: 8 }}
                        >
                            {t('client.product_list.view_button')}
                        </Button>
                    </Tooltip>
                </Space>
            )
        }
    ];

    return (
        <div style={{ padding: screens.xs ? 12 : 24 }}>
            <Card
                style={{ borderRadius: 12 }}
                title={
                    <Space align="center" size="middle">
                        <WarningOutlined style={{ color: '#fa8c16' }} />
                        <Title level={3} style={{ margin: 0 }}>
                            {t('client.expiring.title', 'Sản phẩm sắp hết hạn')}
                        </Title>
                    </Space>
                }
                extra={
                    <Space>
                        <Button icon={<ReloadOutlined />} onClick={fetchDevices} />
                    </Space>
                }
            >
                <Text type="secondary">
                    {t(
                        'client.expiring.subtitle',
                        'Danh sách thiết bị còn 90 ngày (hoặc ít hơn) trước khi hết hạn bảo hành/hợp đồng.'
                    )}
                </Text>

                <Spin spinning={loading}>
                    <Table
                        style={{ marginTop: 16 }}
                        dataSource={expiringDevices}
                        columns={columns}
                        rowKey="_id"
                        pagination={{
                            pageSize: 10,
                            showSizeChanger: !screens.xs,
                            showTotal: (total) => `${total} ${t('client.product_list.items') || 'items'}`
                        }}
                        locale={{
                            emptyText: (
                                <Empty
                                    description={t('client.expiring.empty', 'Chưa có thiết bị sắp hết hạn')}
                                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                                />
                            )
                        }}
                        scroll={{
                            x: 'max-content'
                        }}
                    />
                </Spin>
            </Card>
        </div>
    );
};

export default ClientExpiringProducts;
