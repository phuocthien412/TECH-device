import React, { useState, useEffect, useMemo } from 'react';
import { Upload, FileText, Save, CheckCircle2, Copy, Bot, FileSpreadsheet, Download } from 'lucide-react';
import { saveAs } from 'file-saver';
import CategorySelect from '../cmp/components/CategorySelect';
import { useTranslation } from 'react-i18next';
import { parseContractTrackingExcel } from '../../../utils/excelParser';
import { getJSONSampleString, getMinimalJSONString } from '../../../utils/jsonSampleData';
import Button from '../../../components/ui/Button';
import Modal from '../../../components/ui/Modal';
import Select from '../../../components/ui/Select';
import Input from '../../../components/ui/Input';
import Tabs from '../../../components/ui/Tabs';
import Alert from '../../../components/ui/Alert';
import { SimpleTable } from '../../../components/common/SimpleTable';
import { SRL_TABLE_COLUMNS, mapSrlTableData } from '../../../utils/smartImportConfig';
import { buildSampleExcelWorkbook } from '../../../utils/excelSampleData';
import { useConfirmPopup } from '../../../components/common/ConfirmPopup';
import { useNotify } from '../../../hooks/useNotify';
import { getDaysRemaining } from './deviceList/srlDeviceHelpers';
import '../../../styles/admin/srl/smart-import.css';



import { useBrands } from '../../../hooks/useBrands';
import { useSmartImportPrompt, useSmartImportPreview, useSaveImportSrlDevices } from '../../../hooks/useSrlDevices';

interface SmartImportProps {
    onSuccess?: () => void;
    trigger?: React.ReactNode;
}

interface AxiosError {
    response?: {
        data?: {
            detail?: string;
        };
    };
}

