import React, { Suspense, lazy } from 'react';
import { useTranslation } from 'react-i18next';
import { HardDrive, Zap } from 'lucide-react';
import Card from '../../../../components/ui/Card';
import Tag from '../../../../components/ui/Tag';
import Progress from '../../../../components/ui/Progress';
import Empty from '../../../../components/ui/Empty';
import Spinner from '../../../../components/ui/Spinner';
import type { SystemStats } from '../../../../types/admin';

const DeviceGrowthChart = lazy(() => import('../../../../components/chart/DeviceGrowthChart'));
const StatusPieChart = lazy(() => import('../../../../components/chart/StatusPieChart'));

interface ProgressWidgetsProps {
    stats: SystemStats | null;
    progressWidth: number;
    trendInnerHeight: number;
    monthlyTrend: { key: string; label: string; value: number }[];
    dailyDeviceGrowth: { name: string; date: string; value: number }[];
    brandStatusData: { name: string; value: number }[];
    categoryStatusData: { name: string; value: number }[];
    cpuContainerRef: React.RefObject<HTMLDivElement | null>;
    trendContainerRef: React.RefObject<HTMLDivElement | null>;
}

const COLORS = ['#52c41a', '#ff4d4f'];

const ProgressWidgets: React.FC<ProgressWidgetsProps> = ({
    stats, progressWidth, trendInnerHeight, monthlyTrend, dailyDeviceGrowth,
    brandStatusData, categoryStatusData, cpuContainerRef, trendContainerRef
}) => {
    const { t } = useTranslation();
    const maxTrendValue = Math.max(...monthlyTrend.map((p) => p.value), 1);

    return (
        <>
            {/* Daily growth chart */}
            <div className="admin-dashboard-section">
                <Suspense fallback={<div className="admin-dashboard-chart-container"><Spinner /></div>}>
                    <DeviceGrowthChart
                        title={t('admin.dashboard.charts.device_growth_daily')}
                        data={dailyDeviceGrowth}
                        lineLabel={t('admin.dashboard.devices')}
                    />
                </Suspense>
            </div>

            {/* Pie charts */}
            <div className="admin-dashboard-grid admin-dashboard-grid-2">
                <Suspense fallback={<div className="admin-dashboard-chart-container"><Spinner /></div>}>
                    <StatusPieChart title={t('admin.dashboard.charts.brand_status')} data={brandStatusData} colors={COLORS} />
                </Suspense>
                <Suspense fallback={<div className="admin-dashboard-chart-container"><Spinner /></div>}>
                    <StatusPieChart title={t('admin.dashboard.charts.category_status')} data={categoryStatusData} colors={COLORS} />
                </Suspense>
            </div>

            {/* CPU / Memory / Trend */}
            <div className="admin-dashboard-grid admin-dashboard-grid-3">
                <Card title={t('admin.dashboard.cpu_usage')} tone="borderless" className="admin-dashboard-cpu-card"
                    extra={<Tag tone={stats?.system?.cpu && stats.system.cpu > 80 ? 'red' : 'blue'} icon={<Zap size={14} />}>{stats?.system?.cpu ?? 0}%</Tag>}>
                    <div ref={cpuContainerRef} className="admin-dashboard-cpu-container">
                        <Progress variant="dashboard" percent={stats?.system?.cpu ?? 0} size={progressWidth} strokeWidth={12} color="url(#cpu-gradient)">
                            <span className="admin-dashboard-progress-label">{stats?.system?.cpu ?? 0}%</span>
                        </Progress>
                        <p className="admin-dashboard-cpu-desc">{t('admin.dashboard.cpu_desc')}</p>
                    </div>
                </Card>

                <Card title={t('admin.dashboard.memory_usage')} tone="borderless" className="admin-dashboard-memory-card"
                    extra={<Tag tone={stats?.system?.ram_percent && stats.system.ram_percent > 80 ? 'red' : 'green'}>{stats?.system?.ram_percent ?? 0}%</Tag>}>
                    <div className="admin-dashboard-memory-container">
                        <Progress variant="dashboard" percent={stats?.system?.ram_percent ?? 0} size={progressWidth} strokeWidth={12} color="url(#memory-gradient)">
                            <span className="admin-dashboard-progress-label">{stats?.system?.ram_percent ?? 0}%</span>
                        </Progress>
                        <p className="admin-dashboard-memory-desc">
                            <HardDrive size={14} />
                            {stats?.system?.ram_used} GB / {stats?.system?.ram_total} GB
                        </p>
                    </div>
                </Card>

                <Card title={t('admin.dashboard.device_growth')} tone="borderless" className="admin-dashboard-trend-card"
                    extra={<Tag tone="blue">{t('admin.dashboard.trend')}</Tag>}>
                    <div ref={trendContainerRef} className="admin-dashboard-trend-container">
                        {monthlyTrend.length === 0 ? (
                            <Empty description={t('admin.dashboard.no_data')} className="admin-dashboard-empty" />
                        ) : (
                            <div className="admin-dashboard-trend-bar-container">
                                {monthlyTrend.map((point) => (
                                    <div key={point.key} className="admin-dashboard-trend-bar-item">
                                        <div className="admin-dashboard-trend-bar-wrapper" style={{ height: trendInnerHeight }}>
                                            <div className="admin-dashboard-trend-bar"
                                                style={{ height: `${Math.max((point.value / maxTrendValue) * (trendInnerHeight - 30), 8)}px` }} />
                                        </div>
                                        <span className="admin-dashboard-trend-label">{point.label}</span>
                                        <span className="admin-dashboard-trend-value">{point.value}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </Card>
            </div>
        </>
    );
};

export default ProgressWidgets;
