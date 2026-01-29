import React, { useState, useEffect, useMemo } from 'react';
import { Upload, FileText, Save, CheckCircle2, Copy, Bot, FileSpreadsheet, Download } from 'lucide-react';
import { saveAs } from 'file-saver';
import axiosClient from '../../api/axiosClient';
import CategorySelect from '../cmp/components/CategorySelect';
import { useTranslation } from 'react-i18next';
import { parseContractTrackingExcel } from '../../utils/excelParser';
import { getJSONSampleString, getMinimalJSONString } from '../../utils/jsonSampleData';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Select from '../../components/ui/Select';
import Input from '../../components/ui/Input';
import Tabs from '../../components/ui/Tabs';
import Alert from '../../components/ui/Alert';
import { SimpleTable, type ColumnType } from '../../components/common/SimpleTable';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { useNotify } from '../../hooks/useNotify';
import '../../styles/smart-import.css';



interface Brand {
    _id: string;
    name: string;
    is_active?: boolean;
}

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

    // Metadata
    const [brands, setBrands] = useState<Brand[]>([]);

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
            fetchMetadata();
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

    const fetchMetadata = async () => {
        try {
            const [brandRes] = await Promise.all([
                axiosClient.get('/brands', { params: { is_active: true } })
            ]);
            // Handle different response structures
            const brandData = brandRes.data?.data || brandRes.data || [];
            setBrands(brandData.filter((b: Brand) => b.is_active !== false));
        } catch {
            console.error("Failed to fetch metadata");
        }
    };

    const fetchAiPrompt = async () => {
        try {
            setLoading(true);
            const response = await axiosClient.get('/srl/import/standard-prompt');
            // Handle different response structures
            const promptData = response.data?.data || response.data || 'No instructions found.';
            setAiPrompt(promptData);
            setPromptModalOpen(true);
        } catch {
            notify('error', t('common.error'), t('cmp.smart_import.fetch_ai_failed'));
        } finally {
            setLoading(false);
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

            // Sheet 1: Customer_Requests
            const customerSheet = workbook.addWorksheet('Customer_Requests');
            customerSheet.addRow(['Contract_ID', 'Deal_Name', 'ENDUSER', 'NAME PIC', 'Email', 'Phone', 'SI', 'NAME PIC (SI)', 'Email (SI)', 'Phone (SI)', 'DISTRIBUTOR', 'Email (Distributor)']);
            customerSheet.addRow(['CT-0001', 'Sample Deal', 'Sample End User', 'Nguyen Van A', 'a@example.com', '0909123456', 'Sample SI', 'Tran Thi B', 'b@si.com', '0912345678', 'Distributor X', 'distributor@example.com']);

            customerSheet.getRow(1).font = { bold: true };

            // Sheet 2: Devices
            const deviceSheet = workbook.addWorksheet('Devices');
            deviceSheet.addRow(['Contract_ID', 'Deal_Name', 'SI', 'PRODUCT/MODEL', 'SERIAL NUMBER', 'QUANTITY', 'Service Level Agreement (SLA)', 'Year', 'SLA', 'START DATE (DD/MM/YYYY)', 'END DATE (DD/MM/YYYY)', 'Note']);
            deviceSheet.addRow(['CT-0001', 'Sample Deal', 'Sample SI', 'Aruba 7220 (RW) Controller', 'SN123456', '1', 'HPE 1Y PBS NBD Support', '1Y', 'Next Businessday', '01/01/2025', '01/01/2026', 'Demo note']);
            deviceSheet.addRow(['', '', '', 'ArubaUXI-Series.11ax_EthernetSensor', 'SN654321', '2', 'HPE 1Y PBS NBD Support', '1Y', 'Next Businessday', '01/01/2025', '01/01/2026', '']);

            deviceSheet.getRow(1).font = { bold: true };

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
                notify('warning', t('common.warning'), 'Không tìm thấy dữ liệu thiết bị trong file Excel');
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
                    notify('error', t('common.error'), 'Vui lòng chọn file Excel');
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

            const formData = new FormData();
            formData.append('content', textData);

            const response = await axiosClient.post('/srl/import/preview', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            const data = response.data;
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
                const specs = (item.specs || {}) as Record<string, unknown>;
                const detectedBrand = (specs['brand'] as string) || (specs['Brand'] as string);
                const detectedCategory = (specs['category'] as string) || (specs['Category'] as string);

                const merged: Record<string, unknown> = {
                    ...item,
                };
                if (brandId) {
                    (merged as Record<string, unknown>)['brand_id'] = brandId;
                    delete (merged as Record<string, unknown>)['brand'];
                } else {
                    (merged as Record<string, unknown>)['brand'] = (item as Record<string, unknown>)['brand'] || detectedBrand;
                }

                if (categoryValue) {
                    (merged as Record<string, unknown>)['category'] = categoryValue;
                    delete (merged as Record<string, unknown>)['category_id'];
                } else {
                    (merged as Record<string, unknown>)['category'] = (item as Record<string, unknown>)['category'] || detectedCategory;
                }
                return merged;
            };

            // Build payload
            const payload = Array.isArray(parsedJson)
                ? parsedJson.map(item => applyBrandCategory(item as Record<string, unknown>))
                : applyBrandCategory(parsedJson as Record<string, unknown>);

            // Confirm before saving
            confirm({
                title: t('cmp.smart_import.confirm_save_title') || 'Xác nhận lưu dữ liệu',
                content: t('cmp.smart_import.confirm_save_desc', { count: parsedPreview.length }) || `Sẽ lưu ${parsedPreview.length} thiết bị. Tiếp tục?`,
                okText: t('common.confirm') || 'Confirm',
                cancelText: t('common.cancel') || 'Cancel',
                onConfirm: async () => {
                    setLoading(true);
                    try {
                        await axiosClient.post('/srl/import/save', payload);
                        notify('success', t('common.success'), t('cmp.smart_import.import_success'));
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

    const getValue = (item: Record<string, unknown>, keys: string[]) => {
        for (const k of keys) {
            const direct = item[k];
            if (direct !== undefined) return direct as string;
            const specs = item['specs'] as Record<string, unknown> | undefined;
            if (specs && specs[k] !== undefined) return specs[k] as string;
        }
        return '';
    };

    const tableData = useMemo(() => {
        return parsedPreview.map((item, idx) => {
            const record = item as Record<string, unknown>;
            return {
                key: idx.toString(),
                index: idx + 1,
                contract_id: getValue(record, ['contract_id', 'Contract_ID', 'contract', 'Contract ID']),
                deal_name: getValue(record, ['deal_name', 'Deal_Name', 'Deal Name']),
                end_user: getValue(record, ['end_user', 'ENDUSER', 'End User']),
                si: getValue(record, ['si', 'SI']),
                si_pic: getValue(record, ['si_pic', 'SI PIC', 'NAME PIC (SI)', 'NAME PIC']),
                si_email: getValue(record, ['si_email', 'SI Email', 'Email (SI)']),
                si_phone: getValue(record, ['si_phone', 'SI Phone', 'Phone (SI)']),
                distributor: getValue(record, ['distributor', 'Distributor']),
                name: getValue(record, ['name', 'device_name', 'product_model', 'PRODUCT/MODEL', 'Product Model']),
                product_model: getValue(record, ['product_model', 'PRODUCT/MODEL', 'Product Model']),
                brand: getValue(record, ['brand', 'Brand']),
                category: getValue(record, ['category', 'Category']),
                serial_number: getValue(record, ['serial_number', 'Serial Number', 'SERIAL NUMBER', 'serial', 'Serial']),
                sla_detail: getValue(record, ['service_level_agreement', 'Service Level Agreement']),
                maintenance_year: getValue(record, ['maintenance_year', 'Maintenance Year', 'Year']),
                start_date: getValue(record, ['start_date', 'START DATE (DD/MM/YYYY)', 'Start Date']),
                end_date: getValue(record, ['end_date', 'END DATE (DD/MM/YYYY)', 'End Date']),
                sla: getValue(record, ['SLA']),
                note: getValue(record, ['note', 'Note']),
                raw: record,
            };
        });
    }, [parsedPreview]);

    const summaryInfo = useMemo(() => {
        const contracts = new Set<string>();
        const brands = new Set<string>();
        const categories = new Set<string>();
        tableData.forEach((row) => {
            if (row.contract_id) contracts.add(String(row.contract_id));
            if (row.brand) brands.add(String(row.brand));
            if (row.category) categories.add(String(row.category));
        });
        return {
            total: tableData.length,
            contracts: contracts.size,
            brands: brands.size,
            categories: categories.size,
        };
    }, [tableData]);

    const tableColumns: ColumnType<Record<string, unknown>>[] = [
        { title: '#', key: 'index', dataIndex: 'index', width: 60 },
        { title: 'Contract ID', key: 'contract_id', dataIndex: 'contract_id', width: 140 },
        { title: 'Deal Name', key: 'deal_name', dataIndex: 'deal_name', width: 180 },
        { title: 'End User', key: 'end_user', dataIndex: 'end_user', width: 160 },
        { title: 'SI', key: 'si', dataIndex: 'si', width: 140 },
        { title: 'SI PIC', key: 'si_pic', dataIndex: 'si_pic', width: 180 },
        { title: 'SI Email', key: 'si_email', dataIndex: 'si_email', width: 200 },
        { title: 'SI Phone', key: 'si_phone', dataIndex: 'si_phone', width: 140 },
        { title: 'Distributor', key: 'distributor', dataIndex: 'distributor', width: 200 },
        { title: 'Product Model', key: 'product_model', dataIndex: 'product_model', width: 200 },
        { title: 'Brand', key: 'brand', dataIndex: 'brand', width: 140 },
        { title: 'Category', key: 'category', dataIndex: 'category', width: 160 },
        { title: 'Serial', key: 'serial_number', dataIndex: 'serial_number', width: 140 },
        { title: 'Service Level Agreement', key: 'sla_detail', dataIndex: 'sla_detail', width: 260 },
        { title: 'Maintenance Year', key: 'maintenance_year', dataIndex: 'maintenance_year', width: 140 },
        { title: 'SLA', key: 'sla', dataIndex: 'sla', width: 140 },
        { title: 'Start Date', key: 'start_date', dataIndex: 'start_date', width: 140 },
        { title: 'End Date', key: 'end_date', dataIndex: 'end_date', width: 140 },
        { title: 'Note', key: 'note', dataIndex: 'note', width: 220 },
    ];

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
                                                    message="Mẫu Excel AITC - Tracking Contract"
                                                    description={
                                                        <div>
                                                            <p><strong>Sheet Customer_Requests:</strong> Contract_ID, Deal_Name, ENDUSER, thông tin liên hệ Distributor/SI.</p>
                                                            <p><strong>Sheet Devices:</strong> Contract_ID, Deal_Name, SI, Product/Model, Serial Number, Quantity, Service Level Agreement, Year, Start/End Date, Note.</p>
                                                            <p><strong>Quy tắc:</strong> Dòng thiết bị không có Contract_ID sẽ kế thừa giá trị dòng trước, dữ liệu Customer_Requests sẽ tự động ghép theo Contract_ID.</p>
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
                                                        Tải xuống file Excel mẫu (.xlsx)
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
                                                                    notify('error', t('common.error'), 'Chỉ chấp nhận file Excel (.xlsx, .xls)');
                                                                    return;
                                                                }
                                                                setExcelFile(file);
                                                                setExcelFileName(file.name);
                                                            }}
                                                        />
                                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                                            <Upload size={14} /> Chọn file Excel
                                                        </span>
                                                    </label>
                                                    {excelFileName && (
                                                        <span style={{ fontSize: 13, color: '#374151' }}>{excelFileName}</span>
                                                    )}
                                                    {excelFile && (
                                                        <Button variant="text" onClick={() => { setExcelFile(null); setExcelFileName(''); }}>Xóa</Button>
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
                                                <SimpleTable columns={tableColumns} dataSource={tableData} pagination={false} emptyText={t('cmp.smart_import.no_preview_data') || 'No data'} />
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
