import React from 'react';
import { useTranslation } from 'react-i18next';
import Collapse from '../../../../components/ui/Collapse';

const DevicesTab: React.FC = () => {
    const { t } = useTranslation();

    const manageSteps = [
        t('admin.layout.help.devices_guide.manage_step_1'),
        t('admin.layout.help.devices_guide.manage_step_2'),
        t('admin.layout.help.devices_guide.manage_step_3'),
    ];

    const importSteps = [
        t('admin.layout.help.devices_guide.import_step_1'),
        t('admin.layout.help.devices_guide.import_step_2'),
        t('admin.layout.help.devices_guide.import_step_3'),
    ];

    const notificationSteps = [
        t('admin.layout.help.devices_guide.notifications_step_1'),
        t('admin.layout.help.devices_guide.notifications_step_2'),
        t('admin.layout.help.devices_guide.notifications_step_3'),
    ];

    return (
        <div className="hg-tab-content">
            <div className="hg-tab-header">
                <h3 className="hg-tab-title">{t('admin.layout.help.devices_guide.title')}</h3>
                <p className="hg-tab-desc">{t('admin.layout.help.devices_guide.description')}</p>
            </div>

            <Collapse
                items={[
                    {
                        key: '1',
                        label: t('admin.layout.help.devices_guide.manage_title'),
                        children: (
                            <ol className="hg-ordered-list">
                                {manageSteps.map((s, i) => (
                                    <li key={i} className="hg-collapse-text">{s}</li>
                                ))}
                            </ol>
                        ),
                    },
                    {
                        key: '2',
                        label: t('admin.layout.help.devices_guide.smart_import_title'),
                        children: (
                            <div>
                                <p className="hg-collapse-text">{t('admin.layout.help.devices_guide.smart_import_desc')}</p>
                                <ol className="hg-ordered-list">
                                    {importSteps.map((s, i) => (
                                        <li key={i} className="hg-collapse-text">{s}</li>
                                    ))}
                                </ol>
                            </div>
                        ),
                    },
                    {
                        key: '3',
                        label: t('admin.layout.help.devices_guide.editors_title'),
                        children: (
                            <div className="hg-editor-info">
                                <div className="hg-editor-block">
                                    <span className="hg-editor-label">{t('admin.layout.help.devices_guide.visual_editor')}</span>
                                    <p className="hg-collapse-text">{t('admin.layout.help.devices_guide.visual_editor_desc')}</p>
                                </div>
                                <div className="hg-editor-block">
                                    <span className="hg-editor-label">{t('admin.layout.help.devices_guide.json_editor')}</span>
                                    <p className="hg-collapse-text">{t('admin.layout.help.devices_guide.json_editor_desc')}</p>
                                </div>
                            </div>
                        ),
                    },
                    {
                        key: '4',
                        label: t('admin.layout.help.devices_guide.brands_categories_title'),
                        children: <p className="hg-collapse-text">{t('admin.layout.help.devices_guide.brands_categories_desc')}</p>,
                    },
                    {
                        key: '5',
                        label: t('admin.layout.help.devices_guide.expiring_title'),
                        children: <p className="hg-collapse-text">{t('admin.layout.help.devices_guide.expiring_desc')}</p>,
                    },
                    {
                        key: 'status_milestones',
                        label: t('admin.layout.help.devices_guide.status_milestones_title'),
                        children: <p className="hg-collapse-text">{t('admin.layout.help.devices_guide.status_milestones_desc')}</p>,
                    },
                    {
                        key: '6',
                        label: t('admin.layout.help.devices_guide.notifications_title'),
                        children: (
                            <div>
                                <p className="hg-collapse-text">{t('admin.layout.help.devices_guide.notifications_desc')}</p>
                                <ol className="hg-ordered-list">
                                    {notificationSteps.map((s, i) => (
                                        <li key={i} className="hg-collapse-text">{s}</li>
                                    ))}
                                </ol>
                            </div>
                        ),
                    },
                ]}
            />
        </div>
    );
};

export default DevicesTab;