const SmartImport: React.FC<SmartImportProps> = ({ onSuccess, trigger }) => {
    const { t } = useTranslation();
    const { confirm } = useConfirmPopup();
    const { notify } = useNotify();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [currentStep, setCurrentStep] = useState(0);
    const [loading, setLoading] = useState(false);

    const { data: brandsConfig = [] } = useBrands();
    const brands = useMemo(() => brandsConfig.filter((b) => b.is_active !== false), [brandsConfig]);
    const { mutateAsync: getPreview } = useSmartImportPreview();
    const { mutateAsync: saveImport } = useSaveImportSrlDevices();
    const { data: cachedAiPrompt } = useSmartImportPrompt();

    // Form Data
    const [textData, setTextData] = useState('');
    const [jsonContent, setJsonContent] = useState('');
    const [importMode, setImportMode] = useState<'json' | 'excel'>('excel');
    const [excelFile, setExcelFile] = useState<File | null>(null);
    const [excelFileName, setExcelFileName] = useState<string>('');
    const [previewTab, setPreviewTab] = useState<'json' | 'table'>('table');

    // AI Prompt
    const [promptModalOpen, setPromptModalOpen] = useState(false);
    const [aiPrompt, setAiPrompt] = useState('');

    useEffect(() => {
        if (isModalOpen) {
            setCurrentStep(0);
            setJsonContent('');
            setTextData('');
            setImportMode('excel');
            setExcelFile(null);
            setExcelFileName('');
            setBrandId('');
            setCategoryValue('');
        }
    }, [isModalOpen]);

    const fetchAiPrompt = async () => {
        try {
            setAiPrompt(cachedAiPrompt as string);
            setPromptModalOpen(true);
        } catch {
            notify('error', t('common.error'), t('cmp.smart_import.fetch_ai_failed'));
        }
    };

    const handleCopySample = () => {
        try {
            const jsonStr = getJSONSampleString();
            navigator.clipboard.writeText(jsonStr);
            notify('success', t('common.success'), t('cmp.smart_import.sample_copied'));
            setTextData(jsonStr);
        } catch (error) {
            console.error('Error copying sample JSON:', error);
            notify('error', t('common.error'), t('cmp.smart_import.fetch_sample_failed'));
        }
    };

    // Generate and download sample Excel file for contract tracking
    const handleDownloadSampleExcel = async () => {
        try {
            const ExcelJS = await import('exceljs');
            const workbook = new ExcelJS.Workbook();
            
            // Build workbook structure and data from utility
            buildSampleExcelWorkbook(workbook);


            const buffer = await workbook.xlsx.writeBuffer();
            saveAs(new Blob([buffer]), 'aitc-tracking-contract-sample.xlsx');
            notify('success', t('common.success'), 'Đã tạo file mẫu (.xlsx)');
        } catch (error) {
            console.error('Unable to download sample Excel', error);
            notify('error', t('common.error'), 'Không thể tải file mẫu');
        }
    };


    // Handle Excel file upload
    const handleExcelUpload = async (file: File) => {
        try {
            setLoading(true);
            const devices = await parseContractTrackingExcel(file);

            if (devices.length === 0) {
                notify('warning', t('common.warning'), t('cmp.smart_import.no_devices_in_excel'));
                return;
            }

            const jsonString = devices.length === 1
                ? JSON.stringify(devices[0], null, 2)
                : JSON.stringify(devices, null, 2);

            setJsonContent(jsonString);
            setCurrentStep(1);
            notify('success', t('common.success'), `Đã đọc ${devices.length} thiết bị từ file Excel`);
        } catch (error) {
            console.error('Error parsing Excel:', error);
            const errorMessage = error instanceof Error ? error.message : 'Lỗi khi đọc file Excel';
            notify('error', t('common.error'), errorMessage);
            throw error;
        } finally {
            setLoading(false);
        }
    };

    // Step 1: Generate Preview
    const handlePreview = async () => {
        try {
            setLoading(true);

            if (importMode === 'excel') {
                if (!excelFile) {
                    notify('error', t('common.error'), t('cmp.smart_import.choose_excel_file'));
                    setLoading(false);
                    return;
                }
                try {
                    await handleExcelUpload(excelFile);
                } catch (error) {
                    // Error already handled in handleExcelUpload
                    console.error('Failed to process Excel file:', error);
                }
                return;
            }

            // JSON mode
            if (!textData.trim()) {
                notify('error', t('common.error'), t('cmp.smart_import.enter_content'));
                setLoading(false);
                return;
            }

            // Client-side validation for JSON
            try {
                JSON.parse(textData);
            } catch {
                notify('error', t('common.error'), t('cmp.smart_import.invalid_json'));
                setLoading(false);
                return;
            }

            const data = await getPreview(textData);
            setJsonContent(JSON.stringify(data, null, 2));
            setCurrentStep(1);
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as AxiosError).response?.data?.detail || t('cmp.smart_import.preview_failed')
                : t('cmp.smart_import.preview_failed');
            notify('error', t('common.error'), errorMessage);
        } finally {
            setLoading(false);
        }
    };

    // Step 2: Save Data
    // Local form states for brand/category
    const [brandId, setBrandId] = useState<string>('');
    const [categoryValue, setCategoryValue] = useState<string>('');

    const handleSave = async () => {
        try {
            let parsedJson: unknown;
            try {
                parsedJson = JSON.parse(jsonContent);
            } catch {
                notify('error', t('common.error'), t('cmp.smart_import.invalid_json'));
                return;
            }

            const applyBrandCategory = (item: Record<string, unknown>): Record<string, unknown> => {
                // Map specs to display if present
                const display = (item.display || item.specs || {}) as Record<string, unknown>;
                const detectedBrand = (display['brand'] as string) || (display['Brand'] as string);
                const detectedCategory = (display['category'] as string) || (display['Category'] as string);

                const merged: Record<string, unknown> = {
                    ...item,
                    display: display,
                    spec_order: item.spec_order || Object.keys(display),
                    service_status: item.service_status || 'normal',
                };
                if (brandId) {
                    (merged as Record<string, unknown>)['brand_id'] = brandId;
                    delete (merged as Record<string, unknown>)['brand'];
                    delete (merged as Record<string, unknown>)['Brand'];
                } else {
                    (merged as Record<string, unknown>)['brand'] = (item as Record<string, unknown>)['brand'] || detectedBrand;
                }

                if (categoryValue) {
                    (merged as Record<string, unknown>)['category'] = categoryValue;
                    delete (merged as Record<string, unknown>)['category_id'];
                    delete (merged as Record<string, unknown>)['Category'];
                } else {
                    (merged as Record<string, unknown>)['category'] = (item as Record<string, unknown>)['category'] || detectedCategory;
                }
                return merged;
            };

            // Build payload
            const payload = Array.isArray(parsedJson)
                ? parsedJson.map(item => applyBrandCategory(item as Record<string, unknown>))
                : [applyBrandCategory(parsedJson as Record<string, unknown>)];

            // Confirm before saving
            confirm({
                title: t('cmp.smart_import.confirm_save_title') || 'Xác nhận lưu dữ liệu',
                content: t('cmp.smart_import.confirm_save_desc', { count: parsedPreview.length }) || `Sẽ lưu ${parsedPreview.length} thiết bị. Tiếp tục?`,
                okText: t('common.confirm') || 'Confirm',
                cancelText: t('common.cancel') || 'Cancel',
                onConfirm: async () => {
                    setLoading(true);
                    try {
                        const res = await saveImport(payload) as any;
                        const responseData = res?.data || res;
                        const updatedCount = Number(responseData?.updated_count ?? 0);
                        const createdCount = Number(responseData?.created_count ?? 0);
                        const duplicateSerials: string[] = responseData?.duplicate_serials || [];

                        if (updatedCount > 0 || duplicateSerials.length > 0) {
                            const snDetail = duplicateSerials.length > 0
                                ? ` (S/N: ${duplicateSerials.slice(0, 5).join(', ')}${duplicateSerials.length > 5 ? '...' : ''})`
                                : '';
                            notify(
                                'warning',
                                'Nhập dữ liệu thành công',
                                `Đã thêm mới ${createdCount} thiết bị. Phát hiện và CẬP NHẬT ${updatedCount} thiết bị trùng Serial Number/Tên${snDetail} mà không bỏ qua.`
                            );
                        } else {
                            notify('success', t('common.success'), t('cmp.smart_import.import_success'));
                        }
                        setIsModalOpen(false);
                        if (onSuccess) onSuccess();
                    } catch (error: unknown) {
                        const errorMessage = error instanceof Error && 'response' in error
                            ? (error as AxiosError).response?.data?.detail || t('cmp.smart_import.save_failed')
                            : t('cmp.smart_import.save_failed');
                        notify('error', t('common.error'), errorMessage);
                    } finally {
                        setLoading(false);
                    }
                },
            });
        } catch {
            notify('error', t('common.error'), t('cmp.smart_import.save_failed'));
        }
    };

    const parsedPreview = useMemo(() => {
        try {
            const parsed = jsonContent ? JSON.parse(jsonContent) : [];
            return Array.isArray(parsed) ? parsed : [parsed];
        } catch {
            return [];
        }
    }, [jsonContent]);

    const previewParseError = useMemo(() => {
        try {
            if (!jsonContent) return null;
            JSON.parse(jsonContent);
            return null;
        } catch (e) {
            const msg = e instanceof Error ? e.message : t('cmp.smart_import.invalid_json');
            return msg;
        }
    }, [jsonContent, t]);

    const tableData = useMemo(() => {
        return mapSrlTableData(parsedPreview);
    }, [parsedPreview]);

    const summaryInfo = useMemo(() => {
        const contracts = new Set<string>();
        const brands = new Set<string>();
        const categories = new Set<string>();

        let m30 = 0, m90 = 0, m180 = 0, mExpired = 0, mActive = 0;

        tableData.forEach((row) => {
            if (row.contract_id) contracts.add(String(row.contract_id));
            if (row.brand) brands.add(String(row.brand));
            if (row.category) categories.add(String(row.category));

            if (row.end_date) {
                const days = getDaysRemaining(row.end_date as string);
                if (days !== null) {
                    if (days < 0) mExpired++;
                    else if (days <= 30) m30++;
                    else if (days <= 90) m90++;
                    else if (days <= 180) m180++;
                    else mActive++;
                }
            }
        });
        return {
            total: tableData.length,
            contracts: contracts.size,
            brands: brands.size,
            categories: categories.size,
            milestones: { m30, m90, m180, mExpired, mActive }
        };
    }, [tableData]);

    const duplicateSerialsInFile = useMemo(() => {
        const counts = new Map<string, number>();
        tableData.forEach((row) => {
            const sn = String(row.serial_number || '').trim();
            if (sn) {
                counts.set(sn, (counts.get(sn) || 0) + 1);
            }
        });
        return Array.from(counts.entries())
            .filter(([_, count]) => count > 1)
            .map(([sn]) => sn);
    }, [tableData]);

    const srlPreviewColumns = useMemo(() => {
        const cols = [...SRL_TABLE_COLUMNS];
        const serialIdx = cols.findIndex(c => c.key === 'serial_number');
        if (serialIdx !== -1) {
            cols[serialIdx] = {
                ...cols[serialIdx],
                render: (val: unknown) => {
                    const sn = String(val || '').trim();
                    const isDup = sn && duplicateSerialsInFile.includes(sn);
                    return (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span>{sn || '-'}</span>
                            {isDup && (
                                <span style={{
                                    fontSize: 10,
                                    padding: '1px 5px',
                                    background: '#fef3c7',
                                    color: '#b45309',
                                    border: '1px solid #fde68a',
                                    borderRadius: 4,
                                    fontWeight: 600,
                                    whiteSpace: 'nowrap'
                                }}>
                                    Trùng S/N
                                </span>
                            )}
                        </div>
                    );
                }
            };
        }
        const endDateIdx = cols.findIndex(c => c.key === 'end_date');
        const milestoneCol = {
            title: 'Milestone',
            key: 'milestone',
            width: 120,
            render: (_: unknown, record: Record<string, unknown>) => {
                const days = getDaysRemaining(record.end_date as string);
                if (days === null) return <span className="milestone-badge milestone-na">N/A</span>;
                if (days < 0) return <span className="milestone-badge milestone-expired">{t('cmp.smart_import.milestone_expired')}</span>;
                if (days <= 30) return <span className="milestone-badge milestone-30">{t('cmp.smart_import.milestone_30', { days })}</span>;
                if (days <= 90) return <span className="milestone-badge milestone-90">{t('cmp.smart_import.milestone_90', { days })}</span>;
                if (days <= 180) return <span className="milestone-badge milestone-180">{t('cmp.smart_import.milestone_180', { days })}</span>;
                return <span className="milestone-badge milestone-active">{t('cmp.smart_import.milestone_active', { days })}</span>;
            }
        };
        if (endDateIdx !== -1) {
            cols.splice(endDateIdx + 1, 0, milestoneCol);
        } else {
            cols.push(milestoneCol);
        }
        return cols;
    }, [duplicateSerialsInFile]);

    return (
        <>
            {trigger ? (
                <span onClick={() => setIsModalOpen(true)}>{trigger}</span>
            ) : (
                <Button icon={<Upload size={16} />} onClick={() => setIsModalOpen(true)} title={t('cmp.smart_import.title')} />
            )}

            <Modal
                title={t('cmp.smart_import.modal_title')}
                open={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                footer={
                    currentStep === 0 ? (
                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                            <Button onClick={handlePreview} loading={loading}>
                                {t('cmp.smart_import.next_preview')}
                            </Button>
                        </div>
                    ) : (
                        <div className="smart-import-footer-actions">
                            <Button variant="outline" onClick={() => setCurrentStep(0)}>
                                {t('common.cancel')}
                            </Button>
                            <Button
                                icon={<Save size={16} />}
                                onClick={handleSave}
                                loading={loading}
                                className="btn-gradient-primary"
                            >
                                {t('cmp.smart_import.save_import')}
                            </Button>
                        </div>
                    )
                }
                width={800}
            >

                <div className="smart-import-modal">
                    {/* Steps Header */}
                    <div className="smart-import-steps">
                        {[
                            { key: 0, label: t('cmp.smart_import.step_input'), icon: <Upload size={16} /> },
                            { key: 1, label: t('cmp.smart_import.step_preview'), icon: <FileText size={16} /> },
                            { key: 2, label: t('cmp.smart_import.step_done'), icon: <CheckCircle2 size={16} /> },
                        ].map((s, idx, arr) => {
                            const isActive = currentStep >= s.key;
                            const isCurrent = currentStep === s.key;
                            return (
                                <React.Fragment key={s.key}>
                                    <div className="smart-import-step-item">
                                        <div className={`smart-import-step-icon ${isActive ? 'active' : 'inactive'}`}>
                                            {s.icon}
                                        </div>
                                        <span className={`smart-import-step-label ${isCurrent ? 'active' : 'inactive'}`}>
                                            {s.label}
                                        </span>
                                    </div>
                                    {idx < arr.length - 1 && (
                                        <div className={`smart-import-step-line ${isActive ? 'completed' : ''}`} />
                                    )}
                                </React.Fragment>
                            );
                        })}
                    </div>

                    {/* Common Fields */}
                    <div className="smart-import-form-row">
                        <div className="smart-import-field">
                            <label className="smart-import-label">
                                {t('cmp.smart_import.brand')}
                            </label>
                            <div className="smart-import-input-wrapper">
                                <Select
                                    placeholder={t('cmp.smart_import.select_brand')}
                                    value={brandId}
                                    allowClear
                                    showSearch
                                    onChange={(val) => setBrandId(val)}
                                    options={brands.map(b => ({ label: b.name, value: b._id }))}
                                    size="medium" // Changed from small for better touch target
                                    bordered
                                />
                            </div>
                        </div>
                        <div className="smart-import-field">
                            <label className="smart-import-label">
                                {t('cmp.smart_import.category')}
                            </label>
                            <div className="smart-import-input-wrapper">
                                <CategorySelect
                                    placeholder={t('cmp.smart_import.select_category')}
                                    value={categoryValue}
                                    onChange={setCategoryValue}
                                    size="medium"
                                    bordered
                                />
                            </div>
                        </div>
                    </div>

                    {/* Step 0: Input */}
                    {currentStep === 0 && (
                        <div>
                            <Alert
                                message={t('cmp.smart_import.guide_title')}
                                description={t('cmp.smart_import.guide_description')}
                                tone="info"
                                showIcon
                                style={{ marginBottom: 16 }}
                            />

                            <Tabs
                                activeKey={importMode}
                                onChange={(key) => setImportMode(key as 'json' | 'excel')}
                                items={[
                                    {
                                        key: 'json',
                                        label: (
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                                <FileText size={14} /> JSON
                                            </span>
                                        ),
                                        children: (
                                            <div>
                                                <div style={{ marginBottom: 16 }}>
                                                    <h4>{t('cmp.smart_import.json_format_title')}</h4>
                                                    <ul style={{ paddingLeft: 20, marginBottom: 16 }}>
                                                        <li>{t('cmp.smart_import.json_format_1')}</li>
                                                        <li>{t('cmp.smart_import.json_format_2')}</li>
                                                        <li>{t('cmp.smart_import.json_format_3')}</li>
                                                    </ul>
                                                </div>

                                                <div style={{ marginBottom: 16 }}>
                                                    <h4>{t('cmp.smart_import.example_title')}</h4>
                                                    <pre style={{
                                                        background: '#f5f5f5',
                                                        padding: 12,
                                                        borderRadius: 6,
                                                        fontSize: '12px',
                                                        overflow: 'auto'
                                                    }}>
                                                        {getMinimalJSONString()}
                                                    </pre>
                                                </div>

                                                <div style={{ marginBottom: 8, textAlign: 'right' }}>
                                                    <Button icon={<Bot size={14} />} size="small" onClick={fetchAiPrompt} style={{ marginRight: 8 }}>
                                                        {t('cmp.smart_import.get_ai_instructions')}
                                                    </Button>
                                                    <Button icon={<Copy size={14} />} size="small" onClick={handleCopySample}>
                                                        {t('cmp.smart_import.copy_sample_json')}
                                                    </Button>
                                                </div>

                                                <Input
                                                    multiline
                                                    rows={10}
                                                    value={textData}
                                                    onChange={(e) => setTextData((e.target as HTMLTextAreaElement).value)}
                                                    placeholder={t('cmp.smart_import.paste_placeholder')}
                                                    className="font-mono"
                                                />
                                            </div>
                                        )
                                    },
                                    {
                                        key: 'excel',
                                        label: (
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                                <FileSpreadsheet size={14} /> Excel
                                            </span>
                                        ),
                                        children: (
                                            <div>
                                                <Alert
                                                    message={t('cmp.smart_import.excel_guide_title')}
                                                    description={
                                                        <div>
                                                            <p><strong>{t('cmp.smart_import.excel_sheet_customer')}:</strong> {t('cmp.smart_import.excel_sheet_customer_desc')}</p>
                                                            <p><strong>{t('cmp.smart_import.excel_sheet_devices')}:</strong> {t('cmp.smart_import.excel_sheet_devices_desc')}</p>
                                                            <p><strong>{t('cmp.smart_import.excel_rules')}:</strong> {t('cmp.smart_import.excel_rules_desc')}</p>
                                                        </div>
                                                    }
                                                    tone="info"
                                                    showIcon
                                                    style={{ marginBottom: 16 }}
                                                />

                                                <div style={{ marginBottom: 16, textAlign: 'right' }}>
                                                    <Button
                                                        icon={<Download size={14} />}
                                                        onClick={handleDownloadSampleExcel}
                                                        variant="outline"
                                                        style={{ marginBottom: 8 }}
                                                    >
                                                        {t('cmp.smart_import.download_sample_excel')}
                                                    </Button>
                                                </div>

                                                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                                    <label className="ui-button ui-button-outline" style={{ cursor: 'pointer' }}>
                                                        <input
                                                            type="file"
                                                            accept=".xlsx,.xls"
                                                            style={{ display: 'none' }}
                                                            onChange={(e) => {
                                                                const file = e.target.files?.[0] || null;
                                                                if (!file) return;
                                                                const isExcel = file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                                                                    || file.type === 'application/vnd.ms-excel'
                                                                    || file.name.endsWith('.xlsx')
                                                                    || file.name.endsWith('.xls');
                                                                if (!isExcel) {
                                                                    notify('error', t('common.error'), t('cmp.smart_import.excel_format_error'));
                                                                    return;
                                                                }
                                                                setExcelFile(file);
                                                                setExcelFileName(file.name);
                                                            }}
                                                        />
                                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                                            <Upload size={14} /> {t('cmp.smart_import.choose_excel_file')}
                                                        </span>
                                                    </label>
                                                    {excelFileName && (
                                                        <span style={{ fontSize: 13, color: '#374151' }}>{excelFileName}</span>
                                                    )}
                                                    {excelFile && (
                                                        <Button variant="text" onClick={() => { setExcelFile(null); setExcelFileName(''); }}>{t('common.delete')}</Button>
                                                    )}
                                                </div>
                                            </div>
                                        )
                                    }
                                ]}
                            />
                        </div>
                    )}

                    {/* Step 1: Preview */}
                    {currentStep === 1 && (
                        <div>
                            <Alert
                                message={t('cmp.smart_import.preview_title')}
                                description={t('cmp.smart_import.preview_description')}
                                tone="info"
                                showIcon
                                style={{ marginBottom: 16 }}
                            />
                            {duplicateSerialsInFile.length > 0 && (
                                <Alert
                                    message={`Phát hiện ${duplicateSerialsInFile.length} Serial Number bị trùng trong file`}
                                    description={`Các Serial Number sau xuất hiện nhiều hơn 1 lần: ${duplicateSerialsInFile.slice(0, 5).join(', ')}${duplicateSerialsInFile.length > 5 ? '...' : ''}. Khi lưu, hệ thống sẽ tự động cập nhật bản ghi mới nhất chứ không bỏ qua.`}
                                    tone="warning"
                                    showIcon
                                    style={{ marginBottom: 12 }}
                                />
                            )}
                            {previewParseError && (
                                <Alert
                                    message={t('cmp.smart_import.invalid_json')}
                                    description={previewParseError}
                                    tone="error"
                                    showIcon
                                    style={{ marginBottom: 12 }}
                                />
                            )}

                            <div className="smart-import-stats-bar">
                                <span className="smart-import-stat-item">
                                    <CheckCircle2 size={16} className="smart-import-stat-icon" />
                                    {t('cmp.smart_import.preview_total', { count: summaryInfo.total }) || `Tổng số: ${summaryInfo.total}`}
                                </span>
                                <span className="smart-import-stat-item">
                                    <FileSpreadsheet size={16} className="smart-import-stat-icon" />
                                    {t('cmp.smart_import.preview_contracts', { count: summaryInfo.contracts }) || `Số hợp đồng: ${summaryInfo.contracts}`}
                                </span>
                                <span className="smart-import-stat-item">
                                    <FileText size={16} className="smart-import-stat-icon" />
                                    {t('cmp.smart_import.preview_brands', { count: summaryInfo.brands }) || `Số thương hiệu: ${summaryInfo.brands}`}
                                </span>
                                <span className="smart-import-stat-item">
                                    <Copy size={16} className="smart-import-stat-icon" />
                                    {t('cmp.smart_import.preview_categories', { count: summaryInfo.categories }) || `Số danh mục: ${summaryInfo.categories}`}
                                </span>
                                {summaryInfo.milestones && (summaryInfo.milestones.m30 > 0 || summaryInfo.milestones.m90 > 0 || summaryInfo.milestones.m180 > 0) && (
                                    <>
                                        <div style={{ width: 1, height: 20, background: '#e2e8f0', margin: '0 4px' }} />
                                        {summaryInfo.milestones.m30 > 0 && (
                                            <span className="smart-import-milestone-indicator m30">
                                                30d: {summaryInfo.milestones.m30}
                                            </span>
                                        )}
                                        {summaryInfo.milestones.m90 > 0 && (
                                            <span className="smart-import-milestone-indicator m90">
                                                90d: {summaryInfo.milestones.m90}
                                            </span>
                                        )}
                                        {summaryInfo.milestones.m180 > 0 && (
                                            <span className="smart-import-milestone-indicator m180">
                                                180d: {summaryInfo.milestones.m180}
                                            </span>
                                        )}
                                    </>
                                )}
                            </div>

                            <Tabs
                                activeKey={previewTab}
                                onChange={(key) => setPreviewTab(key as 'json' | 'table')}
                                items={[
                                    {
                                        key: 'table',
                                        label: t('cmp.smart_import.table_preview') || 'Table',
                                        children: (
                                            <div style={{ maxHeight: 380 }}>
                                                <SimpleTable
                                                    columns={srlPreviewColumns}
                                                    dataSource={tableData}
                                                    pagination={false}
                                                    emptyText={t('cmp.smart_import.no_preview_data') || 'No data'}
                                                />
                                            </div>
                                        ),
                                    },
                                    {
                                        key: 'json',
                                        label: 'JSON',
                                        children: (
                                            <Input
                                                multiline
                                                rows={15}
                                                value={jsonContent}
                                                onChange={(e) => setJsonContent((e.target as HTMLTextAreaElement).value)}
                                                className="font-mono"
                                            />
                                        ),
                                    },
                                ]}
                            />
                        </div>
                    )}
                </div>
            </Modal>

            {/* AI Instructions Modal */}
            <Modal
                title={t('cmp.smart_import.ai_modal_title')}
                open={promptModalOpen}
                onClose={() => setPromptModalOpen(false)}
                width={800}
                footer={(
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                        <Button icon={<Copy size={14} />} onClick={() => {
                            navigator.clipboard.writeText(aiPrompt);
                            notify('success', t('common.success'), t('cmp.smart_import.instructions_copied'));
                        }}>
                            {t('cmp.smart_import.copy_instructions')}
                        </Button>
                        <Button variant="outline" onClick={() => setPromptModalOpen(false)}>
                            {t('common.cancel')}
                        </Button>
                    </div>
                )}
            >
                <Alert
                    message={t('cmp.smart_import.source_trust_title')}
                    description={t('cmp.smart_import.source_trust_description')}
                    tone="info"
                    showIcon
                    style={{ marginBottom: 16 }}
                />
                <Input multiline rows={20} value={aiPrompt} readOnly className="font-mono" />
            </Modal>
        </>
    );
};

export default SmartImport;
