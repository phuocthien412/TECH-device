import React from 'react';
import { useTranslation } from 'react-i18next';
import Alert from '../../../../components/ui/Alert';
import Collapse from '../../../../components/ui/Collapse';

const SettingsTab: React.FC = () => {
    const { t } = useTranslation();

    return (
        <div className="hg-tab-content">
            <div className="hg-tab-header">
                <h3 className="hg-tab-title">{t('admin.layout.help.settings_guide.title')}</h3>
                <p className="hg-tab-desc">{t('admin.layout.help.settings_guide.description')}</p>
            </div>

            <Collapse
                items={[
                    {
                        key: '1',
                        label: t('admin.layout.help.settings_guide.prompts_title'),
                        children: (
                            <div>
                                <p className="hg-collapse-text">{t('admin.layout.help.settings_guide.prompts_desc')}</p>
                                <ol className="hg-ordered-list">
                                    <li className="hg-collapse-text">{t('admin.layout.help.settings_guide.prompts_step_1')}</li>
                                    <li className="hg-collapse-text">{t('admin.layout.help.settings_guide.prompts_step_2')}</li>
                                    <li className="hg-collapse-text">{t('admin.layout.help.settings_guide.prompts_step_3')}</li>
                                </ol>
                            </div>
                        ),
                    },
                    {
                        key: '2',
                        label: t('admin.layout.help.settings_guide.reports_title'),
                        children: (
                            <div>
                                <p className="hg-collapse-text">{t('admin.layout.help.settings_guide.reports_desc')}</p>
                                <ol className="hg-ordered-list">
                                    <li className="hg-collapse-text">{t('admin.layout.help.settings_guide.reports_step_1')}</li>
                                    <li className="hg-collapse-text">{t('admin.layout.help.settings_guide.reports_step_2')}</li>
                                </ol>
                            </div>
                        ),
                    },
                    {
                        key: '3',
                        label: t('admin.layout.help.settings_guide.export_title'),
                        children: (
                            <div>
                                <p className="hg-collapse-text">{t('admin.layout.help.settings_guide.export_desc')}</p>
                                <ol className="hg-ordered-list">
                                    <li className="hg-collapse-text">{t('admin.layout.help.settings_guide.export_step_1')}</li>
                                    <li className="hg-collapse-text">{t('admin.layout.help.settings_guide.export_step_2')}</li>
                                </ol>
                            </div>
                        ),
                    },
                    {
                        key: '4',
                        label: t('admin.layout.help.settings_guide.backup_title'),
                        children: (
                            <div>
                                <p className="hg-collapse-text">{t('admin.layout.help.settings_guide.backup_desc')}</p>
                                <ol className="hg-ordered-list">
                                    <li className="hg-collapse-text">{t('admin.layout.help.settings_guide.backup_step_1')}</li>
                                    <li className="hg-collapse-text">{t('admin.layout.help.settings_guide.backup_step_2')}</li>
                                    <li className="hg-collapse-text">{t('admin.layout.help.settings_guide.backup_step_3')}</li>
                                </ol>
                            </div>
                        ),
                    },
                ]}
            />

            <Alert
                message={t('admin.layout.help.settings_guide.prompts_warning')}
                tone="warning"
                showIcon
                className="hg-alert"
            />
        </div>
    );
};

export default SettingsTab;
