import React, { useEffect, useMemo, useState, lazy, Suspense } from 'react';
import { RefreshCw, PieChart, TrendingUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import axiosClient from '../../../api/axiosClient';
import type { CustomerRow, CustomerGroup, ApiResponse, Device } from '../../../types/customer';
import AppPagination from '../../../components/common/AppPagination';
import Card from '../../../components/ui/Card';
import Empty from '../../../components/ui/Empty';
import Spinner from '../../../components/ui/Spinner';
import { useNotify } from '../../../hooks/useNotify';
import { useConfirmPopup } from '../../../components/common/ConfirmPopup';
import '../../../styles/common/table/simple-table.css';
import '../../../styles/admin/customer-insights/admin-customer-insights.css';

import { COLOR_PALETTE, KEY_ALIASES, detectBrandFromModel, detectCategoryFromModel } from '../../../utils/analyticsConstants';

const CustomerPieChart = lazy(() => import('../../../components/chart/CustomerPieChart'));
const CustomerBarChart = lazy(() => import('../../../components/chart/CustomerBarChart'));

type Breakpoints = {
    sm: boolean;
    md: boolean;
};

const useBreakpoints = (): Breakpoints => {
    const [state, setState] = useState<Breakpoints>({
        sm: false,
        md: false,
    });

    useEffect(() => {
        const smQuery = window.matchMedia('(min-width: 576px)');
        const mdQuery = window.matchMedia('(min-width: 768px)');

        const update = () => {
            setState({
                sm: smQuery.matches,
                md: mdQuery.matches,
            });
        };

        update();

        smQuery.addEventListener?.('change', update);
        mdQuery.addEventListener?.('change', update);

        return () => {
            smQuery.removeEventListener?.('change', update);
            mdQuery.removeEventListener?.('change', update);
        };
    }, []);

    return state;
};

const CustomerInsights: React.FC = () => {
    const { t } = useTranslation();
    const { notify, contextHolder } = useNotify();
    const { confirm } = useConfirmPopup();
    const [loading, setLoading] = useState(false);
    const fetchingRef = React.useRef(false);
    const [customers, setCustomers] = useState<CustomerGroup[]>([]);
    const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);
    const [detailVisible, setDetailVisible] = useState(false);
    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10,
        total: 0,
    });
    const [activeBrandIndex, setActiveBrandIndex] = useState(0);
    const [activeCategoryIndex, setActiveCategoryIndex] = useState(0);
    const [brandChartType, setBrandChartType] = useState<'pie' | 'bar'>('pie');
    const [categoryChartType, setCategoryChartType] = useState<'pie' | 'bar'>('pie');

    const screens = useBreakpoints();
    const isMobile = !screens.md;

    const unknownLabels = useMemo(
        () => ({
            brand: t('cmp.customers.labels.unknown_brand'),
            category: t('cmp.customers.labels.unknown_category'),
        }),
        [t],
    );

    const getSpecValue = (device: Device, key: string): string => {
        const raw = device.display?.[key];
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
        const brand = device.brand || getByKeys(KEY_ALIASES.brand) || detectBrandFromModel(model);
        const category = device.category || getByKeys(KEY_ALIASES.category) || detectCategoryFromModel(model);

        return {
            customer: getByKeys(KEY_ALIASES.customer) || '',
            brand: brand || undefined,
            category: category || undefined,
            model,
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
                categories: {},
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
        if (fetchingRef.current) return;
        fetchingRef.current = true;
        setLoading(true);
        try {
            const countResp = await axiosClient.get<ApiResponse<{ count: number }>>('/srl/devices/count');
            const countData = countResp as unknown as ApiResponse<{ count: number }>;
            const total = countData.success ? countData.data.count : 0;

            const pageSize = 200;
            const devices: Device[] = [];
            const iterations = Math.max(1, Math.ceil(total / pageSize));

            for (let i = 0; i < iterations; i++) {
                const resp = await axiosClient.get<ApiResponse<Device[]>>('/srl/devices', {
                    params: { skip: i * pageSize, limit: pageSize },
                });
                const apiData = resp as unknown as ApiResponse<Device[]>;
                if (apiData.success && Array.isArray(apiData.data)) {
                    devices.push(...apiData.data);
                }
            }

            const rows = devices.map(mapDeviceToRow).filter((row) => row.customer);
            if (!rows.length) {
                notify('warning', t('common.warning', 'Warning'), t('cmp.customers.errors.no_rows'));
                setCustomers([]);
                setSelectedCustomer(null);
                setDetailVisible(false);
                return;
            }

            const grouped = aggregateRows(rows);
            setCustomers(grouped);
            setSelectedCustomer(grouped[0]?.customer ?? null);
            setPagination((prev) => ({
                ...prev,
                current: 1,
                total: grouped.length,
            }));
        } catch (error) {
            console.error('Failed to fetch devices for customer insights', error);
            notify('error', t('common.error'), t('cmp.customers.errors.parse_failed'));
        } finally {
            setLoading(false);
            fetchingRef.current = false;
        }
    };

    useEffect(() => {
        fetchDevices();
    }, []);

    const selectedData = useMemo(
        () => customers.find((item) => item.customer === selectedCustomer) || null,
        [customers, selectedCustomer],
    );

    const brandData = useMemo(
        () => (selectedData ? Object.entries(selectedData.brands).map(([name, value]) => ({ name, value })) : []),
        [selectedData],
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

    const handleReload = () => {
        confirm({
            title: t('cmp.customers.actions.reload'),
            content: t('cmp.customers.confirm_reload', 'Reload customer insights data?'),
            onConfirm: fetchDevices,
        });
    };

    return (
        <div className={`customer-insights-container ${isMobile ? 'mobile' : ''}`}>
            {contextHolder}
            <Card
                title={
                    <div className="customer-insights-header">
                        <div className="customer-insights-icon-wrapper">
                            <TrendingUp size={24} strokeWidth={2.5} />
                        </div>
                        <span className="customer-insights-title-text">
                            {t('cmp.customers.title')}
                        </span>
                    </div>
                }
                className={`customer-insights-card ${isMobile ? 'mobile' : ''}`}
                extra={
                    <button
                        type="button"
                        className="ui-button ui-button-outline"
                        onClick={handleReload}
                        disabled={loading}
                    >
                        <RefreshCw size={16} />
                        {t('cmp.customers.actions.reload')}
                    </button>
                }
            >
                <div className="customer-insights-body">
                    <div className="simple-table-container customer-insights-table">
                        <table className="simple-table">
                            <thead>
                                <tr>
                                    <th>{t('cmp.customers.table.customer')}</th>
                                    <th>{t('cmp.customers.table.total_devices')}</th>
                                    <th>{t('cmp.customers.table.brand_count')}</th>
                                    <th>{t('cmp.customers.table.category_count')}</th>
                                    <th>{t('cmp.customers.table.actions')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    <tr>
                                        <td colSpan={5} className="simple-table-loading">
                                            <Spinner size={28} label={t('common.loading', 'Loading')} />
                                        </td>
                                    </tr>
                                ) : pagedCustomers.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="simple-table-empty">
                                            <Empty description={t('cmp.customers.empty_state')} />
                                        </td>
                                    </tr>
                                ) : (
                                    pagedCustomers.map((record) => (
                                        <tr
                                            key={record.customer}
                                            className="customer-insights-row"
                                            onClick={() => {
                                                setSelectedCustomer(record.customer);
                                                setDetailVisible(true);
                                            }}
                                        >
                                            <td data-label={t('cmp.customers.table.customer')}>
                                                <span className="customer-insights-name">{record.customer}</span>
                                            </td>
                                            <td data-label={t('cmp.customers.table.total_devices')}>{record.total}</td>
                                            <td data-label={t('cmp.customers.table.brand_count')}>{Object.keys(record.brands).length}</td>
                                            <td data-label={t('cmp.customers.table.category_count')}>{Object.keys(record.categories).length}</td>
                                            <td data-label={t('cmp.customers.table.actions')}>
                                                <button
                                                    type="button"
                                                    className="ui-button ui-button-ghost customer-insights-link"
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        setSelectedCustomer(record.customer);
                                                        setDetailVisible(true);
                                                    }}
                                                >
                                                    <PieChart size={16} />
                                                    {t('cmp.customers.table.view_charts')}
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    <AppPagination
                        current={pagination.current}
                        pageSize={pagination.pageSize}
                        total={pagination.total}
                        showSizeChanger={!isMobile}
                        showQuickJumper={!isMobile}
                        showTotal={(total, range) =>
                            isMobile ? `${total} items` : `${range[0]}-${range[1]} of ${total} items`
                        }
                        onChange={(page, pageSize) => {
                            setPagination((prev) => ({
                                ...prev,
                                current: page,
                                pageSize: pageSize || prev.pageSize,
                            }));
                        }}
                        size={isMobile ? 'small' : 'default'}
                        align={isMobile ? 'center' : 'right'}
                        pageSizeOptions={[10, 20, 50, 100]}
                    />
                </div>
            </Card>

            {detailVisible && (
                <div className="ui-modal-backdrop" role="dialog" aria-modal="true">
                    <div className="ui-modal customer-insights-modal">
                        <div className="ui-modal-header">
                            <h3 className="ui-modal-title">
                                {selectedData?.customer || t('cmp.customers.title')}
                            </h3>
                            <button type="button" className="ui-modal-close" onClick={() => setDetailVisible(false)}>
                                ×
                            </button>
                        </div>
                        <div className="ui-modal-body">
                            {selectedData ? (
                                <div className="customer-insights-grid">
                                    <div className="customer-insights-panel">
                                        <div className="customer-insights-panel-title" style={{ position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center', marginTop: 10, width: '100%' }}>
                                            {t('cmp.customers.charts.brand')}
                                            <div style={{ position: 'absolute', right: 0, display: 'flex', background: 'var(--bg-secondary)', borderRadius: 20, padding: 2 }}>
                                                <button
                                                    onClick={() => setBrandChartType('pie')}
                                                    style={{ border: 'none', background: brandChartType === 'pie' ? 'var(--bg-card)' : 'transparent', color: brandChartType === 'pie' ? 'var(--text-primary)' : 'var(--text-secondary)', padding: '2px 10px', borderRadius: 18, fontSize: 11, cursor: 'pointer', transition: 'all 0.2s', boxShadow: brandChartType === 'pie' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}
                                                >Pie</button>
                                                <button
                                                    onClick={() => setBrandChartType('bar')}
                                                    style={{ border: 'none', background: brandChartType === 'bar' ? 'var(--bg-card)' : 'transparent', color: brandChartType === 'bar' ? 'var(--text-primary)' : 'var(--text-secondary)', padding: '2px 10px', borderRadius: 18, fontSize: 11, cursor: 'pointer', transition: 'all 0.2s', boxShadow: brandChartType === 'bar' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}
                                                >Bar</button>
                                            </div>
                                        </div>
                                        {brandData.length ? (
                                            <div className="customer-insights-chart-container">
                                                <Suspense
                                                    fallback={
                                                        <div className="customer-insights-chart-loading">
                                                            <Spinner size={28} />
                                                        </div>
                                                    }
                                                >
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
                                            </div>
                                        ) : (
                                            <Empty description={t('cmp.customers.labels.no_brand_data')} />
                                        )}
                                    </div>

                                    <div className="customer-insights-panel">
                                        <div className="customer-insights-panel-title" style={{ position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center', marginTop: 10, width: '100%' }}>
                                            {t('cmp.customers.charts.category')}
                                            <div style={{ position: 'absolute', right: 0, display: 'flex', background: 'var(--bg-secondary)', borderRadius: 20, padding: 2 }}>
                                                <button
                                                    onClick={() => setCategoryChartType('pie')}
                                                    style={{ border: 'none', background: categoryChartType === 'pie' ? 'var(--bg-card)' : 'transparent', color: categoryChartType === 'pie' ? 'var(--text-primary)' : 'var(--text-secondary)', padding: '2px 10px', borderRadius: 18, fontSize: 11, cursor: 'pointer', transition: 'all 0.2s', boxShadow: categoryChartType === 'pie' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}
                                                >Pie</button>
                                                <button
                                                    onClick={() => setCategoryChartType('bar')}
                                                    style={{ border: 'none', background: categoryChartType === 'bar' ? 'var(--bg-card)' : 'transparent', color: categoryChartType === 'bar' ? 'var(--text-primary)' : 'var(--text-secondary)', padding: '2px 10px', borderRadius: 18, fontSize: 11, cursor: 'pointer', transition: 'all 0.2s', boxShadow: categoryChartType === 'bar' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}
                                                >Bar</button>
                                            </div>
                                        </div>
                                        {categoryData.length ? (
                                            <div className="customer-insights-chart-container">
                                                <Suspense
                                                    fallback={
                                                        <div className="customer-insights-chart-loading">
                                                            <Spinner size={28} />
                                                        </div>
                                                    }
                                                >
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
                                            </div>
                                        ) : (
                                            <Empty description={t('cmp.customers.labels.no_category_data')} />
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <Empty description={t('cmp.customers.empty_state')} />
                            )}
                        </div>

                    </div>
                </div>
            )}
        </div>
    );
};

export default CustomerInsights;
