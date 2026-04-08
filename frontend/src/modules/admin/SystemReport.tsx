import React, { useCallback, useMemo, useState } from 'react';
import { BarChart3, Download, FileJson, FileSpreadsheet, RefreshCw } from 'lucide-react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import dayjs from 'dayjs';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Spinner from '../../components/ui/Spinner';
import { useNotify } from '../../hooks/useNotify';
import '../../styles/admin/system-report/admin-system-report.css';

type ApiResponse<T> = {
    data: T;
    success?: boolean;
    message?: string;
};

type SimpleItem = {
    name?: string;
    service_status?: string;
    is_active?: boolean;
    created_at?: string;
    [key: string]: unknown;
};

type EndpointResult<T> = {
    data: T;
    ok: boolean;
    error?: string;
};

type StatCard = {
    key: string;
    label: string;
    value: number;
};

type CountRow = {
    name: string;
    value: number;
};

type ReportSummary = {
    generatedAt: string;
    overview: StatCard[];
    moduleBreakdown: CountRow[];
    serviceStatusBreakdown: CountRow[];
    monthOptions: string[];
    inaccessibleEndpoints: string[];
};

type MonthlyChartRow = {
    month: string;
    srl: number;
    cmp: number;
};

type EndpointConfig = {
    key: string;
    label: string;
    path: string;
};

const ENDPOINTS: EndpointConfig[] = [
    { key: 'stats', label: 'Admin stats', path: '/admin/stats' },
    { key: 'users', label: 'Users', path: '/users?limit=10000' },
    { key: 'employees', label: 'Employees', path: '/employees?limit=10000' },
    { key: 'brands', label: 'Brands', path: '/brands?limit=10000' },
    { key: 'categories', label: 'Categories', path: '/categories?limit=10000' },
    { key: 'srlDevices', label: 'SRL devices', path: '/srl/devices?limit=10000' },
    { key: 'cmpDevices', label: 'CMP devices', path: '/cmp/devices?limit=10000' },
];

const asList = <T,>(value: unknown): T[] => {
    if (Array.isArray(value)) return value as T[];
    return [];
};

const MONTH_FORMAT = 'YYYY-MM';

const monthKeyFromDate = (value?: string): string | null => {
    if (!value) return null;
    const parsed = dayjs(value);
    if (!parsed.isValid()) return null;
    return parsed.format(MONTH_FORMAT);
};

const createLastMonths = (total = 18): string[] => {
    const now = dayjs().startOf('month');
    return Array.from({ length: total }, (_, idx) => now.subtract(total - 1 - idx, 'month').format(MONTH_FORMAT));
};

const aggregateMonthlyCounts = (items: SimpleItem[], monthPool: string[]): Map<string, number> => {
    const map = new Map<string, number>(monthPool.map((month) => [month, 0]));
    items.forEach((item) => {
        const key = monthKeyFromDate(item.created_at);
        if (!key || !map.has(key)) return;
        map.set(key, (map.get(key) || 0) + 1);
    });
    return map;
};

const toCountRows = (input: Map<string, number>): CountRow[] => {
    return Array.from(input.entries())
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value);
};

const aggregateBy = (items: SimpleItem[], field: keyof SimpleItem, fallback: string): CountRow[] => {
    const grouped = new Map<string, number>();
    items.forEach((item) => {
        const raw = item[field];
        const key = typeof raw === 'string' && raw.trim() ? raw.trim() : fallback;
        grouped.set(key, (grouped.get(key) || 0) + 1);
    });
    return toCountRows(grouped);
};

const extractError = (error: unknown): string => {
    if (!error || typeof error !== 'object') return 'Unknown error';
    const err = error as { message?: string; response?: { data?: { message?: string; detail?: string } } };
    return err.response?.data?.detail || err.response?.data?.message || err.message || 'Unknown error';
};

const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
};

const asEndpointResult = <T,>(result: PromiseSettledResult<unknown>): EndpointResult<T> => {
    if (result.status === 'fulfilled') {
        const value = result.value as ApiResponse<T>;
        return { data: value?.data as T, ok: true };
    }
    return {
        data: null as T,
        ok: false,
        error: extractError(result.reason),
    };
};

