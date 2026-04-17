import React from 'react';
import { Upload, FileText, CheckCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export const SmartImportStepsProgress: React.FC<{ currentStep: number }> = ({ currentStep }) => {
    const { t } = useTranslation();

    return (
        <div className="smart-import-steps-container">
            <div className="smart-import-progress-line">
                <div className={`smart-import-progress-fill step-${currentStep}`} />
            </div>

            {[
                { title: t('cmp.smart_import.step_input'), icon: <Upload size={16} /> },
                { title: t('cmp.smart_import.step_preview'), icon: <FileText size={16} /> },
                { title: t('cmp.smart_import.step_done'), icon: <CheckCircle size={16} /> }
            ].map((step, index) => {
                const isActive = index === currentStep;
                const isCompleted = index < currentStep;
                return (
                    <div key={index} className="smart-import-step-wrapper">
                        <div className={`smart-import-step-icon-wrapper ${isActive ? 'active' : isCompleted ? 'completed' : 'inactive'}`}>
                            {step.icon}
                        </div>
                        <span className={`smart-import-step-label ${isActive ? 'active' : ''}`}>
                            {step.title}
                        </span>
                    </div>
                );
            })}
        </div>
    );
};
