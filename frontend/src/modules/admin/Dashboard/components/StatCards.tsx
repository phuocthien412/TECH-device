import React from 'react';
import { useTranslation } from 'react-i18next';
import { Grid, Laptop, Layers, Users } from 'lucide-react';
import Card from '../../../../components/ui/Card';
import type { SystemStats, BrandSummary, CategorySummary } from '../../../../types/admin';

interface StatCardsProps {
    stats: SystemStats | null;
    brands: BrandSummary[];
    categories: CategorySummary[];
    activeBrands: number;
    activeCategories: number;
    totalDevices: number;
}

const StatCards: React.FC<StatCardsProps> = ({ stats, brands, categories, activeBrands, activeCategories, totalDevices }) => {
    const { t } = useTranslation();

    return (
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
                    <p className="admin-dashboard-stat-desc">{t('admin.dashboard.total_brands', { count: brands.length })}</p>
                </div>
            </Card>
            <Card tone="borderless" className="admin-dashboard-stat-card admin-dashboard-stat-card-categories">
                <div className="admin-dashboard-stat">
                    <div className="admin-dashboard-stat-label">
                        <Grid className="admin-dashboard-stat-icon text-teal" />
                        <span>{t('admin.dashboard.active_categories')}</span>
                    </div>
                    <div className="admin-dashboard-stat-value text-teal">{activeCategories}</div>
                    <p className="admin-dashboard-stat-desc">{t('admin.dashboard.total_categories', { count: categories.length })}</p>
                </div>
            </Card>
        </div>
    );
};

export default StatCards;
