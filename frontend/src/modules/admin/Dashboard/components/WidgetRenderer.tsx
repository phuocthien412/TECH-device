import React, { Suspense, lazy } from 'react';
import { useTranslation } from 'react-i18next';
import { HardDrive, Zap, TrendingUp } from 'lucide-react';
import dayjs from 'dayjs';

import Card from '../../../../components/ui/Card';
import Tag from '../../../../components/ui/Tag';
import Progress from '../../../../components/ui/Progress';
import Empty from '../../../../components/ui/Empty';
import Spinner from '../../../../components/ui/Spinner';
import Avatar from '../../../../components/ui/Avatar';
import Divider from '../../../../components/ui/Divider';

import type { SystemStats, BrandSummary, CategorySummary, DeviceSummary } from '../../../../types/admin';
import type { WidgetId } from '../hooks/useDashboardLayout';

const DeviceGrowthChart = lazy(() => import('../../../../components/chart/DeviceGrowthChart'));
const StatusPieChart = lazy(() => import('../../../../components/chart/StatusPieChart'));

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL || '';

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const COLORS = ['#52c41a', '#ff4d4f'];

interface WidgetRendererProps {
    id: WidgetId;
    stats: SystemStats | null;
    brands: BrandSummary[];
    categories: CategorySummary[];
    activeBrands: number;
    activeCategories: number;
    totalDevices: number;
    progressWidth: number;
    trendInnerHeight: number;
    monthlyTrend: { key: string; label: string; value: number }[];
    dailyDeviceGrowth: { name: string; date: string; value: number }[];
    brandStatusData: { name: string; value: number }[];
    categoryStatusData: { name: string; value: number }[];
    recentDevices: DeviceSummary[];
    topCategories: [string, number][];
    topBrands: [string, number][];
    cpuContainerRef: React.RefObject<HTMLDivElement | null>;
    trendContainerRef: React.RefObject<HTMLDivElement | null>;
    onDeviceClick: (id?: string) => void;
    onCategoriesClick: () => void;
    onBrandsClick: () => void;
}

