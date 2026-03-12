import React from 'react';
import { useTranslation } from 'react-i18next';
import Alert from '../../../../components/ui/Alert';

const UsersTab: React.FC = () => {
    const { t } = useTranslation();

    const steps = [
        t('admin.layout.help.users_guide.step_1'),
        t('admin.layout.help.users_guide.step_2'),
        t('admin.layout.help.users_guide.step_3'),
        t('admin.layout.help.users_guide.step_4'),
    ];

    return (
        <div className="hg-tab-content">
            <div className="hg-tab-header">
                <h3 className="hg-tab-title">{t('admin.layout.help.users_guide.title')}</h3>
                <p className="hg-tab-desc">{t('admin.layout.help.users_guide.description')}</p>
            </div>

            <div className="hg-steps">
                {steps.map((step, i) => (
                    <div key={i} className="hg-step">
                        <div className="hg-step-num">{i + 1}</div>
                        <div className="hg-step-text">{step}</div>
                    </div>
                ))}
            </div>

            <Alert
                message={t('admin.layout.help.users_guide.note_title')}
                description={t('admin.layout.help.users_guide.note_desc')}
                tone="warning"
                showIcon
                className="hg-alert"
            />
        </div>
    );
};

export default UsersTab;
