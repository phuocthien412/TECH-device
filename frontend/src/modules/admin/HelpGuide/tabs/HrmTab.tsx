import React from 'react';
import { useTranslation } from 'react-i18next';
import Collapse from '../../../../components/ui/Collapse';

const HrmTab: React.FC = () => {
    const { t } = useTranslation();

    const addSteps = [
        t('admin.layout.help.hrm_guide.add_step_1'),
        t('admin.layout.help.hrm_guide.add_step_2'),
        t('admin.layout.help.hrm_guide.add_step_3'),
        t('admin.layout.help.hrm_guide.add_step_4'),
    ];

    return (
        <div className="hg-tab-content">
            <div className="hg-tab-header">
                <h3 className="hg-tab-title">{t('admin.layout.help.hrm_guide.title')}</h3>
                <p className="hg-tab-desc">{t('admin.layout.help.hrm_guide.description')}</p>
            </div>

            <Collapse
                items={[
                    {
                        key: '1',
                        label: t('admin.layout.help.hrm_guide.add_employee_title'),
                        children: (
                            <ol className="hg-ordered-list">
                                {addSteps.map((step, i) => (
                                    <li key={i} className="hg-collapse-text">{step}</li>
                                ))}
                            </ol>
                        ),
                    },
                    {
                        key: '2',
                        label: t('admin.layout.help.hrm_guide.edit_employee_title'),
                        children: <p className="hg-collapse-text">{t('admin.layout.help.hrm_guide.edit_desc')}</p>,
                    },
                    {
                        key: '3',
                        label: t('admin.layout.help.hrm_guide.avatar_title'),
                        children: <p className="hg-collapse-text">{t('admin.layout.help.hrm_guide.avatar_desc')}</p>,
                    },
                ]}
            />
        </div>
    );
};

export default HrmTab;
