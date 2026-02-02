// src/modules/cmp/cmp_SmartImport.tsx
// Version: 3.6 - Refactored to remove Antd dependencies
import React, { useState, useEffect, useMemo } from 'react';
import { Upload, FileText, Save, CheckCircle, CheckCircle2, Copy, FileSpreadsheet, Download, Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import axiosClient from '../../api/axiosClient';
import { parseExcelToDevicesV2 } from '../../utils/excelParser';
import { downloadExcelSample } from '../../utils/excelSampleGenerator';
import { getJSONSampleString, getMinimalJSONString } from '../../utils/jsonSampleDataCMP';
import { detectBrandFromModel, detectCategoryFromModel } from '../../utils/analyticsConstants';
import { useNotify } from '../../hooks/useNotify';
import type { Brand, SmartImportProps, AxiosError } from '../../types/cmp';

import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Alert from '../../components/ui/Alert';
import Tabs from '../../components/ui/Tabs';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import CategorySelect from './components/CategorySelect';
import { SimpleTable } from '../../components/common/SimpleTable';
import { TABLE_COLUMNS, mapTableData, generateFilter } from '../../utils/smartImportConfig';
import '../../styles/smart-import.css';
import '../../styles/cmp-smart-import.css';

const CmpSmartImport: React.FC<SmartImportProps> = ({ onSuccess }) => {
    const { t } = useTranslation();
    const { notify } = useNotify();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [currentStep, setCurrentStep] = useState(0);
    const [loading, setLoading] = useState(false);

    // Metadata
    const [brands, setBrands] = useState<Brand[]>([]);

    // Form Data State
    const [brandId, setBrandId] = useState<string>('');
    const [categoryValue, setCategoryValue] = useState<string>('');

    // Content Data
    const [textData, setTextData] = useState('');
    const [jsonContent, setJsonContent] = useState('');
    const [importMode, setImportMode] = useState<'json' | 'excel'>('json');
    const [excelFile, setExcelFile] = useState<File | null>(null);
    const [previewTab, setPreviewTab] = useState<'json' | 'table'>('table');

    // AI Prompt
    const [promptModalOpen, setPromptModalOpen] = useState(false);
    const [aiPrompt, setAiPrompt] = useState('');

    const deviceCount = useMemo(() => {
        try {
            if (!jsonContent) return 0;
            const parsed = JSON.parse(jsonContent);
            return Array.isArray(parsed) ? parsed.length : (parsed ? 1 : 0);
        } catch {
            return 0;
        }
    }, [jsonContent]);

    useEffect(() => {
        if (isModalOpen) {
            fetchMetadata();
            resetForm();
        }
    }, [isModalOpen]);

    const resetForm = () => {
        setCurrentStep(0);
        setJsonContent('');
        setBrandId('');
        setCategoryValue('');
        setTextData('');
        setImportMode('json');
        setExcelFile(null);
    };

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
            const response = await axiosClient.get('/cmp/import/standard-prompt');
            const promptData = response.data?.data || response.data || 'No instructions found.';
            setAiPrompt(promptData);
            setPromptModalOpen(true);
        } catch {
            notify('error', t('cmp.smart_import.fetch_ai_failed'));
        } finally {
            setLoading(false);
        }
    };

    const handleCopySample = () => {
        try {
            const jsonStr = getJSONSampleString();
            navigator.clipboard.writeText(jsonStr);
            notify('success', t('cmp.smart_import.sample_copied'));
            setTextData(jsonStr);
        } catch (error) {
            console.error('Error copying sample JSON:', error);
            notify('error', t('cmp.smart_import.fetch_sample_failed'));
        }
    };

    const handleDownloadSampleExcel = () => {
        downloadExcelSample();
    };

    const autoDetectMetadata = (productName: string, explicitBrand?: string): { brandId: string | null, categoryId: string | null } => {
        if (!productName && !explicitBrand) return { brandId: brandId || null, categoryId: categoryValue || null };

        let resultBrandId = brandId || null;
        let resultCategoryId = categoryValue || null;

        // Detect Brand
        if (!resultBrandId) {
            // Priority 1: Check explicit brand from Excel/JSON
            let targetBrandName = explicitBrand;

            // Priority 2: Detect from model name
            if (!targetBrandName && productName) {
                targetBrandName = detectBrandFromModel(productName);
            }

            if (targetBrandName) {
                // Try exact match first
                let match = brands.find(b => b.name.toLowerCase() === targetBrandName!.toLowerCase());

                // If not found, try partial match or normalized match
                if (!match) {
                    // Example: "Aruba Networks" -> match "Aruba"
                    match = brands.find(b => targetBrandName!.toLowerCase().includes(b.name.toLowerCase()) || b.name.toLowerCase().includes(targetBrandName!.toLowerCase()));
                }

                if (match) {
                    setBrandId(match._id);
                    resultBrandId = match._id;
                }
            }
        }

        // Detect Category
        if (!resultCategoryId && productName) {
            const detectedCategory = detectCategoryFromModel(productName);
            if (detectedCategory) {
                setCategoryValue(detectedCategory);
                resultCategoryId = detectedCategory;
            }
        }

        return { brandId: resultBrandId, categoryId: resultCategoryId };
    };

    const handleExcelUpload = async (file: File) => {
        try {
            setLoading(true);
            console.log('Parsing Excel file:', file.name);
            const devices = await parseExcelToDevicesV2(file);
            console.log('Parsed devices:', devices);

            if (devices.length === 0) {
                notify('error', 'Không tìm thấy dữ liệu thiết bị trong file Excel');
                setLoading(false);
                return;
            }

            // Auto-detect metadata from first device
            let currentBrandId = brandId;
            let currentCategoryId = categoryValue;

            const firstDevice = devices.find(d => d.general_info?.Product);
            if (firstDevice?.general_info?.Product) {
                const explicitBrand = firstDevice.general_info.Brand || firstDevice.general_info.brand;
                const detected = autoDetectMetadata(firstDevice.general_info.Product, explicitBrand);
                currentBrandId = detected.brandId || '';
                currentCategoryId = detected.categoryId || '';
            }

            // Validate after detection
            if (!currentBrandId) {
                notify('error', 'Vui lòng chọn Brand (hoặc nhập tên thiết bị rõ ràng để tự động nhận diện)');
                setLoading(false);
                return;
            }
            if (!currentCategoryId) {
                notify('error', 'Vui lòng chọn Category');
                setLoading(false);
                return;
            }

            const convertedDevices = devices.map(device => {
                const productName = device.general_info?.Product || 'Unknown Device';
                const name = productName.split('\n')[0].trim();
                const specs: Record<string, unknown> = {};

                if (device.general_info) {
                    Object.entries(device.general_info).forEach(([key, value]) => {
                        if (key !== 'Product') {
                            specs[key] = value;
                        }
                    });
                }

                if (device.specifications) {
                    device.specifications.forEach(spec => {
                        spec.attributes.forEach(attr => {
                            specs[attr.key] = attr.value;
                        });
                    });
                }

                return {
                    name,
                    specs,
                    raw_data: device
                };
            });

            const jsonString = convertedDevices.length === 1
                ? JSON.stringify(convertedDevices[0], null, 2)
                : JSON.stringify(convertedDevices, null, 2);

            setJsonContent(jsonString);
            setCurrentStep(1);
            notify('success', `Đã import ${devices.length} thiết bị từ file Excel`);
        } catch (error) {
            console.error('Error parsing Excel:', error);
            const errorMessage = error instanceof Error ? error.message : 'Lỗi khi đọc file Excel';
            notify('error', `Lỗi: ${errorMessage}`);
            throw error;
        } finally {
            setLoading(false);
        }
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');
            if (!isExcel) {
                notify('error', 'Chỉ chấp nhận file Excel (.xlsx, .xls)');
                return;
            }
            setExcelFile(file);
        }
    };

    const handlePreview = async () => {
        try {
            setLoading(true);

            if (importMode === 'excel') {
                if (!excelFile) {
                    notify('error', 'Vui lòng chọn file Excel');
                    setLoading(false);
                    return;
                }
                try {
                    await handleExcelUpload(excelFile);
                } catch (error) {
                    console.error('Failed to process Excel file:', error);
                }
                return;
            }

            // JSON mode
            if (!textData.trim()) {
                notify('error', t('cmp.smart_import.enter_content'));
                setLoading(false);
                return;
            }

            try {
                const parsed = JSON.parse(textData);

                // Auto-detect metadata for JSON
                const firstItem = Array.isArray(parsed) ? parsed[0] : parsed;
                const productName =
                    firstItem?.general_info?.Product ||
                    firstItem?.Product ||
                    firstItem?.name ||
                    firstItem?.['Product Model'];

                let currentBrandId = brandId;
                let currentCategoryId = categoryValue;

                if (productName && typeof productName === 'string') {
                    const explicitBrand =
                        firstItem?.general_info?.Brand ||
                        firstItem?.general_info?.brand ||
                        firstItem?.Brand ||
                        firstItem?.brand;

                    const detected = autoDetectMetadata(productName, explicitBrand);
                    if (detected.brandId) currentBrandId = detected.brandId;
                    if (detected.categoryId) currentCategoryId = detected.categoryId;
                }

                // Validate
                if (!currentBrandId) {
                    notify('error', 'Vui lòng chọn Brand (hoặc nhập tên thiết bị rõ ràng để tự động nhận diện)');
                    setLoading(false);
                    return;
                }
                if (!currentCategoryId) {
                    notify('error', 'Vui lòng chọn Category');
                    setLoading(false);
                    return;
                }

            } catch {
                notify('error', t('cmp.smart_import.invalid_json'));
                setLoading(false);
                return;
            }

            const formData = new FormData();
            formData.append('content', textData);

            const response = await axiosClient.post('/cmp/import/preview', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            const data = response.data;
            setJsonContent(JSON.stringify(data, null, 2));
            setCurrentStep(1);
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as AxiosError).response?.data?.detail || t('cmp.smart_import.preview_failed')
                : t('cmp.smart_import.preview_failed');
            notify('error', errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        try {
            let parsedJson: unknown;
            try {
                parsedJson = JSON.parse(jsonContent);
                if (!Array.isArray(parsedJson)) {
                    parsedJson = [parsedJson];
                }
            } catch {
                notify('error', t('cmp.smart_import.invalid_json'));
                return;
            }

            setLoading(true);

            // Process items to ensure new structure (display, filter, spec_order) exists
            const payload = (parsedJson as any[]).map((item) => {
                const record = item as Record<string, any>;

                // 1. Construct Display (Flat specs) if missing
                let display = record.display || {};
                if (Object.keys(display).length === 0) {
                    // Fallback: Merge general_info and specs for legacy/excel data
                    const raw = record.raw_data || {};
                    const general = raw.general_info || {};
                    const specs = record.specs || {};

                    // Exclude raw objects if any, keep simple values
                    display = { ...general, ...specs };

                    // Remove 'Product' from display if it's the name, to act like 'specs'
                    // But for display, keeping it is fine as per user preference
                }

                // 2. Generate Filter if missing
                let filter = record.filter || record.Filter;
                if (!filter || Object.keys(filter).length === 0) {
                    // Import generateFilter dynamically or ensure it is imported
                    filter = generateFilter(display);
                }

                // 3. Spec Order
                let spec_order = record.spec_order;
                if (!spec_order || !Array.isArray(spec_order)) {
                    spec_order = Object.keys(display);
                }

                return {
                    ...record,
                    display,
                    spec_order,
                    filter,
                    brand_id: brandId,
                    category_id: categoryValue
                };
            });

            await axiosClient.post('/cmp/import/save', payload);

            notify('success', t('cmp.smart_import.import_success'));
            setIsModalOpen(false);
            if (onSuccess) onSuccess();
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as AxiosError).response?.data?.detail || t('cmp.smart_import.save_failed')
                : t('cmp.smart_import.save_failed');
            notify('error', errorMessage);
        } finally {
            setLoading(false);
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

    const tableData = useMemo(() => {
        return mapTableData(parsedPreview, brandId, categoryValue, brands);
    }, [parsedPreview, brandId, categoryValue, brands]);

    // Render Steps logic manually
    const renderSteps = () => (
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

    return (
        <>
            <Button icon={<Upload size={16} />} onClick={() => setIsModalOpen(true)}>
                {t('cmp.smart_import.title')}
            </Button>

            <Modal
                title={t('cmp.smart_import.modal_title')}
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                footer={null}
                width={800}
            >
                {renderSteps()}

                {/* Common Fields: Brand & Category Selection */}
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
                                size="medium"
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
                            tone="info"
                            message={t('cmp.smart_import.guide_title')}
                            description={t('cmp.smart_import.guide_description')}
                            className="smart-import-alert-box"
                        />

                        <Tabs
                            activeKey={importMode}
                            onChange={(key) => setImportMode(key as 'json' | 'excel')}
                            items={[
                                {
                                    key: 'json',
                                    label: <span className="smart-import-tab-label"><FileText size={14} /> JSON</span>,
                                    children: (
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
                                                <Button size="small" variant="outline" icon={<Info size={14} />} onClick={fetchAiPrompt}>
                                                    {t('cmp.smart_import.get_ai_instructions')}
                                                </Button>
                                                <Button size="small" variant="outline" icon={<Copy size={14} />} onClick={handleCopySample}>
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
                                    )
                                },
                                {
                                    key: 'excel',
                                    label: <span className="smart-import-tab-label"><FileSpreadsheet size={14} /> Excel</span>,
                                    children: (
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
                                                    onClick={handleDownloadSampleExcel}
                                                >
                                                    Tải file Excel mẫu (.xlsx)
                                                </Button>
                                            </div>

                                            <div className="smart-import-excel-upload-zone">
                                                <input
                                                    type="file"
                                                    accept=".xlsx,.xls"
                                                    onChange={handleFileSelect}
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
                                    )
                                }
                            ]}
                        />

                        <div className="smart-import-preview-actions">
                            <Button variant="primary" onClick={handlePreview} loading={loading}>
                                {t('cmp.smart_import.next_preview')}
                            </Button>
                        </div>
                    </div>
                )}

                {/* Step 1: Preview */}
                {currentStep === 1 && (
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
                            <Button variant="outline" onClick={() => setCurrentStep(0)}>
                                {t('common.cancel')}
                            </Button>
                            <Button variant="primary" icon={<Save size={16} />} onClick={handleSave} loading={loading}>
                                {t('cmp.smart_import.save_import')}
                            </Button>
                        </div>
                    </div>
                )}
            </Modal>

            {/* AI Instructions Modal */}
            <Modal
                title={t('cmp.smart_import.ai_modal_title')}
                isOpen={promptModalOpen}
                onClose={() => setPromptModalOpen(false)}
                width={800}
                footer={
                    <div className="smart-import-ai-modal-footer">
                        <Button variant="outline" icon={<Copy size={16} />} onClick={() => {
                            navigator.clipboard.writeText(aiPrompt);
                            notify('success', t('cmp.smart_import.instructions_copied'));
                        }}>
                            {t('cmp.smart_import.copy_instructions')}
                        </Button>
                        <Button variant="ghost" onClick={() => setPromptModalOpen(false)}>
                            {t('common.cancel')}
                        </Button>
                    </div>
                }
            >
                <Alert
                    tone="info"
                    message={t('cmp.smart_import.source_trust_title')}
                    description={t('cmp.smart_import.source_trust_description')}
                    className="mb-4"
                />
                <Input
                    multiline
                    rows={20}
                    value={aiPrompt}
                    readOnly
                    className="smart-import-code-input-readonly"
                />
            </Modal>
        </>
    );
};

export default CmpSmartImport;
