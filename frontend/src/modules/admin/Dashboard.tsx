import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    Card,
    Col,
    Row,
    Statistic,
    Typography,
    Progress,
    Spin,
    Tag,
    Space,
    Avatar,
    Divider,
    Empty
} from 'antd';
import {
    UserOutlined,
    LaptopOutlined,
    DashboardOutlined,
    AppstoreOutlined,
    ClusterOutlined,
    RiseOutlined,
    ThunderboltOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import { useTranslation } from 'react-i18next';
import '../../styles/admin-dashboard.css';
import {
    LineChart,
    Line,
    PieChart,
    Pie,
    Cell,
    Tooltip,
    Legend,
    ResponsiveContainer,
    XAxis,
    YAxis,
    CartesianGrid
} from 'recharts';

const { Title, Text } = Typography;

interface ApiResponse<T> {
    success: boolean;
    message: string;
    data: T;
    error_code?: string;
}

interface SystemStats {
    users: number;
    devices: number;
    system: {
        cpu: number;
        ram_percent: number;
        ram_used: number;
        ram_total: number;
    };
}

interface Brand {
    _id: string;
    name: string;
    slug: string;
    is_active: boolean;
}

interface Category {
    _id: string;
    name: string;
    slug: string;
    parent_id?: string;
    is_active: boolean;
}

interface Device {
    _id: string;
    name: string;
    brand?: string;
    category?: string;
    created_at?: string;
    updated_at?: string;
    raw_data?: {
        image?: string;
        images?: string[];
    };
}

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const Dashboard: React.FC = () => {
    const { t } = useTranslation();
    const [stats, setStats] = useState<SystemStats | null>(null);
    const [brands, setBrands] = useState<Brand[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [devices, setDevices] = useState<Device[]>([]);
    const [loading, setLoading] = useState(true);
    const { notify, contextHolder } = useNotify();
    const hasInitialDataRef = useRef(false);
    // Responsive sizing refs/state for progress widgets and trend bars
    const cpuContainerRef = useRef<HTMLDivElement | null>(null);
    const trendContainerRef = useRef<HTMLDivElement | null>(null);
    const [progressWidth, setProgressWidth] = useState(160);
    const [trendInnerHeight, setTrendInnerHeight] = useState(150);

    const fetchDashboardData = useCallback(async () => {
        const isInitialLoad = !hasInitialDataRef.current;
        if (isInitialLoad) {
            setLoading(true);
        }

        const statsRequest = axiosClient.get<ApiResponse<SystemStats>, ApiResponse<SystemStats>>('/admin/stats');
        const taxonomyRequest = Promise.all([
            axiosClient.get<ApiResponse<Brand[]>, ApiResponse<Brand[]>>('/brands'),
            axiosClient.get<ApiResponse<Category[]>, ApiResponse<Category[]>>('/categories'),
            axiosClient.get<ApiResponse<Device[]>, ApiResponse<Device[]>>('/cmp/devices?limit=500')
        ]);

        try {
            const statsRes = await statsRequest;
            if (statsRes?.data) {
                setStats(statsRes.data);
                hasInitialDataRef.current = true;
            }
        } catch (error) {
            console.error('Fetch dashboard stats error:', error);
            notify('error', t('admin.dashboard.notifications.title'), t('admin.dashboard.notifications.fetch_stats_failed'));
        } finally {
            if (isInitialLoad) {
                setLoading(false);
            }
        }

        try {
            const [brandRes, categoryRes, deviceRes] = await taxonomyRequest;
            if (brandRes?.data) setBrands(brandRes.data || []);
            if (categoryRes?.data) setCategories(categoryRes.data || []);
            if (deviceRes?.data) setDevices(deviceRes.data || []);
        } catch (error) {
            console.error('Fetch taxonomy data error:', error);
            notify('warning', t('admin.dashboard.notifications.title'), t('admin.dashboard.notifications.taxonomy_outdated'));
        }
    }, [notify, t]);

    useEffect(() => {
        fetchDashboardData();
        const interval = setInterval(fetchDashboardData, 30000);
        return () => clearInterval(interval);
    }, [fetchDashboardData]);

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
        return <Spin size="large" className="admin-dashboard-spinner" />;
    }

    return (
        <div className="admin-dashboard-container">
            {contextHolder}
            <div className="admin-dashboard-header">
                <Title level={2} className="admin-dashboard-title">
                    <DashboardOutlined style={{ marginRight: 12, color: '#1890ff' }} />
                    {t('admin.dashboard.title')}
                </Title>
                <Text type="secondary" className="admin-dashboard-subtitle">{t('admin.dashboard.subtitle')}</Text>
            </div>

            <Row gutter={[24, 24]} style={{ marginBottom: 24 }}>
                <Col xs={24} sm={12} md={6}>
                    <Card variant="borderless" className="admin-dashboard-stat-card admin-dashboard-stat-card-users">
                        <Statistic
                            title={t('admin.dashboard.users')}
                            value={stats?.users || 0}
                            prefix={<UserOutlined style={{ color: '#1890ff', marginRight: 8 }} />}
                            styles={{ content: { color: '#1890ff', fontWeight: 700 } }}
                        />
                        <Text type="secondary">{t('admin.dashboard.users_desc')}</Text>
                    </Card>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Card variant="borderless" className="admin-dashboard-stat-card admin-dashboard-stat-card-devices">
                        <Statistic
                            title={t('admin.dashboard.devices')}
                            value={totalDevices}
                            prefix={<LaptopOutlined style={{ color: '#52c41a', marginRight: 8 }} />}
                            styles={{ content: { color: '#52c41a', fontWeight: 700 } }}
                        />
                        <Text type="secondary">{t('admin.dashboard.devices_desc')}</Text>
                    </Card>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Card variant="borderless" className="admin-dashboard-stat-card admin-dashboard-stat-card-brands">
                        <Statistic
                            title={t('admin.dashboard.active_brands')}
                            value={activeBrands}
                            prefix={<AppstoreOutlined style={{ color: '#faad14', marginRight: 8 }} />}
                            styles={{ content: { color: '#faad14', fontWeight: 700 } }}
                        />
                        <Text type="secondary">{t('admin.dashboard.total_brands', { count: brands.length })}</Text>
                    </Card>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Card variant="borderless" className="admin-dashboard-stat-card admin-dashboard-stat-card-categories">
                        <Statistic
                            title={t('admin.dashboard.active_categories')}
                            value={activeCategories}
                            prefix={<ClusterOutlined style={{ color: '#13c2c2', marginRight: 8 }} />}
                            styles={{ content: { color: '#13c2c2', fontWeight: 700 } }}
                        />
                        <Text type="secondary">{t('admin.dashboard.total_categories', { count: categories.length })}</Text>
                    </Card>
                </Col>
            </Row>

            {/* Charts Section */}
            {/* Device Growth Chart - Full Width */}
            <Row gutter={[24, 24]} style={{ marginBottom: 24 }}>
                <Col xs={24}>
                    <Card title={t('admin.dashboard.charts.device_growth_daily')} variant="borderless" style={{ borderRadius: 16 }}>
                        <div className="admin-dashboard-chart-container">
                            <ResponsiveContainer>
                                <LineChart data={dailyDeviceGrowth}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                    <XAxis dataKey="name" />
                                    <YAxis allowDecimals={false} />
                                    <Tooltip />
                                    <Legend />
                                    <Line type="monotone" dataKey="value" name={t('admin.dashboard.devices')} stroke="#1890ff" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </Card>
                </Col>
            </Row>

            {/* Brand and Category Status Charts */}
            <Row gutter={[24, 24]} style={{ marginBottom: 24 }}>
                <Col xs={24} lg={12}>
                    <Card title={t('admin.dashboard.charts.brand_status')} variant="borderless" style={{ borderRadius: 16 }}>
                        <div className="admin-dashboard-chart-container">
                            <ResponsiveContainer>
                                <PieChart>
                                    <Pie
                                        data={brandStatusData}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={60}
                                        outerRadius={80}
                                        paddingAngle={5}
                                        dataKey="value"
                                    >
                                        {brandStatusData.map((_, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                    <Legend verticalAlign="bottom" height={36} />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </Card>
                </Col>
                <Col xs={24} lg={12}>
                    <Card title={t('admin.dashboard.charts.category_status')} variant="borderless" style={{ borderRadius: 16 }}>
                        <div className="admin-dashboard-chart-container">
                            <ResponsiveContainer>
                                <PieChart>
                                    <Pie
                                        data={categoryStatusData}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={60}
                                        outerRadius={80}
                                        paddingAngle={5}
                                        dataKey="value"
                                    >
                                        {categoryStatusData.map((_, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                    <Legend verticalAlign="bottom" height={36} />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </Card>
                </Col>
            </Row>            <Row gutter={[24, 24]} style={{ marginBottom: 24 }}>
                <Col xs={24} sm={24} md={8}>
                    <Card title={t('admin.dashboard.cpu_usage')} variant="borderless" className="admin-dashboard-cpu-card" extra={<Tag icon={<ThunderboltOutlined />} color={stats?.system?.cpu && stats.system.cpu > 80 ? 'red' : 'blue'}>{stats?.system?.cpu ?? 0}%</Tag>}>
                        <div ref={cpuContainerRef} className="admin-dashboard-cpu-container">
                            <Progress
                                type="dashboard"
                                percent={stats?.system?.cpu ?? 0}
                                strokeColor={{
                                    '0%': '#108ee9',
                                    '100%': '#87d068',
                                }}
                                status={stats?.system?.cpu && stats.system.cpu > 80 ? 'exception' : 'normal'}
                                size={progressWidth}
                                strokeWidth={10}
                            />
                            <Text type="secondary" className="admin-dashboard-cpu-desc">{t('admin.dashboard.cpu_desc')}</Text>
                        </div>
                    </Card>
                </Col>
                <Col xs={24} sm={24} md={8}>
                    <Card title={t('admin.dashboard.memory_usage')} variant="borderless" className="admin-dashboard-memory-card" extra={<Tag color={stats?.system?.ram_percent && stats.system.ram_percent > 80 ? 'red' : 'green'}>{stats?.system?.ram_percent ?? 0}%</Tag>}>
                        <div className="admin-dashboard-memory-container">
                            <Progress
                                type="dashboard"
                                percent={stats?.system?.ram_percent ?? 0}
                                strokeColor={{
                                    '0%': '#87d068',
                                    '100%': '#108ee9',
                                }}
                                status={stats?.system?.ram_percent && stats.system.ram_percent > 80 ? 'exception' : 'normal'}
                                size={progressWidth}
                                strokeWidth={10}
                            />
                            <Text type="secondary" style={{ marginTop: 16 }}>{stats?.system?.ram_used} GB / {stats?.system?.ram_total} GB</Text>
                        </div>
                    </Card>
                </Col>
                <Col xs={24} sm={24} md={8}>
                    <Card title={t('admin.dashboard.device_growth')} variant="borderless" className="admin-dashboard-trend-card" extra={<Tag color="blue">{t('admin.dashboard.trend')}</Tag>}>
                        <div ref={trendContainerRef} className="admin-dashboard-trend-container">
                            {monthlyTrend.length === 0 ? (
                                <Empty description={t('admin.dashboard.no_data')} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }} />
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
                                            <Text className="admin-dashboard-trend-label">{point.label}</Text>
                                            <Text type="secondary" className="admin-dashboard-trend-value">{point.value}</Text>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </Card>
                </Col>
            </Row>

            <Row gutter={[24, 24]}>
                <Col xs={24} lg={14}>
                    <Card
                        title={t('admin.dashboard.recent_devices')}
                        variant="borderless"
                        className="admin-dashboard-recent-devices-card"
                        extra={<Tag color="green">{t('admin.dashboard.live')}</Tag>}
                    >
                        {recentDevices.length === 0 ? (
                            <Empty description={t('admin.dashboard.no_devices')} />
                        ) : (
                            <div className="admin-dashboard-recent-devices-list">
                                {recentDevices.map((item) => (
                                    <div key={item._id} className="admin-dashboard-recent-device-item">
                                        <Avatar
                                            shape="square"
                                            size={48}
                                            className="admin-dashboard-recent-device-avatar"
                                            src={item.raw_data?.image ? getImageUrl(item.raw_data.image) : item.raw_data?.images?.length ? getImageUrl(item.raw_data.images[0]) : undefined}
                                        >
                                            {item.name.substring(0, 2).toUpperCase()}
                                        </Avatar>
                                        <div className="admin-dashboard-recent-device-content">
                                            <div className="admin-dashboard-recent-device-name">{item.name}</div>
                                            <Space size="small" separator={<span className="admin-dashboard-recent-device-meta-separator">•</span>}>
                                                <span>{item.brand || t('admin.dashboard.no_brand')}</span>
                                                <span>{item.category || t('admin.dashboard.no_category')}</span>
                                                <span>{item.created_at ? dayjs(item.created_at).format('DD MMM YYYY') : t('common.na')}</span>
                                            </Space>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>
                </Col>
                <Col xs={24} lg={10}>
                    <Card title={t('admin.dashboard.taxonomy_snapshot')} variant="borderless" className="admin-dashboard-taxonomy-card">
                        <Space orientation="vertical" size="large" className="admin-dashboard-taxonomy-space">
                            <div className="admin-dashboard-taxonomy-section">
                                <Text strong className="admin-dashboard-taxonomy-title">{t('admin.dashboard.top_categories')}</Text>
                                <div className="admin-dashboard-taxonomy-content">
                                    {topCategories.length === 0 && <Empty description={t('admin.dashboard.no_categories')} />}
                                    {topCategories.map(([name, count]) => (
                                        <div key={name} className="admin-dashboard-top-category-item">
                                            <div className="admin-dashboard-top-category-content">
                                                <Text>{name}</Text>
                                                <Progress percent={totalDevices ? Math.round((count / totalDevices) * 100) : 0} showInfo={false} size="small" />
                                            </div>
                                            <Tag color="blue" className="admin-dashboard-top-category-tag">{count}</Tag>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <Divider />
                            <div className="admin-dashboard-taxonomy-section">
                                <Text strong className="admin-dashboard-taxonomy-title">{t('admin.dashboard.top_brands')}</Text>
                                <Space wrap className="admin-dashboard-top-brands-space">
                                    {topBrands.length === 0 && <Empty description={t('admin.dashboard.no_brands')} />}
                                    {topBrands.map(([name, count]) => (
                                        <Tag key={name} icon={<RiseOutlined />} color="cyan">
                                            {name} • {count}
                                        </Tag>
                                    ))}
                                </Space>
                            </div>
                        </Space>
                    </Card>
                </Col>
            </Row>
        </div>
    );
};

export default Dashboard;
