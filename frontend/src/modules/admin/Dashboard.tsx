import React, { useCallback, useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react';
import {
    Grid,
    HardDrive,
    LayoutDashboard,
    Layers,
    Laptop,
    TrendingUp,
    Users,
    Zap
} from 'lucide-react';
import dayjs from 'dayjs';
import axiosClient from '../../api/axiosClient';
import { notificationService } from '../../services/notificationService';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import '../../styles/admin-dashboard.css';
const DeviceGrowthChart = lazy(() => import('../../components/chart/DeviceGrowthChart'));
const StatusPieChart = lazy(() => import('../../components/chart/StatusPieChart'));
import type { ApiResponse, BrandSummary, CategorySummary, DeviceSummary, SystemStats } from '../../types/admin';
import Card from '../../components/ui/Card';
import Tag from '../../components/ui/Tag';
import Spinner from '../../components/ui/Spinner';
import Progress from '../../components/ui/Progress';
import Avatar from '../../components/ui/Avatar';
import Divider from '../../components/ui/Divider';
import Empty from '../../components/ui/Empty';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const Dashboard: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [stats, setStats] = useState<SystemStats | null>(null);
    const [brands, setBrands] = useState<BrandSummary[]>([]);
    const [categories, setCategories] = useState<CategorySummary[]>([]);
    const [devices, setDevices] = useState<DeviceSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [lastUpdated, setLastUpdated] = useState('');
    // Responsive sizing refs/state for progress widgets and trend bars
    const cpuContainerRef = useRef<HTMLDivElement | null>(null);
    const trendContainerRef = useRef<HTMLDivElement | null>(null);
    const [progressWidth, setProgressWidth] = useState(160);
    const [trendInnerHeight, setTrendInnerHeight] = useState(150);

    const fetchRealTimeStats = useCallback(async () => {
        try {
            const statsRes = await axiosClient.get<any, ApiResponse<SystemStats>>('/admin/stats');
            if (statsRes?.data) {
                setStats(statsRes.data);
                setLastUpdated(dayjs().format('HH:mm:ss'));
            }
        } catch (error) {
            console.error('Fetch stats error:', error);
        }
    }, []);

    const fetchStaticData = useCallback(async () => {
        setLoading(true);
        try {
            const [brandRes, categoryRes, deviceRes] = await Promise.all([
                axiosClient.get<any, ApiResponse<BrandSummary[]>>('/brands'),
                axiosClient.get<any, ApiResponse<CategorySummary[]>>('/categories'),
                axiosClient.get<any, ApiResponse<DeviceSummary[]>>('/srl/devices?limit=500')
            ]);

            if (brandRes?.data) setBrands(brandRes.data || []);
            if (categoryRes?.data) setCategories(categoryRes.data || []);
            if (deviceRes?.data) setDevices(deviceRes.data || []);

            // Fetch stats immediately once as well to ensure data is present
            await fetchRealTimeStats();

        } catch (error) {
            console.error('Fetch taxonomy data error:', error);
            notificationService.alert(
                t('admin.dashboard.notifications.title'),
                t('admin.dashboard.notifications.taxonomy_outdated'),
                'warning'
            );
        } finally {
            setLoading(false);
        }
    }, [t, fetchRealTimeStats]);

    const openDeviceDetail = useCallback((id?: string) => {
        if (!id) return;
        navigate(`/admin/srl/devices/${id}`);
    }, [navigate]);

    const openCategories = useCallback(() => {
        navigate('/admin/cmp/categories');
    }, [navigate]);

    const openBrands = useCallback(() => {
        navigate('/admin/cmp/brands');
    }, [navigate]);

    useEffect(() => {
        fetchStaticData();

        // Poll system stats every 2 seconds for real-time monitoring
        const statsInterval = setInterval(fetchRealTimeStats, 2000);

        return () => {
            clearInterval(statsInterval);
        };
    }, [fetchStaticData, fetchRealTimeStats]);

    // Resize observers: adapt progress widget size and monthly trend inner height
    useEffect(() => {
        const updateProgressSize = () => {
            const w = cpuContainerRef.current?.offsetWidth || 320;
            // take ~45% of container width, clamp between 80 and 220
            const sz = Math.max(80, Math.min(220, Math.floor(w * 0.45)));
            setProgressWidth(sz);
        };

        const updateTrendHeight = () => {
            const h = trendContainerRef.current?.offsetHeight || 240;
            // reserve space for labels and padding, give rest to bars
            const inner = Math.max(80, Math.floor(h - 80));
            setTrendInnerHeight(inner);
        };

        updateProgressSize();
        updateTrendHeight();

        const ro = new (window).ResizeObserver(() => {
            updateProgressSize();
            updateTrendHeight();
        });

        if (cpuContainerRef.current) ro.observe(cpuContainerRef.current);
        if (trendContainerRef.current) ro.observe(trendContainerRef.current);

        return () => ro.disconnect();
    }, []);

    const activeBrands = useMemo(() => brands.filter(b => b.is_active).length, [brands]);
    const activeCategories = useMemo(() => categories.filter(c => c.is_active).length, [categories]);

    const topCategories = useMemo(() => {
        const counts = new Map<string, number>();
        devices.forEach(device => {
            const key = device.category || t('admin.dashboard.uncategorized');
            counts.set(key, (counts.get(key) || 0) + 1);
        });
        return Array.from(counts.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);
    }, [devices, t]);

    const topBrands = useMemo(() => {
        const counts = new Map<string, number>();
        devices.forEach(device => {
            const key = device.brand || t('admin.dashboard.unbranded');
            counts.set(key, (counts.get(key) || 0) + 1);
        });
        return Array.from(counts.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);
    }, [devices, t]);

    const monthlyTrend = useMemo(() => {
        const buckets = Array.from({ length: 6 }).map((_, idx) => {
            const date = dayjs().subtract(5 - idx, 'month');
            return {
                key: date.format('YYYY-MM'),
                label: date.format('MMM'),
                value: 0
            };
        });
        const bucketMap = new Map(buckets.map(bucket => [bucket.key, bucket]));

        devices.forEach(device => {
            if (!device.created_at) return;
            const parsed = dayjs(device.created_at);
            if (!parsed.isValid()) return;
            const key = parsed.format('YYYY-MM');
            const bucket = bucketMap.get(key);
            if (bucket) bucket.value += 1;
        });

        return buckets;
    }, [devices]);

    const recentDevices = useMemo(() => {
        return [...devices]
            .sort((a, b) => {
                const dateA = a.created_at ? dayjs(a.created_at).valueOf() : 0;
                const dateB = b.created_at ? dayjs(b.created_at).valueOf() : 0;
                return dateB - dateA;
            })
            .slice(0, 6);
    }, [devices]);

    const totalDevices = stats?.devices || devices.length;
    const maxTrendValue = Math.max(...monthlyTrend.map(point => point.value), 1);

    const dailyDeviceGrowth = useMemo(() => {
        const days = Array.from({ length: 30 }).map((_, idx) => {
            const date = dayjs().subtract(29 - idx, 'day');
            return {
                name: date.format('DD/MM'),
                date: date.format('YYYY-MM-DD'),
                value: 0
            };
        });
        const dayMap = new Map(days.map(day => [day.date, day]));

        devices.forEach(device => {
            if (!device.created_at) return;
            const parsed = dayjs(device.created_at);
            if (!parsed.isValid()) return;
            const key = parsed.format('YYYY-MM-DD');
            const day = dayMap.get(key);
            if (day) day.value += 1;
        });

        return days;
    }, [devices]);

    const brandStatusData = useMemo(() => [
        { name: t('admin.dashboard.charts.status_active'), value: activeBrands },
        { name: t('admin.dashboard.charts.status_inactive'), value: brands.length - activeBrands }
    ], [activeBrands, brands, t]);

    const categoryStatusData = useMemo(() => [
        { name: t('admin.dashboard.charts.status_active'), value: activeCategories },
        { name: t('admin.dashboard.charts.status_inactive'), value: categories.length - activeCategories }
    ], [activeCategories, categories, t]);

    const COLORS = ['#52c41a', '#ff4d4f'];

    if (loading && !stats) {
        return (
            <div className="admin-dashboard-spinner">
                <Spinner size={40} label={t('common.loading')} />
            </div>
        );
    }

    return (
        <div className="admin-dashboard-container">
            <div className="admin-dashboard-header">
                <div className="admin-dashboard-header-row">
                    <h2 className="admin-dashboard-title">
                        <LayoutDashboard className="admin-dashboard-title-icon" />
                        {t('admin.dashboard.title')}
                    </h2>
                    <div className="admin-dashboard-live">
                        <span className="admin-dashboard-live-dot" />
                        <span className="admin-dashboard-live-text">
                            {lastUpdated ? `${lastUpdated}` : ''}
                        </span>
                    </div>
                </div>
                <p className="admin-dashboard-subtitle">{t('admin.dashboard.subtitle')}</p>
            </div>

            {/* SVG Gradients Definition */}
            <svg style={{ width: 0, height: 0, position: 'absolute' }} aria-hidden="true">
                <defs>
                    <linearGradient id="cpu-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#38bdf8" />
                        <stop offset="100%" stopColor="#2563eb" />
                    </linearGradient>
                    <linearGradient id="memory-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#f87171" />
                        <stop offset="100%" stopColor="#dc2626" />
                    </linearGradient>
                </defs>
            </svg>

            <div className="admin-dashboard-grid admin-dashboard-grid-stats">
                <Card tone="borderless" className="admin-dashboard-stat-card admin-dashboard-stat-card-users">
                    <div className="admin-dashboard-stat">
                        <div className="admin-dashboard-stat-label">
                            <Users className="admin-dashboard-stat-icon text-blue" />
                            <span>{t('admin.dashboard.users')}</span>
                        </div>
                        <div className="admin-dashboard-stat-value text-blue">{stats?.users || 0}</div>
                        <p className="admin-dashboard-stat-desc">{t('admin.dashboard.users_desc')}</p>
                    </div>
                </Card>
                <Card tone="borderless" className="admin-dashboard-stat-card admin-dashboard-stat-card-devices">
                    <div className="admin-dashboard-stat">
                        <div className="admin-dashboard-stat-label">
                            <Laptop className="admin-dashboard-stat-icon text-green" />
                            <span>{t('admin.dashboard.devices')}</span>
                        </div>
                        <div className="admin-dashboard-stat-value text-green">{totalDevices}</div>
                        <p className="admin-dashboard-stat-desc">{t('admin.dashboard.devices_desc')}</p>
                    </div>
                </Card>
                <Card tone="borderless" className="admin-dashboard-stat-card admin-dashboard-stat-card-brands">
                    <div className="admin-dashboard-stat">
                        <div className="admin-dashboard-stat-label">
                            <Layers className="admin-dashboard-stat-icon text-yellow" />
                            <span>{t('admin.dashboard.active_brands')}</span>
                        </div>
                        <div className="admin-dashboard-stat-value text-yellow">{activeBrands}</div>
                        <p className="admin-dashboard-stat-desc">
                            {t('admin.dashboard.total_brands', { count: brands.length })}
                        </p>
                    </div>
                </Card>
                <Card tone="borderless" className="admin-dashboard-stat-card admin-dashboard-stat-card-categories">
                    <div className="admin-dashboard-stat">
                        <div className="admin-dashboard-stat-label">
                            <Grid className="admin-dashboard-stat-icon text-teal" />
                            <span>{t('admin.dashboard.active_categories')}</span>
                        </div>
                        <div className="admin-dashboard-stat-value text-teal">{activeCategories}</div>
                        <p className="admin-dashboard-stat-desc">
                            {t('admin.dashboard.total_categories', { count: categories.length })}
                        </p>
                    </div>
                </Card>
            </div>

            <div className="admin-dashboard-section">
                <Suspense fallback={<div className="admin-dashboard-chart-container"><Spinner /></div>}>
                    <DeviceGrowthChart
                        title={t('admin.dashboard.charts.device_growth_daily')}
                        data={dailyDeviceGrowth}
                        lineLabel={t('admin.dashboard.devices')}
                    />
                </Suspense>
            </div>

            <div className="admin-dashboard-grid admin-dashboard-grid-2">
                <Suspense fallback={<div className="admin-dashboard-chart-container"><Spinner /></div>}>
                    <StatusPieChart
                        title={t('admin.dashboard.charts.brand_status')}
                        data={brandStatusData}
                        colors={COLORS}
                    />
                </Suspense>
                <Suspense fallback={<div className="admin-dashboard-chart-container"><Spinner /></div>}>
                    <StatusPieChart
                        title={t('admin.dashboard.charts.category_status')}
                        data={categoryStatusData}
                        colors={COLORS}
                    />
                </Suspense>
            </div>

            <div className="admin-dashboard-grid admin-dashboard-grid-3">
                <Card
                    title={t('admin.dashboard.cpu_usage')}
                    tone="borderless"
                    className="admin-dashboard-cpu-card"
                    extra={(
                        <Tag tone={stats?.system?.cpu && stats.system.cpu > 80 ? 'red' : 'blue'} icon={<Zap size={14} />}>
                            {stats?.system?.cpu ?? 0}%
                        </Tag>
                    )}
                >
                    <div ref={cpuContainerRef} className="admin-dashboard-cpu-container">
                        <Progress
                            variant="dashboard"
                            percent={stats?.system?.cpu ?? 0}
                            size={progressWidth}
                            strokeWidth={12}
                            color="url(#cpu-gradient)"
                        >
                            <span className="admin-dashboard-progress-label">
                                {stats?.system?.cpu ?? 0}%
                            </span>
                        </Progress>
                        <p className="admin-dashboard-cpu-desc">{t('admin.dashboard.cpu_desc')}</p>
                    </div>
                </Card>
                <Card
                    title={t('admin.dashboard.memory_usage')}
                    tone="borderless"
                    className="admin-dashboard-memory-card"
                    extra={(
                        <Tag tone={stats?.system?.ram_percent && stats.system.ram_percent > 80 ? 'red' : 'green'}>
                            {stats?.system?.ram_percent ?? 0}%
                        </Tag>
                    )}
                >
                    <div className="admin-dashboard-memory-container">
                        <Progress
                            variant="dashboard"
                            percent={stats?.system?.ram_percent ?? 0}
                            size={progressWidth}
                            strokeWidth={12}
                            color="url(#memory-gradient)"
                        >
                            <span className="admin-dashboard-progress-label">
                                {stats?.system?.ram_percent ?? 0}%
                            </span>
                        </Progress>
                        <p className="admin-dashboard-memory-desc">
                            <HardDrive size={14} />
                            {stats?.system?.ram_used} GB / {stats?.system?.ram_total} GB
                        </p>
                    </div>
                </Card>
                <Card
                    title={t('admin.dashboard.device_growth')}
                    tone="borderless"
                    className="admin-dashboard-trend-card"
                    extra={<Tag tone="blue">{t('admin.dashboard.trend')}</Tag>}
                >
                    <div ref={trendContainerRef} className="admin-dashboard-trend-container">
                        {monthlyTrend.length === 0 ? (
                            <Empty description={t('admin.dashboard.no_data')} className="admin-dashboard-empty" />
                        ) : (
                            <div className="admin-dashboard-trend-bar-container">
                                {monthlyTrend.map(point => (
                                    <div key={point.key} className="admin-dashboard-trend-bar-item">
                                        <div className="admin-dashboard-trend-bar-wrapper" style={{ height: trendInnerHeight }}>
                                            <div
                                                className="admin-dashboard-trend-bar"
                                                style={{
                                                    height: `${Math.max((point.value / maxTrendValue) * (trendInnerHeight - 30), 8)}px`,
                                                }}
                                            />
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

            <div className="admin-dashboard-grid admin-dashboard-grid-main">
                <Card
                    title={t('admin.dashboard.recent_devices')}
                    tone="borderless"
                    className="admin-dashboard-recent-devices-card"
                >
                    {recentDevices.length === 0 ? (
                        <Empty description={t('admin.dashboard.no_devices')} />
                    ) : (
                        <div className="admin-dashboard-recent-devices-list">
                            {recentDevices.map((item) => (
                                <div
                                    key={item._id}
                                    className="admin-dashboard-recent-device-item admin-dashboard-clickable"
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => openDeviceDetail(item._id)}
                                    onKeyDown={(event) => {
                                        if (event.key === 'Enter' || event.key === ' ') {
                                            event.preventDefault();
                                            openDeviceDetail(item._id);
                                        }
                                    }}
                                >
                                    <Avatar
                                        shape="square"
                                        size={48}
                                        className="admin-dashboard-recent-device-avatar"
                                        src={item.raw_data?.image ? getImageUrl(item.raw_data.image) : item.raw_data?.images?.length ? getImageUrl(item.raw_data.images[0]) : undefined}
                                        fallback={item.name.substring(0, 2).toUpperCase()}
                                        alt={item.name}
                                    />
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
                <Card
                    title={t('admin.dashboard.taxonomy_snapshot')}
                    tone="borderless"
                    className="admin-dashboard-taxonomy-card"
                >
                    <div className="admin-dashboard-taxonomy-space">
                        <div className="admin-dashboard-taxonomy-section">
                            <div className="admin-dashboard-taxonomy-title">{t('admin.dashboard.top_categories')}</div>
                            <div className="admin-dashboard-taxonomy-content">
                                {topCategories.length === 0 && <Empty description={t('admin.dashboard.no_categories')} />}
                                {topCategories.map(([name, count]) => (
                                    <div
                                        key={name}
                                        className="admin-dashboard-top-category-item admin-dashboard-clickable"
                                        role="button"
                                        tabIndex={0}
                                        onClick={openCategories}
                                        onKeyDown={(event) => {
                                            if (event.key === 'Enter' || event.key === ' ') {
                                                event.preventDefault();
                                                openCategories();
                                            }
                                        }}
                                    >
                                        <div className="admin-dashboard-top-category-content">
                                            <span>{name}</span>
                                            <Progress
                                                percent={totalDevices ? Math.round((count / totalDevices) * 100) : 0}
                                                height={6}
                                                className="admin-dashboard-mini-progress"
                                            />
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
                                {topBrands.length === 0 && <Empty description={t('admin.dashboard.no_brands')} />}
                                {topBrands.map(([name, count]) => (
                                    <button
                                        key={name}
                                        type="button"
                                        className="admin-dashboard-tag-button"
                                        onClick={openBrands}
                                    >
                                        <Tag tone="cyan" icon={<TrendingUp size={12} />}>
                                            {name} | {count}
                                        </Tag>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </Card>
            </div>
        </div>
    );
};

export default Dashboard;
