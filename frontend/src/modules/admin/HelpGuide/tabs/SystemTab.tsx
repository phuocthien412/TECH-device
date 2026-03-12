import React from 'react';
import { useTranslation } from 'react-i18next';
import Collapse from '../../../../components/ui/Collapse';

const SystemTab: React.FC = () => {
    const { t } = useTranslation();

    return (
        <div className="hg-tab-content">
            <div className="hg-tab-header">
                <h3 className="hg-tab-title">{t('admin.layout.help.system_guide.title')}</h3>
                <p className="hg-tab-desc">{t('admin.layout.help.system_guide.description')}</p>
            </div>

            <Collapse
                items={[
                    {
                        key: '1',
                        label: t('admin.layout.help.system_guide.deploy_title'),
                        children: (
                            <div>
                                <p className="hg-collapse-text">{t('admin.layout.help.system_guide.deploy_desc')}</p>
                                <div className="hg-codeblock hg-codeblock--green">
                                    docker-compose up -d --build
                                </div>
                            </div>
                        ),
                    },
                    {
                        key: '2',
                        label: t('admin.layout.help.system_guide.logs_title'),
                        children: (
                            <div>
                                <p className="hg-collapse-text">{t('admin.layout.help.system_guide.logs_desc')}</p>
                                <div className="hg-codeblock">
                                    <span className="hg-code-comment"># View all logs</span>
                                    <br />
                                    <span className="hg-code-cmd">docker-compose logs -f</span>
                                    <br /><br />
                                    <span className="hg-code-comment"># View backend logs</span>
                                    <br />
                                    <span className="hg-code-cmd">docker-compose logs -f backend</span>
                                </div>
                            </div>
                        ),
                    },
                    {
                        key: '3',
                        label: t('admin.layout.help.system_guide.backup_title'),
                        children: <p className="hg-collapse-text">{t('admin.layout.help.system_guide.backup_desc')}</p>,
                    },
                    {
                        key: '4',
                        label: t('admin.layout.help.system_guide.localization_title', 'Localization (Languages)'),
                        children: (
                            <p className="hg-collapse-text">
                                {t('admin.layout.help.system_guide.localization_desc', "To modify text or add translations, edit files in 'frontend/src/i18n/locales/'. Use 'en.json' for English and 'vi.json' for Vietnamese.")}
                            </p>
                        ),
                    },
                ]}
            />
        </div>
    );
};

export default SystemTab;
