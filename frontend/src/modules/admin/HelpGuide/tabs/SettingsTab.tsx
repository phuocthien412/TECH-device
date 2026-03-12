import React from 'react';
import { useTranslation } from 'react-i18next';
import Alert from '../../../../components/ui/Alert';

const SettingsTab: React.FC = () => {
    const { t } = useTranslation();

    const items = [
        t('admin.layout.help.settings_guide.theme'),
        t('admin.layout.help.settings_guide.language'),
        t('admin.layout.help.settings_guide.prompts'),
    ];

    return (
        <div className="hg-tab-content">
            <div className="hg-tab-header">
                <h3 className="hg-tab-title">{t('admin.layout.help.settings_guide.title')}</h3>
                <p className="hg-tab-desc">{t('admin.layout.help.settings_guide.description')}</p>
            </div>

            <ul className="hg-bullet-list">
                {items.map((item, i) => (
                    <li key={i} className="hg-bullet-item">{item}</li>
                ))}
            </ul>

            <div className="hg-divider" />

            <h4 className="hg-subsection-title">{t('admin.layout.help.settings_guide.prompts_title')}</h4>
            <p className="hg-tab-desc">{t('admin.layout.help.settings_guide.prompts_desc')}</p>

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