const WidgetRenderer: React.FC<WidgetRendererProps> = (props) => {
    const { t } = useTranslation();

    switch (props.id) {
        case 'device-growth':
            return (
                <Suspense fallback={<div className="admin-dashboard-chart-container"><Spinner /></div>}>
                    <DeviceGrowthChart
                        title={t('admin.dashboard.charts.device_growth_daily')}
                        data={props.dailyDeviceGrowth}
                        lineLabel={t('admin.dashboard.devices')}
                    />
                </Suspense>
            );

        case 'brand-status':
            return (
                <Suspense fallback={<div className="admin-dashboard-chart-container"><Spinner /></div>}>
                    <StatusPieChart title={t('admin.dashboard.charts.brand_status')} data={props.brandStatusData} colors={COLORS} />
                </Suspense>
            );

        case 'category-status':
            return (
                <Suspense fallback={<div className="admin-dashboard-chart-container"><Spinner /></div>}>
                    <StatusPieChart title={t('admin.dashboard.charts.category_status')} data={props.categoryStatusData} colors={COLORS} />
                </Suspense>
            );

        case 'cpu-usage':
            return (
                <Card title={t('admin.dashboard.cpu_usage')} tone="borderless" className="admin-dashboard-cpu-card"
                    extra={<Tag tone={props.stats?.system?.cpu && props.stats.system.cpu > 80 ? 'red' : 'blue'} icon={<Zap size={14} />}>{props.stats?.system?.cpu ?? 0}%</Tag>}>
                    <div ref={props.cpuContainerRef} className="admin-dashboard-cpu-container">
                        <Progress variant="dashboard" percent={props.stats?.system?.cpu ?? 0} size={props.progressWidth} strokeWidth={12} color="url(#cpu-gradient)">
                            <span className="admin-dashboard-progress-label">{props.stats?.system?.cpu ?? 0}%</span>
                        </Progress>
                        <p className="admin-dashboard-cpu-desc">{t('admin.dashboard.cpu_desc')}</p>
                    </div>
                </Card>
            );

        case 'memory-usage':
            return (
                <Card title={t('admin.dashboard.memory_usage')} tone="borderless" className="admin-dashboard-memory-card"
                    extra={<Tag tone={props.stats?.system?.ram_percent && props.stats.system.ram_percent > 80 ? 'red' : 'green'}>{props.stats?.system?.ram_percent ?? 0}%</Tag>}>
                    <div className="admin-dashboard-memory-container">
                        <Progress variant="dashboard" percent={props.stats?.system?.ram_percent ?? 0} size={props.progressWidth} strokeWidth={12} color="url(#memory-gradient)">
                            <span className="admin-dashboard-progress-label">{props.stats?.system?.ram_percent ?? 0}%</span>
                        </Progress>
                        <p className="admin-dashboard-memory-desc">
                            <HardDrive size={14} />
                            {props.stats?.system?.ram_used} GB / {props.stats?.system?.ram_total} GB
                        </p>
                    </div>
                </Card>
            );

        case 'trend-chart':
            const maxTrendValue = Math.max(...props.monthlyTrend.map((p) => p.value), 1);
            return (
                <Card title={t('admin.dashboard.device_growth')} tone="borderless" className="admin-dashboard-trend-card"
                    extra={<Tag tone="blue">{t('admin.dashboard.trend')}</Tag>}>
                    <div ref={props.trendContainerRef} className="admin-dashboard-trend-container">
                        {props.monthlyTrend.length === 0 ? (
                            <Empty description={t('admin.dashboard.no_data')} className="admin-dashboard-empty" />
                        ) : (
                            <div className="admin-dashboard-trend-bar-container">
                                {props.monthlyTrend.map((point) => (
                                    <div key={point.key} className="admin-dashboard-trend-bar-item">
                                        <div className="admin-dashboard-trend-bar-wrapper" style={{ height: props.trendInnerHeight }}>
                                            <div className="admin-dashboard-trend-bar"
                                                style={{ height: `${Math.max((point.value / maxTrendValue) * (props.trendInnerHeight - 30), 8)}px` }} />
                                        </div>
                                        <span className="admin-dashboard-trend-label">{point.label}</span>
                                        <span className="admin-dashboard-trend-value">{point.value}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </Card>
            );

        case 'recent-devices':
            return (
                <Card title={t('admin.dashboard.recent_devices')} tone="borderless" className="admin-dashboard-recent-devices-card" style={{ height: '100%' }}>
                    {props.recentDevices.length === 0 ? (
                        <Empty description={t('admin.dashboard.no_devices')} />
                    ) : (
                        <div className="admin-dashboard-recent-devices-list">
                            {props.recentDevices.map((item) => (
                                <div key={item._id} className="admin-dashboard-recent-device-item admin-dashboard-clickable"
                                    role="button" tabIndex={0}
                                    onClick={() => props.onDeviceClick(item._id)}
                                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); props.onDeviceClick(item._id); } }}>
                                    <Avatar shape="square" size={48} className="admin-dashboard-recent-device-avatar"
                                        src={item.image ? getImageUrl(item.image) : (item.images?.length ? getImageUrl(item.images[0]) : undefined)}
                                        fallback={item.name.substring(0, 2).toUpperCase()} alt={item.name} />
                                    <div className="admin-dashboard-recent-device-content">
                                        <div className="admin-dashboard-recent-device-name">{item.name}</div>
                                        <div className="admin-dashboard-recent-device-meta">
                                            <span>{item.brand || t('admin.dashboard.no_brand')}</span>
                                            <span className="admin-dashboard-recent-device-meta-separator">|</span>
                                            <span>{item.category || t('admin.dashboard.no_category')}</span>
                                            <span className="admin-dashboard-recent-device-meta-separator">|</span>
                                            <span>{item.created_at ? dayjs(item.created_at).format('YYYY-MM-DD') : t('common.na')}</span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </Card>
            );

        case 'taxonomy-snapshot':
            return (
                <Card title={t('admin.dashboard.taxonomy_snapshot')} tone="borderless" className="admin-dashboard-taxonomy-card" style={{ height: '100%' }}>
                    <div className="admin-dashboard-taxonomy-space">
                        <div className="admin-dashboard-taxonomy-section">
                            <div className="admin-dashboard-taxonomy-title">{t('admin.dashboard.top_categories')}</div>
                            <div className="admin-dashboard-taxonomy-content">
                                {props.topCategories.length === 0 && <Empty description={t('admin.dashboard.no_categories')} />}
                                {props.topCategories.map(([name, count]) => (
                                    <div key={name} className="admin-dashboard-top-category-item admin-dashboard-clickable"
                                        role="button" tabIndex={0} onClick={props.onCategoriesClick}
                                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); props.onCategoriesClick(); } }}>
                                        <div className="admin-dashboard-top-category-content">
                                            <span>{name}</span>
                                            <Progress percent={props.totalDevices ? Math.round((count / props.totalDevices) * 100) : 0} height={6} className="admin-dashboard-mini-progress" />
                                        </div>
                                        <Tag tone="blue" className="admin-dashboard-top-category-tag">{count}</Tag>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <Divider />
                        <div className="admin-dashboard-taxonomy-section">
                            <div className="admin-dashboard-taxonomy-title">{t('admin.dashboard.top_brands')}</div>
                            <div className="admin-dashboard-top-brands-space">
                                {props.topBrands.length === 0 && <Empty description={t('admin.dashboard.no_brands')} />}
                                {props.topBrands.map(([name, count]) => (
                                    <button key={name} type="button" className="admin-dashboard-tag-button" onClick={props.onBrandsClick}>
                                        <Tag tone="cyan" icon={<TrendingUp size={12} />}>{name} | {count}</Tag>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </Card>
            );

        default:
            return null;
    }
};

export default WidgetRenderer;
