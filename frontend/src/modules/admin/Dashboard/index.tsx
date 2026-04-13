import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutDashboard } from 'lucide-react';
import dayjs from 'dayjs';
import axiosClient from '../../../api/axiosClient';
import { notificationService } from '../../../services/notificationService';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import '../../../styles/admin/dashboard/admin-dashboard.css';
import type { ApiResponse, BrandSummary, CategorySummary, DeviceSummary, SystemStats } from '../../../types/admin';
import Skeleton from '../../../components/ui/Skeleton';
import { useAsyncInit } from '../../../hooks/useAsyncInit';
import { useStream } from '../../../hooks/useStream';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, rectSortingStrategy } from '@dnd-kit/sortable';
import { Settings2 } from 'lucide-react';
import { useDashboardLayout } from './hooks/useDashboardLayout';
import SortableWidgetWrapper from './components/SortableWidgetWrapper';
import WidgetRenderer from './components/WidgetRenderer';
import WidgetSettingsPanel from './components/WidgetSettingsPanel';
import StatCards from './components/StatCards';
import { useAppStore } from '../../../store/useAppStore';

const Dashboard: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();

    // Centralized State Selectors
    const adminStats = useAppStore(state => state.adminStats);
    const setAdminStats = useAppStore(state => state.setAdminStats);
    const setAdminEntities = useAppStore(state => state.setAdminEntities);

    const [devices, setDevices] = useState<DeviceSummary[]>([]);
    const [loading, setLoading] = useState(false);
    const [lastUpdated, setLastUpdated] = useState('');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [progressWidth, setProgressWidth] = useState(160);
    const [trendInnerHeight, setTrendInnerHeight] = useState(150);
    const [isEditMode, setIsEditMode] = useState(false);
    const [showSettings, setShowSettings] = useState(false);

    const { layout, reorderWidgets, toggleWidgetVisibility, resetLayout } = useDashboardLayout();

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        if (over && active.id !== over.id) {
            reorderWidgets(active.id.toString(), over.id.toString());
        }
    };

    const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL || '';

    const cpuContainerRef = useRef<HTMLDivElement | null>(null);
    const trendContainerRef = useRef<HTMLDivElement | null>(null);

    const fetchRealTimeStats = useCallback(async () => {
        try {
            const statsRes = await axiosClient.get<any, ApiResponse<SystemStats>>('/admin/stats');
            if (statsRes?.data) {
                setAdminStats(statsRes.data);
                setLastUpdated(dayjs().format('HH:mm:ss'));
            }
        } catch (error) {
            console.error('Fetch stats error:', error);
        }
    }, [setAdminStats]);

    const fetchStaticData = useCallback(async () => {
        setLoading(true);
        try {
            const [brandRes, categoryRes, deviceRes] = await Promise.allSettled([
                axiosClient.get<any, ApiResponse<BrandSummary[]>>('/brands'),
                axiosClient.get<any, ApiResponse<CategorySummary[]>>('/categories'),
                axiosClient.get<any, ApiResponse<DeviceSummary[]>>('/srl/devices?limit=10000')
            ]);

            const isHttp403 = (reason: any) => {
                const status = reason?.response?.status;
                return status === 403;
            };

            let shouldWarn = false;

            const brands = brandRes.status === 'fulfilled'
                ? (brandRes.value?.data || [])
                : (() => {
                    if (!isHttp403(brandRes.reason)) shouldWarn = true;
                    return [] as BrandSummary[];
                })();

            const categories = categoryRes.status === 'fulfilled'
                ? (categoryRes.value?.data || [])
                : (() => {
                    if (!isHttp403(categoryRes.reason)) shouldWarn = true;
                    return [] as CategorySummary[];
                })();

            const deviceList = deviceRes.status === 'fulfilled'
                ? (deviceRes.value?.data || [])
                : (() => {
                    if (!isHttp403(deviceRes.reason)) shouldWarn = true;
                    return [] as DeviceSummary[];
                })();

            setAdminEntities({
                brands,
                categories,
            });

            setDevices(deviceList);
            await fetchRealTimeStats();

            if (shouldWarn) {
                notificationService.alert(t('admin.dashboard.notifications.title'), t('admin.dashboard.notifications.taxonomy_outdated'), 'warning');
            }
        } catch (error) {
            console.error('Fetch taxonomy data error:', error);
            const status = (error as any)?.response?.status;
            if (status !== 403) {
                notificationService.alert(t('admin.dashboard.notifications.title'), t('admin.dashboard.notifications.taxonomy_outdated'), 'warning');
            }
        } finally {
            setLoading(false);
        }
    }, [t, fetchRealTimeStats, setAdminEntities]);

    useAsyncInit(async () => {
        await fetchStaticData();
    });

    useStream(`${FILE_BASE_URL}/api/v1/admin/stats/stream`, {
        stats: (event: MessageEvent<string>) => {
            if (!event.data) return;
            try {
                const payload = JSON.parse(event.data) as SystemStats;
                setAdminStats(payload);
                setLastUpdated(dayjs().format('HH:mm:ss'));
            } catch (error) {
                console.warn('Invalid stats stream payload', error);
            }
        }
    }, { withCredentials: true });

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

    // Filter devices by selected date range
    const filteredDevices = useMemo(() => {
        if (!dateFrom && !dateTo) return devices;
        return devices.filter((d) => {
            if (!d.created_at) return false;
            const parsed = dayjs(d.created_at);
            if (!parsed.isValid()) return false;
            if (dateFrom && parsed.isBefore(dayjs(dateFrom), 'day')) return false;
            if (dateTo && parsed.isAfter(dayjs(dateTo), 'day')) return false;
            return true;
        });
    }, [devices, dateFrom, dateTo]);

    // Derived stats
    const activeBrands = useMemo(() => (adminStats.brands || []).filter((b: BrandSummary) => b.is_active).length, [adminStats.brands]);
    const activeCategories = useMemo(() => (adminStats.categories || []).filter((c: CategorySummary) => c.is_active).length, [adminStats.categories]);
    const totalDevices = (dateFrom || dateTo) ? filteredDevices.length : (adminStats.data?.devices || devices.length);

    const topCategories = useMemo(() => {
        const counts = new Map<string, number>();
        filteredDevices.forEach((d) => { const k = d.category || t('admin.dashboard.uncategorized'); counts.set(k, (counts.get(k) || 0) + 1); });
        return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
    }, [filteredDevices, t]);

    const topBrands = useMemo(() => {
        const counts = new Map<string, number>();
        filteredDevices.forEach((d) => { const k = d.brand || t('admin.dashboard.unbranded'); counts.set(k, (counts.get(k) || 0) + 1); });
        return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
    }, [filteredDevices, t]);

    const monthlyTrend = useMemo(() => {
        const refDate = dateTo ? dayjs(dateTo) : dayjs();
        const buckets = Array.from({ length: 6 }).map((_, idx) => {
            const date = refDate.subtract(5 - idx, 'month');
            return { key: date.format('YYYY-MM'), label: date.format('MMM'), value: 0 };
        });
        const bucketMap = new Map(buckets.map((b) => [b.key, b]));
        filteredDevices.forEach((d) => {
            if (!d.created_at) return;
            const parsed = dayjs(d.created_at);
            if (!parsed.isValid()) return;
            const bucket = bucketMap.get(parsed.format('YYYY-MM'));
            if (bucket) bucket.value += 1;
        });
        return buckets;
    }, [filteredDevices, dateTo, t]);

    const dailyDeviceGrowth = useMemo(() => {
        const refDate = dateTo ? dayjs(dateTo) : dayjs();
        const days = Array.from({ length: 30 }).map((_, idx) => {
            const date = refDate.subtract(29 - idx, 'day');
            return { name: date.format('DD/MM'), date: date.format('YYYY-MM-DD'), value: 0 };
        });
        const dayMap = new Map(days.map((d) => [d.date, d]));
        filteredDevices.forEach((d) => {
            if (!d.created_at) return;
            const parsed = dayjs(d.created_at);
            if (!parsed.isValid()) return;
            const day = dayMap.get(parsed.format('YYYY-MM-DD'));
            if (day) day.value += 1;
        });
        return days;
    }, [filteredDevices, dateTo, t]);

    const recentDevices = useMemo(() => {
        return [...filteredDevices].sort((a, b) => {
            const dateA = a.created_at ? dayjs(a.created_at).valueOf() : 0;
            const dateB = b.created_at ? dayjs(b.created_at).valueOf() : 0;
            return dateB - dateA;
        }).slice(0, 6);
    }, [filteredDevices]);

    const brandStatusData = useMemo(() => [
        { name: t('admin.dashboard.charts.status_active'), value: activeBrands },
        { name: t('admin.dashboard.charts.status_inactive'), value: (adminStats.brands || []).length - activeBrands }
    ], [activeBrands, adminStats.brands, t]);

    const categoryStatusData = useMemo(() => [
        { name: t('admin.dashboard.charts.status_active'), value: activeCategories },
        { name: t('admin.dashboard.charts.status_inactive'), value: (adminStats.categories || []).length - activeCategories }
    ], [activeCategories, adminStats.categories, t]);

    if (loading && !adminStats.isLoaded) {
        return (
            <div className="admin-dashboard-container">
                <div className="admin-dashboard-header">
                    <Skeleton width={300} height={36} margin="0 0 12px 0" />
                    <Skeleton width={500} height={20} />
                </div>

                <div className="admin-dashboard-grid-stats" style={{ marginBottom: 24 }}>
                    {[1, 2, 3, 4].map(i => (
                        <div key={i} className="ui-card" style={{ height: 120 }}>
                            <Skeleton width="40%" height={16} margin="0 0 12px 0" />
                            <Skeleton width="80%" height={32} />
                        </div>
                    ))}
                </div>

                <div className="admin-dashboard-dnd-grid">
                    <div className="widget-span-6">
                        <div className="ui-card" style={{ height: 320 }}>
                            <Skeleton width="30%" height={24} margin="0 0 20px 0" />
                            <Skeleton height={200} />
                        </div>
                    </div>
                    <div className="widget-span-6">
                        <div className="ui-card" style={{ height: 320 }}>
                            <Skeleton width="30%" height={24} margin="0 0 20px 0" />
                            <Skeleton height={200} />
                        </div>
                    </div>
                </div>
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
                    <div className="admin-dashboard-header-controls">
                        <div className="admin-dashboard-date-range">
                            <input
                                type="date"
                                className="admin-dashboard-date-input"
                                value={dateFrom}
                                max={dateTo || undefined}
                                onChange={(e) => setDateFrom(e.target.value)}
                            />
                            <span className="admin-dashboard-date-sep">–</span>
                            <input
                                type="date"
                                className="admin-dashboard-date-input"
                                value={dateTo}
                                min={dateFrom || undefined}
                                onChange={(e) => setDateTo(e.target.value)}
                            />
                            {(dateFrom || dateTo) && (
                                <button
                                    className="admin-dashboard-date-clear"
                                    onClick={() => { setDateFrom(''); setDateTo(''); }}
                                    title={t('admin.dashboard.date_clear')}
                                >×</button>
                            )}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div className="admin-dashboard-live" style={{ alignSelf: 'stretch' }}>
                                <span className="admin-dashboard-live-dot" />
                                <span className="admin-dashboard-live-text">{lastUpdated || ''}</span>
                            </div>
                            <div style={{ position: 'relative' }}>
                                <button
                                    type="button"
                                    className={`ui-button ui-button-icon-only ${isEditMode ? 'ui-button-primary' : 'ui-button-outline'}`}
                                    onClick={() => { setIsEditMode(!isEditMode); setShowSettings(!isEditMode); }}
                                    title={isEditMode ? t('common.done', 'Done') : t('admin.dashboard.edit_layout', 'Edit Layout')}
                                    style={{ padding: '8px' }}
                                >
                                    <Settings2 size={18} />
                                </button>
                                {showSettings && (
                                    <WidgetSettingsPanel
                                        layout={layout}
                                        onToggleVisibility={toggleWidgetVisibility}
                                        onReset={resetLayout}
                                        onClose={() => setShowSettings(false)}
                                    />
                                )}
                            </div>
                        </div>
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

            <div style={{ marginBottom: '24px' }}>
                <StatCards
                    stats={adminStats.data}
                    brands={adminStats.brands || []}
                    categories={adminStats.categories || []}
                    activeBrands={activeBrands}
                    activeCategories={activeCategories}
                    totalDevices={totalDevices}
                />
            </div>

            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext items={layout.map(w => w.id)} strategy={rectSortingStrategy}>
                    <div className="admin-dashboard-dnd-grid">
                        {layout.map((widget) => {
                            if (!widget.visible && !isEditMode) return null;

                            return (
                                <SortableWidgetWrapper key={widget.id} id={widget.id} colSpan={widget.colSpan} isEditMode={isEditMode}>
                                    {!widget.visible && isEditMode && (
                                        <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.05)', zIndex: 10, backdropFilter: 'grayscale(1)', borderRadius: 16 }} />
                                    )}
                                    <div style={{ height: '100%', opacity: !widget.visible && isEditMode ? 0.5 : 1 }}>
                                        <WidgetRenderer
                                            id={widget.id}
                                            stats={adminStats.data}
                                            brands={adminStats.brands || []}
                                            categories={adminStats.categories || []}
                                            activeBrands={activeBrands}
                                            activeCategories={activeCategories}
                                            totalDevices={totalDevices}
                                            progressWidth={progressWidth}
                                            trendInnerHeight={trendInnerHeight}
                                            monthlyTrend={monthlyTrend}
                                            dailyDeviceGrowth={dailyDeviceGrowth}
                                            brandStatusData={brandStatusData}
                                            categoryStatusData={categoryStatusData}
                                            recentDevices={recentDevices}
                                            topCategories={topCategories}
                                            topBrands={topBrands}
                                            cpuContainerRef={cpuContainerRef}
                                            trendContainerRef={trendContainerRef}
                                            onDeviceClick={(id) => id && navigate(`/admin/srl/devices/${id}`)}
                                            onCategoriesClick={() => navigate('/admin/cmp/categories')}
                                            onBrandsClick={() => navigate('/admin/cmp/brands')}
                                        />
                                    </div>
                                </SortableWidgetWrapper>
                            );
                        })}
                    </div>
                </SortableContext>
            </DndContext>
        </div>
    );
};

export default Dashboard;
