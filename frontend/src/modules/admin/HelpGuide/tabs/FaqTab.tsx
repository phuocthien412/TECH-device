import React from 'react';
import { useTranslation } from 'react-i18next';
import Collapse from '../../../../components/ui/Collapse';

const FaqTab: React.FC = () => {
    const { t } = useTranslation();

    const faqs = ['1', '2', '3', '4', '5'].map((n) => ({
        key: n,
        label: t(`admin.layout.help.faq.q${n}`),
        children: <p className="hg-collapse-text">{t(`admin.layout.help.faq.a${n}`)}</p>,
    }));

    return (
        <div className="hg-tab-content">
            <div className="hg-tab-header">
                <h3 className="hg-tab-title">{t('admin.layout.help.faq.title')}</h3>
            </div>

            <Collapse items={faqs} />
        </div>
    );
};

export default FaqTab;
