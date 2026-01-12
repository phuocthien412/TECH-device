import React, { useEffect, useMemo, useState, lazy, Suspense } from 'react';
import { Card, Typography, Table, Space, Button, Row, Col, Empty, message, Modal, Grid, Spin } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { PieChartOutlined, ReloadOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import axiosClient from '../../api/axiosClient';
import type { CustomerRow, CustomerGroup, ApiResponse, Device } from '../../types/customer';
import AppPagination from '../../components/common/AppPagination';
import '../../styles/admin-customer-insights.css';

const { Title, Text } = Typography;

import { COLOR_PALETTE, KEY_ALIASES, detectBrandFromModel, detectCategoryFromModel } from '../../utils/analyticsConstants';

const CustomerPieChart = lazy(() => import('../../components/chart/CustomerPieChart'));

const CustomerInsights: React.FC = () => {
    const { t } = useTranslation();
    const [loading, setLoading] = useState(false);
    const [customers, setCustomers] = useState<CustomerGroup[]>([]);
    const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);
    const [detailVisible, setDetailVisible] = useState(false);
    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10,
        total: 0
    });

    const screens = Grid.useBreakpoint();
    const isMobile = !screens.md;

    const unknownLabels = useMemo(
        () => ({
            brand: t('cmp.customers.labels.unknown_brand'),
            category: t('cmp.customers.labels.unknown_category')
        }),
        [t]
    );

    const getSpecValue = (device: Device, key: string): string => {
        const raw = device.specs?.[key];
        if (raw === null || raw === undefined) return '';
        if (typeof raw === 'string') return raw.trim();
        if (typeof raw === 'number') return String(raw);
        return '';
    };

    const mapDeviceToRow = (device: Device): CustomerRow => {
        const getByKeys = (keys: string[]): string | undefined => {
            for (const key of keys) {
                const val = getSpecValue(device, key);
                if (val) return val;
            }
            return undefined;
        };

        const model = getByKeys(KEY_ALIASES.model) || device.name;
        const brand =
            device.brand ||
            getByKeys(KEY_ALIASES.brand) ||
            detectBrandFromModel(model);
        const category =
            device.category ||
            getByKeys(KEY_ALIASES.category) ||
            detectCategoryFromModel(model);

        return {
            customer: getByKeys(KEY_ALIASES.customer) || '',
            brand: brand || undefined,
            category: category || undefined,
            model
        };
    };

    const aggregateRows = (rows: CustomerRow[]): CustomerGroup[] => {
        const map = new Map<string, CustomerGroup>();

        rows.forEach((row) => {
            if (!row.customer) return;
            const key = row.customer;
            const existing = map.get(key) || {
                customer: key,
                total: 0,
                brands: {},
                categories: {}
            };

            const brandKey = row.brand || unknownLabels.brand;
            const categoryKey = row.category || unknownLabels.category;

            existing.total += 1;
            existing.brands[brandKey] = (existing.brands[brandKey] || 0) + 1;
            existing.categories[categoryKey] = (existing.categories[categoryKey] || 0) + 1;

            map.set(key, existing);
        });

        return Array.from(map.values()).sort((a, b) => a.customer.localeCompare(b.customer));
    };

    const fetchDevices = async () => {
        setLoading(true);
        try {
            const countResp = await axiosClient.get<ApiResponse<{ count: number }>>('/cmp/devices/count');
            const countData = countResp as unknown as ApiResponse<{ count: number }>;
            const total = countData.success ? countData.data.count : 0;

            const pageSize = 200;
            const devices: Device[] = [];
            const iterations = Math.max(1, Math.ceil(total / pageSize));

            for (let i = 0; i < iterations; i++) {
                const resp = await axiosClient.get<ApiResponse<Device[]>>('/cmp/devices', {
                    params: { skip: i * pageSize, limit: pageSize }
                });
                const apiData = resp as unknown as ApiResponse<Device[]>;
                if (apiData.success && Array.isArray(apiData.data)) {
                    devices.push(...apiData.data);
                }
            }

            const rows = devices.map(mapDeviceToRow).filter((row) => row.customer);
            if (!rows.length) {
                message.warning(t('cmp.customers.errors.no_rows'));
                setCustomers([]);
                setSelectedCustomer(null);
                setDetailVisible(false);
                return;
            }

            const grouped = aggregateRows(rows);
            setCustomers(grouped);
            setSelectedCustomer(grouped[0]?.customer ?? null);
            setPagination(prev => ({
                ...prev,
                current: 1,
                total: grouped.length
            }));
        } catch (error) {
            console.error('Failed to fetch devices for customer insights', error);
            message.error(t('cmp.customers.errors.parse_failed'));
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        fetchDevices();
    }, []);

    const columns: ColumnsType<CustomerGroup> = [
        {
            title: t('cmp.customers.table.customer'),
            dataIndex: 'customer',
            key: 'customer',
            render: (text) => <Text strong>{text}</Text>
        },
        {
            title: t('cmp.customers.table.total_devices'),
            dataIndex: 'total',
            key: 'total',
            width: 140
        },
        {
            title: t('cmp.customers.table.brand_count'),
            key: 'brandCount',
            width: 140,
            render: (_, record) => Object.keys(record.brands).length
        },
        {
            title: t('cmp.customers.table.category_count'),
            key: 'categoryCount',
            width: 160,
            render: (_, record) => Object.keys(record.categories).length
        },
        {
            title: t('cmp.customers.table.actions'),
            key: 'actions',
            width: 160,
            render: (_, record) => (
                <Button
                    type="link"
                    size="small"
                    icon={<PieChartOutlined />}
                    onClick={() => {
                        setSelectedCustomer(record.customer);
                        setDetailVisible(true);
                    }}
                >
                    {t('cmp.customers.table.view_charts')}
                </Button>
            )
        }
    ];

    const selectedData = useMemo(
        () => customers.find((item) => item.customer === selectedCustomer) || null,
        [customers, selectedCustomer]
    );

    const brandData = useMemo(
        () =>
            selectedData
                ? Object.entries(selectedData.brands).map(([name, value]) => ({ name, value }))
                : [],
        [selectedData]
    );

    const categoryData = useMemo(() => {
        if (!selectedData) return [];
        const sorted = Object.entries(selectedData.categories)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value);
        return sorted.slice(0, 8);
    }, [selectedData]);

    const pagedCustomers = useMemo(() => {
        const { current, pageSize } = pagination;
        const start = (current - 1) * pageSize;
        const end = start + pageSize;
        return customers.slice(start, end);
    }, [customers, pagination]);

    return (
        <div className={`customer-insights-container ${isMobile ? 'mobile' : ''}`}>
            <Card
                title={t('cmp.customers.title')}
                className={`customer-insights-card ${isMobile ? 'mobile' : ''}`}
                extra={
                    <Space>
                        <Button
                            icon={<ReloadOutlined />}
                            onClick={fetchDevices}
                            loading={loading}
                            size={isMobile ? 'small' : 'middle'}
                        >
                            {t('cmp.customers.actions.reload')}
                        </Button>
                    </Space>
                }
            >
                <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 12 : 16 }}>
                    <Table
                        bordered
                        loading={loading}
                        dataSource={pagedCustomers}
                        columns={columns}
                        rowKey={(record) => record.customer}
                        size={isMobile ? 'small' : 'middle'}
                        scroll={{ x: 'max-content' }}
                        pagination={false}
                        onRow={(record) => ({
                            onClick: () => {
                                setSelectedCustomer(record.customer);
                                setDetailVisible(true);
                            },
                            style: { cursor: 'pointer' }
                        })}
                    />
                    <AppPagination
                        current={pagination.current}
                        pageSize={pagination.pageSize}
                        total={pagination.total}
                        showSizeChanger={!isMobile}
                        showQuickJumper={!isMobile}
                        showTotal={(total, range) =>
                            isMobile
                                ? `${total} items`
                                : `${range[0]}-${range[1]} of ${total} items`
                        }
                        onChange={(page, pageSize) => {
                            setPagination(prev => ({
                                ...prev,
                                current: page,
                                pageSize: pageSize || prev.pageSize
                            }));
                        }}
                        size={isMobile ? 'small' : 'default'}
                        align={isMobile ? 'center' : 'right'}
                        pageSizeOptions={[10, 20, 50, 100]}
                    />
                </div>
            </Card>

            <Modal
                open={detailVisible}
                title={selectedData?.customer || t('cmp.customers.title')}
                onCancel={() => setDetailVisible(false)}
                footer={[
                    <Button key="close" type="primary" onClick={() => setDetailVisible(false)}>
                        {t('common.close') || 'Close'}
                    </Button>
                ]}
                width={isMobile ? '100%' : 760}
                destroyOnHidden
            >
                {selectedData ? (
                    <Row gutter={[16, 16]}>
                        <Col xs={24} md={12}>
                            <Title level={5}>{t('cmp.customers.charts.brand')}</Title>
                            {brandData.length ? (
                                <div className="customer-insights-chart-container">
                                    <Suspense fallback={<div style={{ width: '100%', height: 280, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Spin /></div>}>
                                        <CustomerPieChart
                                            data={brandData}
                                            colors={COLOR_PALETTE}
                                            height={isMobile ? 220 : 280}
                                            outerRadius={isMobile ? 80 : 100}
                                            showTooltip
                                            legendProps={{ wrapperStyle: { fontSize: isMobile ? '12px' : '14px' } }}
                                        />
                                    </Suspense>
                                </div>
                            ) : (
                                <Empty description={t('cmp.customers.labels.no_brand_data')} />
                            )}
                        </Col>

                        <Col xs={24} md={12}>
                            <Title level={5}>{t('cmp.customers.charts.category')}</Title>
                            {categoryData.length ? (
                                <div className="customer-insights-chart-container">
                                    <Suspense fallback={<div style={{ width: '100%', height: 280, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Spin /></div>}>
                                        <CustomerPieChart
                                            data={categoryData}
                                            colors={COLOR_PALETTE}
                                            height={isMobile ? 220 : 280}
                                            outerRadius={isMobile ? 80 : 100}
                                            showTooltip
                                            legendProps={{ wrapperStyle: { fontSize: isMobile ? '12px' : '14px' } }}
                                        />
                                    </Suspense>
                                </div>
                            ) : (
                                <Empty description={t('cmp.customers.labels.no_category_data')} />
                            )}
                        </Col>
                    </Row>
                ) : (
                    <Empty description={t('cmp.customers.empty_state')} />
                )}
            </Modal>
        </div>
    );
};

export default CustomerInsights;
