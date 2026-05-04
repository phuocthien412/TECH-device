import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Card from '../../../../components/ui/Card';

import type { DeviceRawData } from '../../../../types/device';
import type { ConfirmPopupProps } from '../../../../components/common/ConfirmPopup';

interface VisualSpecGeneralCardProps {
    data: DeviceRawData;
    mode: 'full' | 'flat';
    onGeneralInfoChange: (e: unknown, allValues: Record<string, string>) => void;
    onConfirmDelete: (options: Omit<ConfirmPopupProps, 'icon' | 'okType' | 'okText' | 'cancelText'>) => void;
}

export const VisualSpecGeneralCard: React.FC<VisualSpecGeneralCardProps> = ({ data, mode, onGeneralInfoChange, onConfirmDelete }) => {
    const { t } = useTranslation();

    return (
        <Card title={mode === 'flat' ? t('cmp.device_detail.display_attributes') || "Display Attributes" : "General Information"} tone="borderless" className="visual-spec-card">
            <div className="visual-spec-general">
                {Object.entries(data.general_info || {})
                    .filter(([key]) => !['brand', 'category'].includes(key.toLowerCase()))
                    .map(([key, value]) => (
                        <div key={key} className="visual-spec-general-row">
                            <input
                                className="visual-spec-input visual-spec-key"
                                value={key}
                                onChange={(e) => {
                                    const newInfo = { ...(data.general_info || {}) };
                                    const val = newInfo[key];
                                    delete newInfo[key];
                                    newInfo[e.target.value] = val || '';
                                    onGeneralInfoChange(null, newInfo);
                                }}
                                placeholder="Field Name"
                            />
                            <textarea
                                className="visual-spec-textarea"
                                value={value as string}
                                onChange={(e) => {
                                    const newInfo = { ...(data.general_info || {}) };
                                    newInfo[key] = e.target.value;
                                    onGeneralInfoChange(null, newInfo);
                                }}
                                placeholder="Value"
                                rows={1}
                            />
                            <button
                                type="button"
                                className="ui-button ui-button-ghost ui-button-danger"
                                onClick={() => {
                                    onConfirmDelete({
                                        title: t('common.confirm_delete_title'),
                                        content: t('cmp.editor.delete_field_confirm', {
                                            name: key,
                                        }),
                                        onConfirm: () => {
                                            const newInfo = { ...(data.general_info || {}) };
                                            delete newInfo[key];
                                            onGeneralInfoChange(null, newInfo);
                                        },
                                    });
                                }}
                            >
                                <Trash2 size={16} />
                            </button>
                        </div>
                    ))}
                <button
                    type="button"
                    className="ui-button ui-button-outline visual-spec-add"
                    onClick={() => {
                        const newInfo = { ...(data.general_info || {}), '': '' };
                        onGeneralInfoChange(null, newInfo);
                    }}
                >
                    <Plus size={16} />
                    Add Field
                </button>
            </div>
        </Card>
    );
};
