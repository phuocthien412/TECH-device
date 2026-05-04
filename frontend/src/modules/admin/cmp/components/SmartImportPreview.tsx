import React from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Alert from '../../../../components/ui/Alert';
import Button from '../../../../components/ui/Button';
import Tabs from '../../../../components/ui/Tabs';
import Input from '../../../../components/ui/Input';
import { SimpleTable } from '../../../../components/common/SimpleTable';
import { TABLE_COLUMNS } from '../../../../utils/smartImportConfig';

interface SmartImportPreviewProps {
    deviceCount: number;
    previewTab: 'json' | 'table';
    setPreviewTab: (val: 'json' | 'table') => void;
    tableData: Record<string, unknown>[];
    jsonContent: string;
    setJsonContent: (val: string) => void;
    onCancel: () => void;
    onSave: () => void;
    loading: boolean;
}

export const SmartImportPreview: React.FC<SmartImportPreviewProps> = ({
    deviceCount,
    previewTab,
    setPreviewTab,
    tableData,
    jsonContent,
    setJsonContent,
    onCancel,
    onSave,
    loading
}) => {
    const { t } = useTranslation();

    return (
        <div>
            <Alert
                tone="info"
                message={t('cmp.smart_import.preview_title')}
                description={t('cmp.smart_import.preview_description')}
                className="smart-import-alert-box"
            />

            <div className="smart-import-stats-bar">
                <span className="smart-import-stat-item">
                    <CheckCircle2 size={16} className="smart-import-stat-icon" />
                    {t('cmp.smart_import.preview_total', { count: deviceCount }) || `Tổng số: ${deviceCount}`}
                </span>
            </div>

            <Tabs
                activeKey={previewTab}
                onChange={(key) => setPreviewTab(key as 'json' | 'table')}
                items={[
                    {
                        key: 'table',
                        label: t('cmp.smart_import.table_preview') || 'Table',
                        children: (
                            <div style={{ maxHeight: 400, overflowY: 'auto' }}>
                                <SimpleTable
                                    columns={TABLE_COLUMNS}
                                    dataSource={tableData}
                                    pagination={false}
                                    emptyText={t('cmp.smart_import.no_preview_data') || 'No data'}
                                />
                            </div>
                        )
                    },
                    {
                        key: 'json',
                        label: 'JSON',
                        children: (
                            <Input
                                multiline
                                rows={15}
                                value={jsonContent}
                                onChange={(e) => setJsonContent(e.target.value)}
                                className="smart-import-code-input"
                            />
                        )
                    }
                ]}
            />
            <div className="smart-import-preview-actions">
                <Button variant="outline" onClick={onCancel}>
                    {t('common.cancel')}
                </Button>
                <Button variant="primary" icon={<Save size={16} />} onClick={onSave} loading={loading}>
                    {t('cmp.smart_import.save_import')}
                </Button>
            </div>
        </div>
    );
};
