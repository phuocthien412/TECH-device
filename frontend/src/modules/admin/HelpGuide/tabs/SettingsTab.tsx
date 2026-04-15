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
                    {
                        key: '5',
                        label: t('admin.layout.help.settings_guide.smtp_title', 'SMTP Configuration'),
                        children: (
                            <div>
                                <p className="hg-collapse-text">{t('admin.layout.help.settings_guide.smtp_desc', 'Configure SMTP to send system emails (host, port, user, app-password, TLS).')}</p>
                                <ul className="hg-bullet-list">
                                    <li className="hg-bullet-item">SMTP Host & Port — e.g. smtp.gmail.com, port 587 (TLS).</li>
                                    <li className="hg-bullet-item">SMTP User — use App Password for Gmail; don't store plain passwords elsewhere.</li>
                                    <li className="hg-bullet-item">From Email — verified sender address used in outgoing messages.</li>
                                    <li className="hg-bullet-item">Test Connection — always run before saving; check logs on failure.</li>
                                </ul>
                                <p className="hg-collapse-text">See full guide: <a href="/docs/smtp-configuration.md" target="_blank" rel="noreferrer">docs/smtp-configuration.md</a></p>
                            </div>
                        ),
                    },
                    {
                        key: '6',
                        label: t('admin.layout.help.settings_guide.notification_title', 'Notification Settings'),
                        children: (
                            <div>
                                <p className="hg-collapse-text">{t('admin.layout.help.settings_guide.notification_desc', 'Settings controlling automatic expiry notifications and manual send limits.')}</p>
                                <ol className="hg-ordered-list">
                                    <li className="hg-collapse-text">Scheduler toggles: enable/disable automatic jobs.</li>
                                    <li className="hg-collapse-text">Schedule: daily/weekly/monthly send times (UTC).</li>
                                    <li className="hg-collapse-text">Performance: batch limit, debounce, retry delay to avoid overload.</li>
                                    <li className="hg-collapse-text">Manual send controls: cooldown, max recipients, per-user throttle.</li>
                                </ol>
                                <p className="hg-collapse-text">See full guide: <a href="/docs/expiring-email-notification-strategy.md" target="_blank" rel="noreferrer">docs/expiring-email-notification-strategy.md</a></p>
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
