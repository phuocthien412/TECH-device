import React from 'react';
import { useTranslation } from 'react-i18next';
import Collapse from '../../../../components/ui/Collapse';

const DepartmentsTab: React.FC = () => {
    const { t } = useTranslation();

    return (
        <div className="hg-tab-content">
            <div className="hg-tab-header">
                <h3 className="hg-tab-title">{t('admin.layout.help.departments_guide.title')}</h3>
                <p className="hg-tab-desc">{t('admin.layout.help.departments_guide.description')}</p>
            </div>

            <Collapse
                items={[
                    {
                        key: '1',
                        label: t('admin.layout.help.departments_guide.manage_title'),
                        children: <p className="hg-collapse-text">{t('admin.layout.help.departments_guide.manage_desc')}</p>,
                    },
                    {
                        key: '2',
                        label: t('admin.layout.help.departments_guide.roles_title'),
                        children: <p className="hg-collapse-text">{t('admin.layout.help.departments_guide.roles_desc')}</p>,
                    },
                ]}
            />
        </div>
    );
};

export default DepartmentsTab;
