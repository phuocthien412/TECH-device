import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutDashboard } from 'lucide-react';
import dayjs from 'dayjs';
import axiosClient from '../../../api/axiosClient';
import { notificationService } from '../../../services/notificationService';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import '../../../styles/admin-dashboard.css';
import type { ApiResponse, BrandSummary, CategorySummary, DeviceSummary, SystemStats } from '../../../types/admin';
import Spinner from '../../../components/ui/Spinner';
import StatCards from './components/StatCards';
import ProgressWidgets from './components/ProgressWidgets';
import BottomCards from './components/BottomCards';

const Dashboard: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();

    const [stats, setStats] = useState<SystemStats | null>(null);
    const [brands, setBrands] = useState<BrandSummary[]>([]);
    const [categories, setCategories] = useState<CategorySummary[]>([]);
    const [devices, setDevices] = useState<DeviceSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [lastUpdated, setLastUpdated] = useState('');
    const [progressWidth, setProgressWidth] = useState(160);
    const [trendInnerHeight, setTrendInnerHeight] = useState(150);

    const cpuContainerRef = useRef<HTMLDivElement | null>(null);
    const trendContainerRef = useRef<HTMLDivElement | null>(null);

    const fetchRealTimeStats = useCallback(async () => {
        try {
            const statsRes = await axiosClient.get<any, ApiResponse<SystemStats>>('/admin/stats');
            if (statsRes?.data) { setStats(statsRes.data); setLastUpdated(dayjs().format('HH:mm:ss')); }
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
                axiosClient.get<any, ApiResponse<DeviceSummary[]>>('/srl/devices?limit=10000')
            ]);
            if (brandRes?.data) setBrands(brandRes.data || []);
            if (categoryRes?.data) setCategories(categoryRes.data || []);
            if (deviceRes?.data) setDevices(deviceRes.data || []);
            await fetchRealTimeStats();
        } catch (error) {
            console.error('Fetch taxonomy data error:', error);
            notificationService.alert(t('admin.dashboard.notifications.title'), t('admin.dashboard.notifications.taxonomy_outdated'), 'warning');
        } finally {
            setLoading(false);
        }
    }, [t, fetchRealTimeStats]);

    useEffect(() => {
        fetchStaticData();
        const statsInterval = setInterval(fetchRealTimeStats, 2000);
        return () => clearInterval(statsInterval);
    }, [fetchStaticData, fetchRealTimeStats]);

    // Responsive sizing
    useEffect(() => {
        const update = () => {
            const w = cpuContainerRef.current?.offsetWidth || 320;
            setProgressWidth(Math.max(80, Math.min(220, Math.floor(w * 0.45))));
            const h = trendContainerRef.current?.offsetHeight || 240;
            setTrendInnerHeight(Math.max(80, Math.floor(h - 80)));
        };
        update();
        const ro = new (window).ResizeObserver(update);
        if (cpuContainerRef.current) ro.observe(cpuContainerRef.current);
        if (trendContainerRef.current) ro.observe(trendContainerRef.current);
        return () => ro.disconnect();
    }, []);

    // Derived stats
    const activeBrands = useMemo(() => brands.filter((b) => b.is_active).length, [brands]);
    const activeCategories = useMemo(() => categories.filter((c) => c.is_active).length, [categories]);
    const totalDevices = stats?.devices || devices.length;

    const topCategories = useMemo(() => {
        const counts = new Map<string, number>();
        devices.forEach((d) => { const k = d.category || t('admin.dashboard.uncategorized'); counts.set(k, (counts.get(k) || 0) + 1); });
        return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
    }, [devices, t]);

    const topBrands = useMemo(() => {
        const counts = new Map<string, number>();
        devices.forEach((d) => { const k = d.brand || t('admin.dashboard.unbranded'); counts.set(k, (counts.get(k) || 0) + 1); });
        return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
    }, [devices, t]);

    const monthlyTrend = useMemo(() => {
        const buckets = Array.from({ length: 6 }).map((_, idx) => {
            const date = dayjs().subtract(5 - idx, 'month');
            return { key: date.format('YYYY-MM'), label: date.format('MMM'), value: 0 };
        });
        const bucketMap = new Map(buckets.map((b) => [b.key, b]));
        devices.forEach((d) => {
            if (!d.created_at) return;
            const parsed = dayjs(d.created_at);
            if (!parsed.isValid()) return;
            const bucket = bucketMap.get(parsed.format('YYYY-MM'));
            if (bucket) bucket.value += 1;
        });
        return buckets;
    }, [devices]);

    const dailyDeviceGrowth = useMemo(() => {
        const days = Array.from({ length: 30 }).map((_, idx) => {
            const date = dayjs().subtract(29 - idx, 'day');
            return { name: date.format('DD/MM'), date: date.format('YYYY-MM-DD'), value: 0 };
        });
        const dayMap = new Map(days.map((d) => [d.date, d]));
        devices.forEach((d) => {
            if (!d.created_at) return;
            const parsed = dayjs(d.created_at);
            if (!parsed.isValid()) return;
            const day = dayMap.get(parsed.format('YYYY-MM-DD'));
            if (day) day.value += 1;
        });
        return days;
    }, [devices]);

    const recentDevices = useMemo(() => {
        return [...devices].sort((a, b) => {
            const dateA = a.created_at ? dayjs(a.created_at).valueOf() : 0;
            const dateB = b.created_at ? dayjs(b.created_at).valueOf() : 0;
            return dateB - dateA;
        }).slice(0, 6);
    }, [devices]);

    const brandStatusData = useMemo(() => [
        { name: t('admin.dashboard.charts.status_active'), value: activeBrands },
        { name: t('admin.dashboard.charts.status_inactive'), value: brands.length - activeBrands }
    ], [activeBrands, brands, t]);

    const categoryStatusData = useMemo(() => [
        { name: t('admin.dashboard.charts.status_active'), value: activeCategories },
        { name: t('admin.dashboard.charts.status_inactive'), value: categories.length - activeCategories }
    ], [activeCategories, categories, t]);

    if (loading && !stats) {
        return (
            <div className="admin-dashboard-spinner">
                <Spinner size={40} label={t('common.loading')} />
            </div>
        );
    }

    return (
        <div className="admin-dashboard-container">
            {/* Header */}
            <div className="admin-dashboard-header">
                <div className="admin-dashboard-header-row">
                    <h2 className="admin-dashboard-title">
                        <LayoutDashboard className="admin-dashboard-title-icon" />
                        {t('admin.dashboard.title')}
                    </h2>
                    <div className="admin-dashboard-live">
                        <span className="admin-dashboard-live-dot" />
                        <span className="admin-dashboard-live-text">{lastUpdated || ''}</span>
                    </div>
                </div>
                <p className="admin-dashboard-subtitle">{t('admin.dashboard.subtitle')}</p>
            </div>

            {/* SVG gradient defs */}
            <svg style={{ width: 0, height: 0, position: 'absolute' }} aria-hidden="true">
                <defs>
                    <linearGradient id="cpu-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#38bdf8" /><stop offset="100%" stopColor="#2563eb" />
                    </linearGradient>
                    <linearGradient id="memory-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#f87171" /><stop offset="100%" stopColor="#dc2626" />
                    </linearGradient>
                </defs>
            </svg>

            <StatCards
                stats={stats}
                brands={brands}
                categories={categories}
                activeBrands={activeBrands}
                activeCategories={activeCategories}
                totalDevices={totalDevices}
            />

            <ProgressWidgets
                stats={stats}
                progressWidth={progressWidth}
                trendInnerHeight={trendInnerHeight}
                monthlyTrend={monthlyTrend}
                dailyDeviceGrowth={dailyDeviceGrowth}
                brandStatusData={brandStatusData}
                categoryStatusData={categoryStatusData}
                cpuContainerRef={cpuContainerRef}
                trendContainerRef={trendContainerRef}
            />

            <BottomCards
                recentDevices={recentDevices}
                topCategories={topCategories}
                topBrands={topBrands}
                totalDevices={totalDevices}
                onDeviceClick={(id) => id && navigate(`/admin/srl/devices/${id}`)}
                onCategoriesClick={() => navigate('/admin/cmp/categories')}
                onBrandsClick={() => navigate('/admin/cmp/brands')}
            />
        </div>
    );
};

export default Dashboard;
