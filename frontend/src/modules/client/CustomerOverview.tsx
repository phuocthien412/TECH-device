import React, { useEffect, useMemo, useState, lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import {
    Users,
    Smartphone,
    Tag,
    Layers,
    PieChart,
    RefreshCw
} from 'lucide-react';

import { useSrlAllDevices } from '../../hooks/useSrlDevices';
import type { CustomerRow, CustomerGroup, Device } from '../../types/customer';
import { COLOR_PALETTE, KEY_ALIASES, detectBrandFromModel, detectCategoryFromModel } from '../../utils/analyticsConstants';

// Custom UI Components
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Space from '../../components/ui/Space';
import Modal from '../../components/ui/Modal';
import Empty from '../../components/ui/Empty';
import Spinner from '../../components/ui/Spinner';
import { SimpleTable, type ColumnType } from '../../components/common/SimpleTable';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import SearchActionInput from '../../components/common/SearchActionInput';
import { getSpecValue, getCustomerName } from '../../utils/commonHelpers';

const CustomerPieChart = lazy(() => import('../../components/chart/CustomerPieChart'));
const CustomerBarChart = lazy(() => import('../../components/chart/CustomerBarChart'));

const CustomerOverview: React.FC = () => {
    const { t } = useTranslation();
    useConfirmPopup(); // Imported as requested, avoiding unused variable error
    const [customers, setCustomers] = useState<CustomerGroup[]>([]);
    const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);
    const [detailVisible, setDetailVisible] = useState(false);
    const [activeBrandIndex, setActiveBrandIndex] = useState(0);
    const [activeCategoryIndex, setActiveCategoryIndex] = useState(0);
    const [searchText, setSearchText] = useState('');
    const [brandChartType, setBrandChartType] = useState<'pie' | 'bar'>('pie');
    const [categoryChartType, setCategoryChartType] = useState<'pie' | 'bar'>('pie');

    const unknownLabels = useMemo(
        () => ({
            brand: t('cmp.customers.labels.unknown_brand'),
            category: t('cmp.customers.labels.unknown_category')
        }),
        [t]
    );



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
            customer: getCustomerName(device) || '',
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

    const { data: devices = [], isLoading: loading, refetch: fetchDevices } = useSrlAllDevices();

    useEffect(() => {
        if (!devices || devices.length === 0) {
            setCustomers([]);
            setSelectedCustomer(null);
            setDetailVisible(false);
            if (!loading && devices.length === 0) {
                // To avoid flashing warning on initial load, maybe only warn if not loading
                // But honestly no need for toast here if empty initially.
            }
            return;
        }

        const rows = devices.map(mapDeviceToRow).filter((row) => row.customer);
        if (!rows.length) {
            setCustomers([]);
            setSelectedCustomer(null);
            setDetailVisible(false);
            return;
        }

        const grouped = aggregateRows(rows);
        setCustomers(grouped);
    }, [devices, loading]);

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

    const filteredCustomers = useMemo(() => {
        if (!searchText.trim()) return customers;
        const searchLower = searchText.toLowerCase();
        return customers.filter(c => {
            if (c.customer.toLowerCase().includes(searchLower)) return true;
            if (Object.keys(c.brands).some(b => b.toLowerCase().includes(searchLower))) return true;
            if (Object.keys(c.categories).some(cat => cat.toLowerCase().includes(searchLower))) return true;
            return false;
        });
    }, [customers, searchText]);

    const columns: ColumnType<CustomerGroup>[] = [
        {
            title: t('client.customer_insights.table.customer'),
            key: 'customer',
            dataIndex: 'customer',
            render: (text, record) => (
                <span
                    style={{ fontWeight: 600, color: 'var(--accent)', cursor: 'pointer' }}
                    onClick={() => {
                        setSelectedCustomer(record.customer);
                        setDetailVisible(true);
                    }}
                >
                    {text as string}
                </span>
            )
        },
        {
            title: t('client.customer_insights.table.total_devices'),
            key: 'total',
            dataIndex: 'total',
            sorter: (a, b) => a.total - b.total,
            width: 140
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
                    variant="text"
                    size="small"
                    icon={<PieChart size={14} />}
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

    const StatCard = ({ icon, label, value, color }: { icon: React.ReactNode, label: string, value: number, color: string }) => (
        <Card tone="default" className="stat-card">
            <Space>
                <div style={{ color }}>{icon}</div>
                <div>
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{label}</div>
                    <div style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.2, color: 'var(--text-primary)' }}>{value}</div>
                </div>
            </Space>
        </Card>
    );

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24, width: '100%' }}>
            {/* Hero Card */}
            <Card
                style={{ background: 'linear-gradient(120deg, var(--hover-bg) 0%, var(--border-color) 100%)' }}
            >
                <div style={{ padding: '8px 0' }}>
                    <h3 style={{ margin: '0 0 8px', fontSize: 24, fontWeight: 700, color: 'var(--text-primary)' }}>
                        {t('client.customer_insights.hero.title')}
                    </h3>
                    <p style={{ margin: '0 0 16px', color: 'var(--text-secondary)' }}>
                        {t('client.customer_insights.hero.subtitle')}
                    </p>
                    <Button
                        onClick={() => fetchDevices()}
                        disabled={loading}
                        variant="secondary"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
                    >
                        {loading ? <Spinner size={16} /> : <RefreshCw size={16} />}
                        {t('client.customer_insights.actions.reload')}
                    </Button>
                </div>
            </Card>

            {/* Stats Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
                <StatCard
                    icon={<Users size={24} />}
                    label={t('client.customer_insights.summary.customers')}
                    value={summary.customers}
                    color="#1890ff"
                />
                <StatCard
                    icon={<Smartphone size={24} />}
                    label={t('client.customer_insights.summary.devices')}
                    value={summary.devices}
                    color="#52c41a"
                />
                <StatCard
                    icon={<Tag size={24} />}
                    label={t('client.customer_insights.summary.brands')}
                    value={summary.brands}
                    color="#fa8c16"
                />
                <StatCard
                    icon={<Layers size={24} />}
                    label={t('client.customer_insights.summary.categories')}
                    value={summary.categories}
                    color="#722ed1"
                />
            </div>

            {/* Main Data Table */}
            <Card>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 16 }}>
                    <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: 'var(--text-primary)' }}>
                        {t('client.customer_insights.table.title')}
                    </h3>
                    <SearchActionInput
                        value={searchText}
                        onChange={setSearchText}
                        onClear={() => setSearchText('')}
                        onSearch={setSearchText}
                        placeholder={t('common.search', 'Search...')}
                        size="medium"
                    />
                </div>
                <SimpleTable
                    columns={columns}
                    dataSource={filteredCustomers}
                    loading={loading}
                    rowKey="customer"
                    pagination={{ pageSize: 8 }}
                />
            </Card>

            {/* Detail Modal */}
            <Modal
                open={detailVisible}
                title={selectedData?.customer || t('client.customer_insights.modal.title')}
                onClose={() => setDetailVisible(false)}
                confirmText=""
                cancelText=""
                width={800}
            >
                {selectedData ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 24, padding: '16px 0' }}>
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginBottom: 16, position: 'relative', width: '100%' }}>
                                <h5 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: 'var(--text-primary)' }}>
                                    {t('client.customer_insights.charts.brand')}
                                </h5>
                                <div style={{ position: 'absolute', right: 0, display: 'flex', background: 'var(--bg-secondary)', borderRadius: 20, padding: 2 }}>
                                    <button
                                        onClick={() => setBrandChartType('pie')}
                                        style={{ border: 'none', background: brandChartType === 'pie' ? 'var(--bg-card)' : 'transparent', color: brandChartType === 'pie' ? 'var(--text-primary)' : 'var(--text-secondary)', padding: '4px 12px', borderRadius: 18, fontSize: 12, cursor: 'pointer', transition: 'all 0.2s', boxShadow: brandChartType === 'pie' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}
                                    >Pie</button>
                                    <button
                                        onClick={() => setBrandChartType('bar')}
                                        style={{ border: 'none', background: brandChartType === 'bar' ? 'var(--bg-card)' : 'transparent', color: brandChartType === 'bar' ? 'var(--text-primary)' : 'var(--text-secondary)', padding: '4px 12px', borderRadius: 18, fontSize: 12, cursor: 'pointer', transition: 'all 0.2s', boxShadow: brandChartType === 'bar' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}
                                    >Bar</button>
                                </div>
                            </div>
                            {brandData.length ? (
                                <Suspense fallback={<div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><Spinner /></div>}>
                                    {brandChartType === 'pie' ? (
                                        <CustomerPieChart
                                            data={brandData}
                                            colors={COLOR_PALETTE}
                                            height={340}
                                            innerRadius={70}
                                            outerRadius={100}
                                            paddingAngle={4}
                                            activeIndex={activeBrandIndex}
                                            onSliceHover={setActiveBrandIndex}
                                            showLegend
                                            legendProps={{ verticalAlign: 'bottom', height: 36, iconType: 'circle' }}
                                            useActiveShape
                                        />
                                    ) : (
                                        <CustomerBarChart 
                                            data={brandData}
                                            colors={COLOR_PALETTE}
                                            height={340}
                                            showLegend={false}
                                        />
                                    )}
                                </Suspense>
                            ) : (
                                <Empty description={t('client.customer_insights.labels.no_brand_data')} />
                            )}
                        </div>

                        <div>
                            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginBottom: 16, position: 'relative', width: '100%' }}>
                                <h5 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: 'var(--text-primary)' }}>
                                    {t('client.customer_insights.charts.category')}
                                </h5>
                                <div style={{ position: 'absolute', right: 0, display: 'flex', background: 'var(--bg-secondary)', borderRadius: 20, padding: 2 }}>
                                    <button
                                        onClick={() => setCategoryChartType('pie')}
                                        style={{ border: 'none', background: categoryChartType === 'pie' ? 'var(--bg-card)' : 'transparent', color: categoryChartType === 'pie' ? 'var(--text-primary)' : 'var(--text-secondary)', padding: '4px 12px', borderRadius: 18, fontSize: 12, cursor: 'pointer', transition: 'all 0.2s', boxShadow: categoryChartType === 'pie' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}
                                    >Pie</button>
                                    <button
                                        onClick={() => setCategoryChartType('bar')}
                                        style={{ border: 'none', background: categoryChartType === 'bar' ? 'var(--bg-card)' : 'transparent', color: categoryChartType === 'bar' ? 'var(--text-primary)' : 'var(--text-secondary)', padding: '4px 12px', borderRadius: 18, fontSize: 12, cursor: 'pointer', transition: 'all 0.2s', boxShadow: categoryChartType === 'bar' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}
                                    >Bar</button>
                                </div>
                            </div>
                            {categoryData.length ? (
                                <Suspense fallback={<div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><Spinner /></div>}>
                                    {categoryChartType === 'pie' ? (
                                        <CustomerPieChart
                                            data={categoryData}
                                            colors={COLOR_PALETTE}
                                            height={340}
                                            innerRadius={70}
                                            outerRadius={100}
                                            paddingAngle={4}
                                            activeIndex={activeCategoryIndex}
                                            onSliceHover={setActiveCategoryIndex}
                                            showLegend
                                            legendProps={{ verticalAlign: 'bottom', height: 36, iconType: 'circle' }}
                                            useActiveShape
                                        />
                                    ) : (
                                        <CustomerBarChart 
                                            data={categoryData}
                                            colors={COLOR_PALETTE}
                                            height={340}
                                            showLegend={false}
                                        />
                                    )}
                                </Suspense>
                            ) : (
                                <Empty description={t('client.customer_insights.labels.no_category_data')} />
                            )}
                        </div>
                    </div>
                ) : (
                    <Empty description={t('client.customer_insights.empty_state')} />
                )}
            </Modal>
        </div>
    );
};

export default CustomerOverview;
