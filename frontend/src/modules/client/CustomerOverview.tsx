import React, { useEffect, useMemo, useState } from 'react';
import { Card, Typography, Table, Space, Button, Row, Col, Empty, message, Modal } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { ReloadOutlined, TeamOutlined, AppstoreOutlined, BarcodeOutlined, ClusterOutlined, PieChartOutlined } from '@ant-design/icons';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Sector } from 'recharts';
import { useTranslation } from 'react-i18next';
import axiosClient from '../../api/axiosClient';
import type { CustomerRow, CustomerGroup, ApiResponse, Device } from '../../types/customer';
import { COLOR_PALETTE, KEY_ALIASES, detectBrandFromModel, detectCategoryFromModel } from '../../utils/analyticsConstants';

const { Title, Text } = Typography;



const renderActiveShape = (props: any) => {
    const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill, payload, percent, value } = props;
    return (
        <g>
            <text x={cx} y={cy} dy={-16} textAnchor="middle" fill="#666" fontSize={14}>
                {payload.name}
            </text>
            <text x={cx} y={cy} dy={16} textAnchor="middle" fill="#333" fontSize={28} fontWeight={700}>
                {value}
            </text>
            <text x={cx} y={cy} dy={40} textAnchor="middle" fill="#999" fontSize={12}>
                {`(${(percent * 100).toFixed(1)}%)`}
            </text>
            <Sector
                cx={cx}
                cy={cy}
                innerRadius={innerRadius}
                outerRadius={outerRadius + 6}
                startAngle={startAngle}
                endAngle={endAngle}
                fill={fill}
            />
            <Sector
                cx={cx}
                cy={cy}
                startAngle={startAngle}
                endAngle={endAngle}
                innerRadius={innerRadius - 8}
                outerRadius={innerRadius - 4}
                fill={fill}
            />
        </g>
    );
};

const PieAny: any = Pie;

