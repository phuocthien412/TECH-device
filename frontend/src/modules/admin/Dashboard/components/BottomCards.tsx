import React from 'react';
import { useTranslation } from 'react-i18next';
import { TrendingUp } from 'lucide-react';
import dayjs from 'dayjs';
import Card from '../../../../components/ui/Card';
import Tag from '../../../../components/ui/Tag';
import Avatar from '../../../../components/ui/Avatar';
import Progress from '../../../../components/ui/Progress';
import Divider from '../../../../components/ui/Divider';
import Empty from '../../../../components/ui/Empty';
import type { DeviceSummary } from '../../../../types/admin';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

interface BottomCardsProps {
    recentDevices: DeviceSummary[];
    topCategories: [string, number][];
    topBrands: [string, number][];
    totalDevices: number;
    onDeviceClick: (id?: string) => void;
    onCategoriesClick: () => void;
    onBrandsClick: () => void;
}

const BottomCards: React.FC<BottomCardsProps> = ({
    recentDevices, topCategories, topBrands, totalDevices,
    onDeviceClick, onCategoriesClick, onBrandsClick
}) => {
    const { t } = useTranslation();

    return (
        <div className="admin-dashboard-grid admin-dashboard-grid-main">
            {/* Recent devices */}
            <Card title={t('admin.dashboard.recent_devices')} tone="borderless" className="admin-dashboard-recent-devices-card">
                {recentDevices.length === 0 ? (
                    <Empty description={t('admin.dashboard.no_devices')} />
                ) : (
                    <div className="admin-dashboard-recent-devices-list">
                        {recentDevices.map((item) => (
                            <div key={item._id} className="admin-dashboard-recent-device-item admin-dashboard-clickable"
                                role="button" tabIndex={0}
                                onClick={() => onDeviceClick(item._id)}
                                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onDeviceClick(item._id); } }}>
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

            {/* Taxonomy snapshot */}
            <Card title={t('admin.dashboard.taxonomy_snapshot')} tone="borderless" className="admin-dashboard-taxonomy-card">
                <div className="admin-dashboard-taxonomy-space">
                    <div className="admin-dashboard-taxonomy-section">
                        <div className="admin-dashboard-taxonomy-title">{t('admin.dashboard.top_categories')}</div>
                        <div className="admin-dashboard-taxonomy-content">
                            {topCategories.length === 0 && <Empty description={t('admin.dashboard.no_categories')} />}
                            {topCategories.map(([name, count]) => (
                                <div key={name} className="admin-dashboard-top-category-item admin-dashboard-clickable"
                                    role="button" tabIndex={0} onClick={onCategoriesClick}
                                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onCategoriesClick(); } }}>
                                    <div className="admin-dashboard-top-category-content">
                                        <span>{name}</span>
                                        <Progress percent={totalDevices ? Math.round((count / totalDevices) * 100) : 0} height={6} className="admin-dashboard-mini-progress" />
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
                                <button key={name} type="button" className="admin-dashboard-tag-button" onClick={onBrandsClick}>
                                    <Tag tone="cyan" icon={<TrendingUp size={12} />}>{name} | {count}</Tag>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </Card>
        </div>
    );
};

export default BottomCards;