const SystemReport: React.FC = () => {
    const { t } = useTranslation();
    const { notify, contextHolder } = useNotify();

    const [loading, setLoading] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [summary, setSummary] = useState<ReportSummary | null>(null);
    const [selectedMonth, setSelectedMonth] = useState(dayjs().format(MONTH_FORMAT));
    const [compareRange, setCompareRange] = useState<1 | 3>(3);
    const [srlMonthly, setSrlMonthly] = useState<Map<string, number>>(new Map());
    const [cmpMonthly, setCmpMonthly] = useState<Map<string, number>>(new Map());
    const fetchingRef = React.useRef(false);

    const fetchSummary = useCallback(async () => {
        if (fetchingRef.current) return;
        fetchingRef.current = true;
        setLoading(true);
        try {
            const settled = await Promise.allSettled(ENDPOINTS.map((item) => axiosClient.get(item.path)));
            const mapped = ENDPOINTS.reduce<Record<string, EndpointResult<unknown>>>((acc, endpoint, index) => {
                acc[endpoint.key] = asEndpointResult<unknown>(settled[index]);
                return acc;
            }, {});

            const users = asList<SimpleItem>(mapped.users.data);
            const employees = asList<SimpleItem>(mapped.employees.data);
            const brands = asList<SimpleItem>(mapped.brands.data);
            const categories = asList<SimpleItem>(mapped.categories.data);
            const srlDevices = asList<SimpleItem>(mapped.srlDevices.data);
            const cmpDevices = asList<SimpleItem>(mapped.cmpDevices.data);
            const stats = (mapped.stats.data || {}) as { users?: number; devices?: number };

            const activeUsers = users.filter((item) => item.is_active === true).length;
            const inactiveUsers = Math.max(users.length - activeUsers, 0);
            const activeEmployees = employees.filter((item) => item.is_active === true).length;
            const inactiveEmployees = Math.max(employees.length - activeEmployees, 0);
            const monthOptions = createLastMonths(18);
            const srlMap = aggregateMonthlyCounts(srlDevices, monthOptions);
            const cmpMap = aggregateMonthlyCounts(cmpDevices, monthOptions);
            setSrlMonthly(srlMap);
            setCmpMonthly(cmpMap);

            if (!monthOptions.includes(selectedMonth)) {
                setSelectedMonth(monthOptions[monthOptions.length - 1]);
            }

            const overview: StatCard[] = [
                { key: 'users_total', label: t('admin.reports.users_total', 'Tổng user'), value: stats.users ?? users.length },
                { key: 'users_active', label: t('admin.reports.users_active', 'User đang hoạt động'), value: activeUsers },
                { key: 'users_inactive', label: t('admin.reports.users_inactive', 'User ngưng hoạt động'), value: inactiveUsers },
                { key: 'employees_total', label: t('admin.reports.employees_total', 'Tổng nhân viên'), value: employees.length },
                { key: 'employees_active', label: t('admin.reports.employees_active', 'Nhân viên hoạt động'), value: activeEmployees },
                { key: 'employees_inactive', label: t('admin.reports.employees_inactive', 'Nhân viên ngưng hoạt động'), value: inactiveEmployees },
                { key: 'srl_devices_total', label: t('admin.reports.srl_devices_total', 'Thiết bị SRL'), value: stats.devices ?? srlDevices.length },
                { key: 'cmp_devices_total', label: t('admin.reports.cmp_devices_total', 'Thiết bị CMP'), value: cmpDevices.length },
                { key: 'brands_total', label: t('admin.reports.brands_total', 'Thương hiệu'), value: brands.length },
                { key: 'categories_total', label: t('admin.reports.categories_total', 'Danh mục'), value: categories.length },
            ];

            const moduleBreakdown: CountRow[] = [
                { name: t('admin.reports.module.users', 'Users'), value: users.length },
                { name: t('admin.reports.module.employees', 'Employees'), value: employees.length },
                { name: t('admin.reports.module.srl_devices', 'SRL devices'), value: srlDevices.length },
                { name: t('admin.reports.module.cmp_devices', 'CMP devices'), value: cmpDevices.length },
                { name: t('admin.reports.module.brands', 'Brands'), value: brands.length },
                { name: t('admin.reports.module.categories', 'Categories'), value: categories.length },
            ];

            const serviceStatusBreakdown = aggregateBy(srlDevices, 'service_status', t('admin.reports.unknown', 'Không rõ'));

            const inaccessibleEndpoints = ENDPOINTS
                .filter((endpoint) => !mapped[endpoint.key]?.ok)
                .map((endpoint) => `${endpoint.label}: ${mapped[endpoint.key].error || 'N/A'}`);

            setSummary({
                generatedAt: dayjs().format('YYYY-MM-DD HH:mm:ss'),
                overview,
                moduleBreakdown,
                serviceStatusBreakdown,
                monthOptions,
                inaccessibleEndpoints,
            });

            if (inaccessibleEndpoints.length > 0) {
                notify(
                    'warning',
                    t('common.warning'),
                    t('admin.reports.partial_data', 'Một số nguồn dữ liệu không truy cập được, báo cáo vẫn hiển thị phần còn lại.'),
                );
            }
        } catch (error) {
            console.error(error);
            notify('error', t('common.error'), t('admin.reports.fetch_error', 'Không thể tải báo cáo tổng hợp'));
        } finally {
            setLoading(false);
            fetchingRef.current = false;
        }
    }, [notify, selectedMonth, t]);

    const comparison = useMemo(() => {
        if (!summary) {
            return {
                chartRows: [] as MonthlyChartRow[],
                currentSrl: 0,
                previousSrl: 0,
                currentCmp: 0,
                previousCmp: 0,
            };
        }

        const end = dayjs(`${selectedMonth}-01`).startOf('month');
        const chartRows: MonthlyChartRow[] = [];
        const chartSpanMonths = compareRange === 1 ? 2 : compareRange;

        for (let index = chartSpanMonths - 1; index >= 0; index -= 1) {
            const month = end.subtract(index, 'month').format(MONTH_FORMAT);
            chartRows.push({
                month,
                srl: srlMonthly.get(month) || 0,
                cmp: cmpMonthly.get(month) || 0,
            });
        }

        let currentSrl = 0;
        let currentCmp = 0;
        let previousSrl = 0;
        let previousCmp = 0;

        for (let index = compareRange - 1; index >= 0; index -= 1) {
            const month = end.subtract(index, 'month').format(MONTH_FORMAT);
            currentSrl += srlMonthly.get(month) || 0;
            currentCmp += cmpMonthly.get(month) || 0;
        }

        for (let index = compareRange * 2 - 1; index >= compareRange; index -= 1) {
            const month = end.subtract(index, 'month').format(MONTH_FORMAT);
            previousSrl += srlMonthly.get(month) || 0;
            previousCmp += cmpMonthly.get(month) || 0;
        }

        return {
            chartRows,
            currentSrl,
            previousSrl,
            currentCmp,
            previousCmp,
        };
    }, [cmpMonthly, compareRange, selectedMonth, srlMonthly, summary]);

    const growthRate = (current: number, previous: number): string => {
        if (previous === 0 && current === 0) return '0%';
        if (previous === 0) return '+100%';
        const delta = ((current - previous) / previous) * 100;
        const prefix = delta > 0 ? '+' : '';
        return `${prefix}${delta.toFixed(1)}%`;
    };

    React.useEffect(() => {
        fetchSummary();
    }, [fetchSummary]);

    const flattenedRows = useMemo(() => {
        if (!summary) return [] as Array<{ section: string; key: string; value: string | number }>;

        const rows: Array<{ section: string; key: string; value: string | number }> = [];

        summary.overview.forEach((item) => {
            rows.push({ section: 'overview', key: item.label, value: item.value });
        });
        summary.moduleBreakdown.forEach((item) => {
            rows.push({ section: 'module_breakdown', key: item.name, value: item.value });
        });
        summary.serviceStatusBreakdown.forEach((item) => {
            rows.push({ section: 'service_status_breakdown', key: item.name, value: item.value });
        });
        comparison.chartRows.forEach((item) => {
            rows.push({ section: 'monthly_comparison', key: `${item.month} SRL`, value: item.srl });
            rows.push({ section: 'monthly_comparison', key: `${item.month} CMP`, value: item.cmp });
        });

        if (summary.inaccessibleEndpoints.length) {
            summary.inaccessibleEndpoints.forEach((item) => {
                rows.push({ section: 'inaccessible_endpoints', key: item, value: 'blocked' });
            });
        }

        return rows;
    }, [comparison.chartRows, summary]);

    const handleExportJson = async () => {
        if (!summary) return;
        setExporting(true);
        try {
            const json = JSON.stringify(summary, null, 2);
            const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
            downloadBlob(blob, `admin-summary-report-${dayjs().format('YYYYMMDD-HHmmss')}.json`);
            notify('success', t('common.success'), t('admin.reports.export_json_success', 'Xuất JSON thành công'));
        } catch (error) {
            console.error(error);
            notify('error', t('common.error'), t('admin.reports.export_error', 'Xuất báo cáo thất bại'));
        } finally {
            setExporting(false);
        }
    };

    const handleExportCsv = async () => {
        if (!summary) return;
        setExporting(true);
        try {
            const header = ['Section', 'Metric', 'Value'];
            const lines = [header, ...flattenedRows.map((row) => [row.section, String(row.key), String(row.value)])]
                .map((cells) => cells.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
                .join('\n');

            const blob = new Blob([lines], { type: 'text/csv;charset=utf-8;' });
            downloadBlob(blob, `admin-summary-report-${dayjs().format('YYYYMMDD-HHmmss')}.csv`);
            notify('success', t('common.success'), t('admin.reports.export_csv_success', 'Xuất CSV thành công'));
        } catch (error) {
            console.error(error);
            notify('error', t('common.error'), t('admin.reports.export_error', 'Xuất báo cáo thất bại'));
        } finally {
            setExporting(false);
        }
    };

    const handleExportExcel = async () => {
        if (!summary) return;
        setExporting(true);
        try {
            const excel = await import('exceljs');
            const ExcelJS = excel.default || excel;
            const workbook = new ExcelJS.Workbook();
            workbook.creator = 'TECH-device';
            workbook.created = new Date();

            const overviewSheet = workbook.addWorksheet('Overview');
            overviewSheet.columns = [
                { header: 'Metric', key: 'metric', width: 40 },
                { header: 'Value', key: 'value', width: 20 },
            ];
            summary.overview.forEach((item) => {
                overviewSheet.addRow({ metric: item.label, value: item.value });
            });

            const detailsSheet = workbook.addWorksheet('Details');
            detailsSheet.columns = [
                { header: 'Section', key: 'section', width: 30 },
                { header: 'Metric', key: 'metric', width: 40 },
                { header: 'Value', key: 'value', width: 20 },
            ];
            flattenedRows.forEach((row) => {
                detailsSheet.addRow({ section: row.section, metric: row.key, value: row.value });
            });

            const compareSheet = workbook.addWorksheet('Comparison');
            compareSheet.columns = [
                { header: 'Month', key: 'month', width: 16 },
                { header: 'SRL devices', key: 'srl', width: 18 },
                { header: 'CMP devices', key: 'cmp', width: 18 },
            ];
            comparison.chartRows.forEach((row) => {
                compareSheet.addRow({ month: row.month, srl: row.srl, cmp: row.cmp });
            });

            const metaSheet = workbook.addWorksheet('Meta');
            metaSheet.columns = [
                { header: 'Key', key: 'key', width: 32 },
                { header: 'Value', key: 'value', width: 56 },
            ];
            metaSheet.addRow({ key: 'Generated At', value: summary.generatedAt });
            metaSheet.addRow({ key: 'Compare range (months)', value: compareRange });
            metaSheet.addRow({ key: 'Selected month', value: selectedMonth });
            metaSheet.addRow({ key: 'Inaccessible Endpoints', value: summary.inaccessibleEndpoints.length });
            summary.inaccessibleEndpoints.forEach((endpoint) => {
                metaSheet.addRow({ key: 'Endpoint Issue', value: endpoint });
            });

            const buffer = await workbook.xlsx.writeBuffer();
            const blob = new Blob([buffer], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            });
            downloadBlob(blob, `admin-summary-report-${dayjs().format('YYYYMMDD-HHmmss')}.xlsx`);
            notify('success', t('common.success'), t('admin.reports.export_excel_success', 'Xuất Excel thành công'));
        } catch (error) {
            console.error(error);
            notify('error', t('common.error'), t('admin.reports.export_error', 'Xuất báo cáo thất bại'));
        } finally {
            setExporting(false);
        }
    };

    return (
        <div className="admin-system-report-container">
            {contextHolder}

            <div className="admin-system-report-header">
                <div>
                    <h2 className="admin-system-report-title">
                        <BarChart3 size={20} />
                        {t('admin.reports.title', 'Báo cáo tổng hợp hệ thống')}
                    </h2>
                    <p className="admin-system-report-subtitle">
                        {t('admin.reports.subtitle', 'Tổng hợp nhanh dữ liệu vận hành và xu hướng so sánh thiết bị theo tháng.')}
                    </p>
                </div>

                <div className="admin-system-report-actions">
                    <Button
                        variant="outline"
                        icon={<RefreshCw size={16} />}
                        onClick={fetchSummary}
                        loading={loading}
                    >
                        {t('common.refresh', 'Làm mới')}
                    </Button>
                    <Button
                        variant="outline"
                        icon={<FileSpreadsheet size={16} />}
                        onClick={handleExportExcel}
                        disabled={!summary}
                        loading={exporting}
                    >
                        {t('admin.reports.export_excel', 'Xuất Excel')}
                    </Button>
                    <Button
                        variant="outline"
                        icon={<Download size={16} />}
                        onClick={handleExportCsv}
                        disabled={!summary}
                        loading={exporting}
                    >
                        {t('admin.reports.export_csv', 'Xuất CSV')}
                    </Button>
                    <Button
                        variant="outline"
                        icon={<FileJson size={16} />}
                        onClick={handleExportJson}
                        disabled={!summary}
                        loading={exporting}
                    >
                        {t('admin.reports.export_json', 'Xuất JSON')}
                    </Button>
                </div>
            </div>

            {loading && !summary ? (
                <div className="admin-system-report-loading">
                    <Spinner size={36} label={t('common.loading')} />
                </div>
            ) : (
                <>
                    <Card className="admin-system-report-meta-card">
                        <div className="admin-system-report-meta">
                            <strong>{t('admin.reports.generated_at', 'Thời điểm tạo báo cáo')}:</strong>
                            <span>{summary?.generatedAt || '-'}</span>
                        </div>
                    </Card>

                    <Card title={t('admin.reports.compare_title', 'Sơ đồ so sánh theo tháng')} className="admin-system-report-compare-card">
                        <div className="admin-system-report-compare-toolbar">
                            <div className="admin-system-report-compare-range">
                                <button
                                    type="button"
                                    className={`admin-system-report-range-btn is-one ${compareRange === 1 ? 'is-active' : ''}`}
                                    onClick={() => setCompareRange(1)}
                                >
                                    {t('admin.reports.compare_1m', 'So sánh 1 tháng')}
                                </button>
                                <button
                                    type="button"
                                    className={`admin-system-report-range-btn is-three ${compareRange === 3 ? 'is-active' : ''}`}
                                    onClick={() => setCompareRange(3)}
                                >
                                    {t('admin.reports.compare_3m', 'So sánh 3 tháng')}
                                </button>
                            </div>

                            <label className="admin-system-report-month-picker">
                                <span>{t('admin.reports.select_month', 'Chọn tháng')}</span>
                                <input
                                    type="month"
                                    value={selectedMonth}
                                    min={summary?.monthOptions[0]}
                                    max={summary?.monthOptions[summary.monthOptions.length - 1]}
                                    onChange={(event) => setSelectedMonth(event.target.value)}
                                />
                            </label>
                        </div>

                        <div className="admin-system-report-compare-metrics">
                            <div className="admin-system-report-compare-metric">
                                <div className="admin-system-report-compare-label">{t('admin.reports.srl_devices_total', 'Thiết bị SRL')}</div>
                                <div className="admin-system-report-compare-value">{comparison.currentSrl.toLocaleString()}</div>
                                <div className="admin-system-report-compare-trend">{growthRate(comparison.currentSrl, comparison.previousSrl)}</div>
                            </div>
                            <div className="admin-system-report-compare-metric">
                                <div className="admin-system-report-compare-label">{t('admin.reports.cmp_devices_total', 'Thiết bị CMP')}</div>
                                <div className="admin-system-report-compare-value">{comparison.currentCmp.toLocaleString()}</div>
                                <div className="admin-system-report-compare-trend">{growthRate(comparison.currentCmp, comparison.previousCmp)}</div>
                            </div>
                        </div>

                        <div className="admin-system-report-chart-wrap">
                            <ResponsiveContainer width="100%" height={280}>
                                <LineChart data={comparison.chartRows}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                    <XAxis dataKey="month" />
                                    <YAxis allowDecimals={false} />
                                    <Tooltip />
                                    <Legend />
                                    <Line
                                        type="monotone"
                                        dataKey="srl"
                                        name="SRL"
                                        stroke="#1890ff"
                                        strokeWidth={2}
                                        dot={{ r: 4 }}
                                        activeDot={{ r: 6 }}
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="cmp"
                                        name="CMP"
                                        stroke="#52c41a"
                                        strokeWidth={2}
                                        dot={{ r: 4 }}
                                        activeDot={{ r: 6 }}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </Card>

                    <div className="admin-system-report-grid">
                        {summary?.overview.map((item) => (
                            <Card key={item.key} className="admin-system-report-stat-card">
                                <div className="admin-system-report-stat-label">{item.label}</div>
                                <div className="admin-system-report-stat-value">{item.value.toLocaleString()}</div>
                            </Card>
                        ))}
                    </div>

                    <div className="admin-system-report-sections">
                        <Card title={t('admin.reports.module_breakdown', 'Theo module')} className="admin-system-report-table-card">
                            <table className="admin-system-report-table">
                                <thead>
                                    <tr>
                                        <th>{t('common.name', 'Tên')}</th>
                                        <th>{t('common.total', 'Tổng')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {summary?.moduleBreakdown.map((item) => (
                                        <tr key={item.name}>
                                            <td>{item.name}</td>
                                            <td>{item.value.toLocaleString()}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </Card>

                        <Card title={t('admin.reports.service_status_breakdown', 'Trạng thái dịch vụ thiết bị SRL')} className="admin-system-report-table-card">
                            <table className="admin-system-report-table">
                                <thead>
                                    <tr>
                                        <th>{t('common.service_status', 'Trạng thái dịch vụ')}</th>
                                        <th>{t('common.total', 'Tổng')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {summary?.serviceStatusBreakdown.map((item) => (
                                        <tr key={item.name}>
                                            <td>{item.name}</td>
                                            <td>{item.value.toLocaleString()}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </Card>

                    </div>

                    {!!summary?.inaccessibleEndpoints.length && (
                        <Card title={t('admin.reports.inaccessible_sources', 'Nguồn dữ liệu chưa truy cập được')} className="admin-system-report-warning-card">
                            <ul className="admin-system-report-warning-list">
                                {summary.inaccessibleEndpoints.map((item) => (
                                    <li key={item}>{item}</li>
                                ))}
                            </ul>
                        </Card>
                    )}
                </>
            )}
        </div>
    );
};

export default SystemReport;