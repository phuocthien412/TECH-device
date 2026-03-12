import React from 'react';
import { useTranslation } from 'react-i18next';
import Collapse from '../../../../components/ui/Collapse';

const DashboardTab: React.FC = () => {
    const { t } = useTranslation();

    return (
        <div className="hg-tab-content">
            <div className="hg-tab-header">
                <h3 className="hg-tab-title">{t('admin.layout.help.dashboard_guide.title')}</h3>
                <p className="hg-tab-desc">{t('admin.layout.help.dashboard_guide.description')}</p>
            </div>

            <Collapse
                items={[
                    {
                        key: '1',
                        label: t('admin.layout.help.dashboard_guide.stats_title'),
                        children: <p className="hg-collapse-text">{t('admin.layout.help.dashboard_guide.stats_desc')}</p>,
                    },
                    {
                        key: '2',
                        label: t('admin.layout.help.dashboard_guide.taxonomy_title'),
                        children: <p className="hg-collapse-text">{t('admin.layout.help.dashboard_guide.taxonomy_desc')}</p>,
                    },
                    {
                        key: '3',
                        label: t('admin.layout.help.dashboard_guide.charts_title'),
                        children: <p className="hg-collapse-text">{t('admin.layout.help.dashboard_guide.charts_desc')}</p>,
                    },
                ]}
            />
        </div>
    );
};

export default DashboardTab;
