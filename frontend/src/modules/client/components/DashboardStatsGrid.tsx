import React, { useEffect, useMemo, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Laptop, Layers, LayoutGrid, Users } from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { usePermissions } from '../../../hooks/usePermissions';
import axiosClient from '../../../api/axiosClient';
import type { ApiResponse, BrandOption, CategoryOption } from '../../../types/client';
import type { PermissionKey } from '../../../types/admin';
import Card from '../../../components/ui/Card';
import AnimatedNumber from '../../../components/common/AnimatedNumber';

const DashboardStatsGrid: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    
    const user = useAppStore(state => state.user);
    const { hasPermission } = usePermissions(user?.role || null);
    
    const clientStats = useAppStore(state => state.clientStats);
    const setClientStats = useAppStore(state => state.setClientStats);

    const hasFetched = useRef(false);

    const fetchStats = useCallback(async () => {
        try {
            const [srlCountRes, cmpCountRes, categoriesRes, brandsRes] = await Promise.allSettled([
                axiosClient.get<ApiResponse<{ count: number }>>('/srl/devices/count'),
                axiosClient.get<ApiResponse<{ count: number }>>('/cmp/devices/count'),
                axiosClient.get<ApiResponse<CategoryOption[]>>('/categories', { params: { limit: 10000, is_active: true } }),
                axiosClient.get<ApiResponse<BrandOption[]>>('/brands', { params: { limit: 10000, is_active: true } }),
            ]);

            const srlData = srlCountRes.status === 'fulfilled'
                ? (srlCountRes.value as unknown as ApiResponse<{ count: number }>).data
                : null;

            const cmpData = cmpCountRes.status === 'fulfilled'
                ? (cmpCountRes.value as unknown as ApiResponse<{ count: number }>).data
                : null;

            const categoriesData = categoriesRes.status === 'fulfilled'
                ? (categoriesRes.value as unknown as ApiResponse<CategoryOption[]>).data
                : [];

            const brandsData = brandsRes.status === 'fulfilled'
                ? (brandsRes.value as unknown as ApiResponse<BrandOption[]>).data
                : [];

            if (srlCountRes.status === 'rejected') console.error('Failed to fetch SRL stats:', srlCountRes.reason);
            if (cmpCountRes.status === 'rejected') console.error('Failed to fetch CMP stats:', cmpCountRes.reason);

            setClientStats({
                srlCount: srlData?.count || 0,
                cmpCount: cmpData?.count || 0,
                categories: categoriesData?.length || 0,
                brands: brandsData?.length || 0,
                isLoaded: true
            });
        } catch (error) {
            console.error('Failed to fetch stats:', error);
        }
    }, [setClientStats]);

    useEffect(() => {
        if (hasFetched.current) return;
        hasFetched.current = true;
        fetchStats();
    }, [fetchStats]);


    const statCards = useMemo(
        () => {
            const cards = [
                {
                    key: 'srl_devices',
                    title: t('client.dashboard.stats.srl_devices'),
                    value: clientStats.srlCount,
                    icon: <Laptop size={22} />,
                    color: '#0d9488',
                    accent: '#14b8a6',
                    max: 120,
                    shadow: 'rgba(13, 148, 136, 0.18)',
                    permission: 'client.products.view',
                    path: '/client/products'
                },
                {
                    key: 'cmp_devices',
                    title: t('client.dashboard.stats.cmp_devices'),
                    value: clientStats.cmpCount,
                    icon: <Layers size={22} />,
                    color: '#6366f1',
                    accent: '#a855f7',
                    max: 120,
                    shadow: 'rgba(99, 102, 241, 0.18)',
                    permission: 'client.comparison.view',
                    path: '/client/comparison'
                },
                {
                    key: 'categories',
                    title: t('client.dashboard.stats.categories'),
                    value: clientStats.categories,
                    icon: <LayoutGrid size={22} />,
                    color: '#0ea5e9',
                    accent: '#14b8a6',
                    max: 40,
                    shadow: 'rgba(14, 165, 233, 0.18)',
                    path: '/client/search'
                },
                {
                    key: 'brands',
                    title: t('client.dashboard.stats.brands'),
                    value: clientStats.brands,
                    icon: <Users size={22} />,
                    color: '#f59e0b',
                    accent: '#f97316',
                    max: 80,
                    shadow: 'rgba(245, 158, 11, 0.18)',
                    path: '/client/search'
                },
            ];

            return cards.filter(card => !card.permission || hasPermission(card.permission as PermissionKey));
        },
        [clientStats, t, hasPermission]
    );

    return (
        <div className="client-dashboard-container">
            <div className="client-dashboard-stats-grid">
                {statCards.map((card, index) => (
                    <Card
                        key={card.key}
                        className={`client-dashboard-stat-card animate-enter ${card.path ? 'is-clickable' : ''}`}
                        style={{ animationDelay: `${300 + (index * 100)}ms` }}
                        onClick={card.path ? () => navigate(card.path) : undefined}
                    >
                        <div
                            className="client-dashboard-stat-bar"
                            style={{
                                background: `linear-gradient(90deg, ${card.color}, ${card.accent})`,
                            }}
                        />
                        <div className="client-dashboard-stat-icon" style={{ color: card.color }}>
                            {card.icon}
                        </div>
                        <div className="client-dashboard-stat-title">{card.title}</div>
                        <div className="client-dashboard-stat-value" style={{ color: card.color }}>
                            <AnimatedNumber value={card.value} />
                        </div>
                        <div className="client-dashboard-progress">
                            <span
                                style={{
                                    width: `${Math.min((card.value / card.max) * 100, 100)}%`,
                                    background: card.color,
                                    boxShadow: `0 8px 18px ${card.shadow}`,
                                    transition: 'width 1.5s ease-out'
                                }}
                            />
                        </div>
                    </Card>
                ))}
            </div>
        </div>
    );
};

export default DashboardStatsGrid;
