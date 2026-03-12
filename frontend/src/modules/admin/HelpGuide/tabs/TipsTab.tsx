import React from 'react';
import { useTranslation } from 'react-i18next';
import Collapse from '../../../../components/ui/Collapse';

const TipsTab: React.FC = () => {
    const { t } = useTranslation();

    return (
        <div className="hg-tab-content">
            <div className="hg-tab-header">
                <h3 className="hg-tab-title">{t('admin.layout.help.tips.title')}</h3>
            </div>

            <Collapse
                items={[
                    {
                        key: '1',
                        label: t('admin.layout.help.tips.keyboard_title'),
                        children: (
                            <ul className="hg-bullet-list">
                                {[
                                    t('admin.layout.help.tips.keyboard_1'),
                                    t('admin.layout.help.tips.keyboard_2'),
                                    t('admin.layout.help.tips.keyboard_3'),
                                ].map((item, i) => (
                                    <li key={i} className="hg-bullet-item">{item}</li>
                                ))}
                            </ul>
                        ),
                    },
                    {
                        key: '2',
                        label: t('admin.layout.help.tips.performance_title'),
                        children: (
                            <ul className="hg-bullet-list">
                                {[
                                    t('admin.layout.help.tips.performance_1'),
                                    t('admin.layout.help.tips.performance_2'),
                                    t('admin.layout.help.tips.performance_3'),
                                ].map((item, i) => (
                                    <li key={i} className="hg-bullet-item">{item}</li>
                                ))}
                            </ul>
                        ),
                    },
                    {
                        key: '3',
                        label: t('admin.layout.help.tips.best_practices_title'),
                        children: (
                            <ul className="hg-bullet-list">
                                {[
                                    t('admin.layout.help.tips.best_practice_1'),
                                    t('admin.layout.help.tips.best_practice_2'),
                                    t('admin.layout.help.tips.best_practice_3'),
                                    t('admin.layout.help.tips.best_practice_4'),
                                ].map((item, i) => (
                                    <li key={i} className="hg-bullet-item">{item}</li>
                                ))}
                            </ul>
                        ),
                    },
                ]}
            />
        </div>
    );
};

export default TipsTab;
