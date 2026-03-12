import React from 'react';
import { useTranslation } from 'react-i18next';
import { LayoutDashboard, Lightbulb, User, Users, Laptop } from 'lucide-react';

const OverviewTab: React.FC = () => {
    const { t } = useTranslation();

    const cards = [
        {
            icon: <LayoutDashboard size={22} />,
            title: t('admin.layout.help.dashboard_title'),
            desc: t('admin.layout.help.dashboard_desc'),
            color: 'blue',
        },
        {
            icon: <User size={22} />,
            title: t('admin.layout.help.users_title'),
            desc: t('admin.layout.help.users_desc'),
            color: 'green',
        },
        {
            icon: <Users size={22} />,
            title: t('admin.layout.help.hrm_title'),
            desc: t('admin.layout.help.hrm_desc'),
            color: 'yellow',
        },
        {
            icon: <Laptop size={22} />,
            title: t('admin.layout.help.devices_title'),
            desc: t('admin.layout.help.devices_desc'),
            color: 'purple',
        },
    ];

    const features = [
        t('admin.layout.help.feature_1'),
        t('admin.layout.help.feature_2'),
        t('admin.layout.help.feature_3'),
        t('admin.layout.help.feature_4'),
    ];

    return (
        <div className="hg-tab-content">
            <div className="hg-tab-header">
                <h3 className="hg-tab-title">{t('admin.layout.help.overview.title')}</h3>
                <p className="hg-tab-desc">{t('admin.layout.help.overview.description')}</p>
            </div>

            <div className="hg-section-label">
                <Lightbulb size={16} />
                {t('admin.layout.help.quick_start')}
            </div>

            <div className="hg-cards-grid">
                {cards.map((item, i) => (
                    <div key={i} className={`hg-card hg-card--${item.color}`}>
                        <div className={`hg-card-icon hg-icon--${item.color}`}>{item.icon}</div>
                        <div>
                            <div className="hg-card-title">{item.title}</div>
                            <div className="hg-card-desc">{item.desc}</div>
                        </div>
                    </div>
                ))}
            </div>

            <div className="hg-divider" />

            <div className="hg-section-label">
                {t('admin.layout.help.features')}
            </div>
            <div className="hg-pills">
                {features.map((f, i) => (
                    <span key={i} className="hg-pill">
                        <span className="hg-pill-dot" />
                        {f}
                    </span>
                ))}
            </div>
        </div>
    );
};

export default OverviewTab;