const CustomerOverview: React.FC = () => {
    const { t } = useTranslation();
    const [loading, setLoading] = useState(false);
    const [customers, setCustomers] = useState<CustomerGroup[]>([]);
    const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null); const [detailVisible, setDetailVisible] = useState(false);
    const [activeBrandIndex, setActiveBrandIndex] = useState(0);
    const [activeCategoryIndex, setActiveCategoryIndex] = useState(0);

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

        } catch (error) {
            console.error('Failed to fetch devices for customer overview', error);
            message.error(t('cmp.customers.errors.parse_failed'));
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        fetchDevices();
    }, []);

    const summary = useMemo(() => {
        const totalDevices = customers.reduce((sum, c) => sum + c.total, 0);
        const brandSet = new Set<string>();
        const categorySet = new Set<string>();
        customers.forEach((c) => {
            Object.keys(c.brands).forEach((b) => brandSet.add(b));
            Object.keys(c.categories).forEach((cat) => categorySet.add(cat));
        });
        return {
            customers: customers.length,
            devices: totalDevices,
            brands: brandSet.size,
            categories: categorySet.size
        };
    }, [customers]);

    const columns: ColumnsType<CustomerGroup> = [
        {
            title: t('client.customer_insights.table.customer'),
            dataIndex: 'customer',
            key: 'customer',
            render: (text) => <Text strong>{text}</Text>
        },
        {
            title: t('client.customer_insights.table.total_devices'),
            dataIndex: 'total',
            key: 'total',
            width: 140,
            sorter: (a, b) => a.total - b.total,
            defaultSortOrder: 'descend'
        },
        {
            title: t('client.customer_insights.table.brand_count'),
            key: 'brandCount',
            width: 140,
            render: (_, record) => Object.keys(record.brands).length
        },
        {
            title: t('client.customer_insights.table.category_count'),
            key: 'categoryCount',
            width: 160,
            render: (_, record) => Object.keys(record.categories).length
        },
        {
            title: t('client.customer_insights.table.actions'),
            key: 'actions',
            width: 150,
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
                    {t('client.customer_insights.table.view_charts')}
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

    return (
        <Space orientation="vertical" size="large" style={{ width: '100%' }}>
            <Card
                style={{ background: 'linear-gradient(120deg, #f0f5ff 0%, #f6ffed 100%)' }}
                styles={{ body: { padding: 24 } }}
            >
                <Space orientation="vertical" size={8}>
                    <Title level={3} style={{ margin: 0 }}>
                        {t('client.customer_insights.hero.title')}
                    </Title>
                    <Text type="secondary">{t('client.customer_insights.hero.subtitle')}</Text>
                    <Space size={[12, 12]} wrap>
                        <Button icon={<ReloadOutlined />} onClick={fetchDevices} loading={loading}>
                            {t('client.customer_insights.actions.reload')}
                        </Button>
                    </Space>
                </Space>
            </Card>

            <Row gutter={[16, 16]}>
                <Col xs={12} md={6}>
                    <Card variant="outlined">
                        <Space>
                            <TeamOutlined style={{ color: '#1890ff' }} />
                            <div>
                                <Text type="secondary">{t('client.customer_insights.summary.customers')}</Text>
                                <Title level={4} style={{ margin: 0 }}>{summary.customers}</Title>
                            </div>
                        </Space>
                    </Card>
                </Col>
                <Col xs={12} md={6}>
                    <Card variant="outlined">
                        <Space>
                            <BarcodeOutlined style={{ color: '#52c41a' }} />
                            <div>
                                <Text type="secondary">{t('client.customer_insights.summary.devices')}</Text>
                                <Title level={4} style={{ margin: 0 }}>{summary.devices}</Title>
                            </div>
                        </Space>
                    </Card>
                </Col>
                <Col xs={12} md={6}>
                    <Card variant="outlined">
                        <Space>
                            <AppstoreOutlined style={{ color: '#fa8c16' }} />
                            <div>
                                <Text type="secondary">{t('client.customer_insights.summary.brands')}</Text>
                                <Title level={4} style={{ margin: 0 }}>{summary.brands}</Title>
                            </div>
                        </Space>
                    </Card>
                </Col>
                <Col xs={12} md={6}>
                    <Card variant="outlined">
                        <Space>
                            <ClusterOutlined style={{ color: '#722ed1' }} />
                            <div>
                                <Text type="secondary">{t('client.customer_insights.summary.categories')}</Text>
                                <Title level={4} style={{ margin: 0 }}>{summary.categories}</Title>
                            </div>
                        </Space>
                    </Card>
                </Col>
            </Row>

            <Card title={t('client.customer_insights.table.title')} variant="outlined">
                <Table
                    bordered
                    loading={loading}
                    dataSource={customers}
                    columns={columns}
                    rowKey={(record) => record.customer}
                    pagination={{ pageSize: 8, hideOnSinglePage: true }}
                    onRow={(record) => ({
                        onClick: () => {
                            setSelectedCustomer(record.customer);
                            setDetailVisible(true);
                        },
                        style: { cursor: 'pointer' }
                    })}
                />
            </Card>

            <Modal
                open={detailVisible}
                title={selectedData?.customer || t('client.customer_insights.modal.title')}
                onCancel={() => setDetailVisible(false)}
                footer={[
                    <Button key="close" type="primary" onClick={() => setDetailVisible(false)}>
                        {t('common.close') || 'Close'}
                    </Button>
                ]}
                width={760}
                destroyOnHidden
            >
                {selectedData ? (
                    <Row gutter={[16, 16]}>
                        <Col xs={24} md={12}>
                            <Title level={5} style={{ marginBottom: 24, textAlign: 'center' }}>{t('client.customer_insights.charts.brand')}</Title>
                            {brandData.length ? (
                                <div style={{ width: '100%', height: 340 }}>
                                    <ResponsiveContainer>
                                        <PieChart>
                                            <PieAny
                                                activeIndex={activeBrandIndex}
                                                activeShape={renderActiveShape}
                                                data={brandData}
                                                dataKey="value"
                                                nameKey="name"
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={70}
                                                outerRadius={100}
                                                paddingAngle={4}
                                                onMouseEnter={(_: any, index: number) => setActiveBrandIndex(index)}
                                            >
                                                {brandData.map((_: any, index: number) => (
                                                    <Cell key={`cell-${index}`} fill={COLOR_PALETTE[index % COLOR_PALETTE.length]} stroke="none" />
                                                ))}
                                            </PieAny>
                                            <Legend verticalAlign="bottom" height={36} iconType="circle" />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                            ) : (
                                <Empty description={t('client.customer_insights.labels.no_brand_data')} />
                            )}
                        </Col>

                        <Col xs={24} md={12}>
                            <Title level={5} style={{ marginBottom: 24, textAlign: 'center' }}>{t('client.customer_insights.charts.category')}</Title>
                            {categoryData.length ? (
                                <div style={{ width: '100%', height: 340 }}>
                                    <ResponsiveContainer>
                                        <PieChart>
                                            <PieAny
                                                activeIndex={activeCategoryIndex}
                                                activeShape={renderActiveShape}
                                                data={categoryData}
                                                dataKey="value"
                                                nameKey="name"
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={70}
                                                outerRadius={100}
                                                paddingAngle={4}
                                                onMouseEnter={(_: any, index: number) => setActiveCategoryIndex(index)}
                                            >
                                                {categoryData.map((_: any, index: number) => (
                                                    <Cell key={`cell-${index}`} fill={COLOR_PALETTE[index % COLOR_PALETTE.length]} stroke="none" />
                                                ))}
                                            </PieAny>
                                            <Legend verticalAlign="bottom" height={36} iconType="circle" />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                            ) : (
                                <Empty description={t('client.customer_insights.labels.no_category_data')} />
                            )}
                        </Col>
                    </Row>
                ) : (
                    <Empty description={t('client.customer_insights.empty_state')} />
                )}
            </Modal>
        </Space >
    );
};

export default CustomerOverview;
