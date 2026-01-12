import React, { useEffect, useMemo, useState } from 'react';
import { Card, Table, Tag, Typography, Space, Button, Spin, Empty, Tooltip, Grid } from 'antd';
import { ClockCircleOutlined, ReloadOutlined, EyeOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import type { ApiResponse, Device } from '../../types/device';
import AppPagination from '../../components/common/AppPagination';

const { Title, Text } = Typography;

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
    const screens = Grid.useBreakpoint();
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

    const columns = [
        {
            title: t('admin.expiring.product'),
            dataIndex: 'name',
            key: 'product',
            render: (_: unknown, record: Device) => (
                <Space direction="vertical" size={0}>
                    <Text strong>{record.name}</Text>
                    <Space size="small">
                        {record.brand && <Tag color="blue">{record.brand}</Tag>}
                        {record.category && <Tag color="green">{record.category}</Tag>}
                    </Space>
                </Space>
            )
        },
        {
            title: t('admin.expiring.end_date'),
            dataIndex: 'endDateValue',
            key: 'end_date',
            width: 140,
            render: (value: string) => value || '-'
        },
        {
            title: t('admin.expiring.days_left'),
            dataIndex: 'daysRemaining',
            key: 'days_remaining',
            width: 140,
            defaultSortOrder: 'ascend' as const,
            sorter: (a: { daysRemaining: number | null }, b: { daysRemaining: number | null }) => {
                const aVal = a.daysRemaining === null ? Number.POSITIVE_INFINITY : a.daysRemaining;
                const bVal = b.daysRemaining === null ? Number.POSITIVE_INFINITY : b.daysRemaining;
                return aVal - bVal;
            },
            render: (_: unknown, record: { daysRemaining: number | null }) => {
                if (record.daysRemaining === null) return <Tag>-</Tag>;
                if (record.daysRemaining < 0) return <Tag color="red">{t('admin.expiring.expired')}</Tag>;
                if (record.daysRemaining <= 10) {
                    return <Tag color="red">{t('admin.expiring.soon_label', { days: record.daysRemaining })}</Tag>;
                }
                if (record.daysRemaining <= 90) {
                    return <Tag color="orange">{t('admin.expiring.soon_label', { days: record.daysRemaining })}</Tag>;
                }
                return <Tag color="green">{t('admin.expiring.active')}</Tag>;
            }
        },
        {
            title: t('client.shared.actions'),
            key: 'actions',
            width: 120,
            render: (_: unknown, record: Device) => (
                <Tooltip title={t('client.product_list.view_details_tooltip')}>
                    <Button type="link" icon={<EyeOutlined />} onClick={() => navigate(`/admin/cmp/devices/${record._id}`)}>
                        {t('client.product_list.view_button')}
                    </Button>
                </Tooltip>
            )
        }
    ];

    return (
        <div style={{ padding: screens.xs ? 12 : 24 }}>
            <Card
                style={{ borderRadius: 12 }}
                title={
                    <Space align="center" size="middle">
                        <ClockCircleOutlined style={{ color: '#fa8c16' }} />
                        <Title level={4} style={{ margin: 0 }}>
                            {t('admin.expiring.title')}
                        </Title>
                        <Tag color={expiringSoonCount > 0 ? 'orange' : 'default'}>
                            {t('admin.expiring.count_expiring', { count: expiringSoonCount })}
                        </Tag>
                        <Tag color={expiredCount > 0 ? 'red' : 'default'}>
                            {t('admin.expiring.count_expired', { count: expiredCount })}
                        </Tag>
                    </Space>
                }
                extra={
                    <Space>
                        <Button icon={<ReloadOutlined />} onClick={fetchDevices} />
                    </Space>
                }
            >
                <Text type="secondary">{t('admin.expiring.subtitle')}</Text>

                <Spin spinning={loading}>
                    <Table
                        style={{ marginTop: 16 }}
                        dataSource={pagedExpiringDevices}
                        columns={columns}
                        rowKey="_id"
                        pagination={false}
                        locale={{
                            emptyText: (
                                <Empty
                                    description={t('admin.expiring.empty')}
                                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                                />
                            )
                        }}
                        scroll={{ x: 'max-content' }}
                    />
                    <AppPagination
                        current={pagination.current}
                        pageSize={pagination.pageSize}
                        total={expiringDevices.length}
                        showSizeChanger={!screens.xs}
                        showTotal={(total) => `${total} ${t('client.product_list.items') || 'items'}`}
                        onChange={(page, pageSize) => {
                            setPagination({
                                current: page,
                                pageSize: pageSize || pagination.pageSize
                            });
                        }}
                        size={screens.xs ? 'small' : 'default'}
                        align={screens.xs ? 'center' : 'right'}
                    />
                </Spin>
            </Card>
        </div>
    );
};

export default ExpiringDevices;
