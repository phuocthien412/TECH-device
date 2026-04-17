import React from 'react';
import { Info, Copy, FileSpreadsheet, Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Alert from '../../../../components/ui/Alert';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import { getMinimalJSONString } from '../../../../utils/jsonSampleDataCMP';

interface SmartImportJsonInputProps {
    textData: string;
    setTextData: (val: string) => void;
    onFetchAiPrompt: () => void;
    onCopySample: () => void;
}

export const SmartImportJsonInput: React.FC<SmartImportJsonInputProps> = ({
    textData,
    setTextData,
    onFetchAiPrompt,
    onCopySample,
}) => {
    const { t } = useTranslation();

    return (
        <div className="smart-import-json-section">
            <div className="smart-import-json-section">
                <h4 className="smart-import-json-section-title">{t('cmp.smart_import.json_format_title')}</h4>
                <ul className="smart-import-json-list">
                    <li>{t('cmp.smart_import.json_format_1')}</li>
                    <li>{t('cmp.smart_import.json_format_2')}</li>
                    <li>{t('cmp.smart_import.json_format_3')}</li>
                </ul>
            </div>

            <div className="smart-import-json-section">
                <h4 className="smart-import-json-section-title">{t('cmp.smart_import.example_title')}</h4>
                <pre className="smart-import-json-example">
                    {getMinimalJSONString()}
                </pre>
            </div>

            <div className="smart-import-json-actions">
                <Button size="small" variant="outline" icon={<Info size={14} />} onClick={onFetchAiPrompt}>
                    {t('cmp.smart_import.get_ai_instructions')}
                </Button>
                <Button size="small" variant="outline" icon={<Copy size={14} />} onClick={onCopySample}>
                    {t('cmp.smart_import.copy_sample_json')}
                </Button>
            </div>

            <Input
                multiline
                rows={10}
                value={textData}
                onChange={(e) => setTextData(e.target.value)}
                placeholder={t('cmp.smart_import.paste_placeholder')}
                className="smart-import-code-input"
            />
        </div>
    );
};

interface SmartImportExcelInputProps {
    excelFile: File | null;
    onDownloadSample: () => void;
    onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const SmartImportExcelInput: React.FC<SmartImportExcelInputProps> = ({
    excelFile,
    onDownloadSample,
    onFileSelect,
}) => {
    return (
        <div className="smart-import-json-section">
            <Alert
                tone="info"
                message="Định dạng file Excel theo chuẩn JSON"
                description={
                    <div className="smart-import-description-text">
                        <p><strong>Cột A:</strong> Tên field theo chuẩn JSON (Product, Part Number, ...)</p>
                        <p><strong>Cột B, C...:</strong> Từng model thiết bị</p>
                        <p><strong>Categories:</strong> Dòng không có dấu cách đầu = general_info</p>
                    </div>
                }
                className="smart-import-alert-box"
            />

            <div className="smart-import-download-wrapper">
                <Button
                    variant="secondary"
                    icon={<Download size={16} />}
                    onClick={onDownloadSample}
                >
                    Tải file Excel mẫu (.xlsx)
                </Button>
            </div>

            <div className="smart-import-excel-upload-zone">
                <input
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={onFileSelect}
                    className="smart-import-hidden-input"
                    id="excel-upload"
                />
                <label htmlFor="excel-upload" className="smart-import-upload-label">
                    <div className="smart-import-excel-icon">
                        <FileSpreadsheet size={32} className="smart-import-icon-center" />
                    </div>
                    <Button variant="outline" onClick={() => document.getElementById('excel-upload')?.click()}>
                        Chọn file Excel
                    </Button>
                    {excelFile && <div className="smart-import-excel-file-name">{excelFile.name}</div>}
                </label>
            </div>
        </div>
    );
};
