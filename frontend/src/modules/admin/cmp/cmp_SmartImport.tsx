import React, { useState, useEffect, useMemo } from 'react';
import { Upload, Copy } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { parseExcelToDevicesV2 } from '../../../utils/excelParser';
import { downloadExcelSample } from '../../../utils/excelSampleGenerator';
import { getJSONSampleString } from '../../../utils/jsonSampleDataCMP';
import { detectBrandFromModel, detectCategoryFromModel } from '../../../utils/analyticsConstants';
import { useNotify } from '../../../hooks/useNotify';
import type { Brand, SmartImportProps } from '../../../types/cmp';

import Button from '../../../components/ui/Button';
import Modal from '../../../components/ui/Modal';
import Alert from '../../../components/ui/Alert';
import Tabs from '../../../components/ui/Tabs';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import CategorySelect from './components/CategorySelect';
import { generateFilter, mapTableData } from '../../../utils/smartImportConfig';

import { useBrands } from '../../../hooks/useBrands';
import { useCmpImportStandardPrompt, useCmpImportPreview, useCmpImportSave } from '../../../hooks/useCmpImport';
import { SmartImportJsonInput, SmartImportExcelInput } from './components/SmartImportInputs';
import { SmartImportPreview } from './components/SmartImportPreview';
import { SmartImportStepsProgress } from './components/SmartImportStepsProgress';

import '../../../styles/admin/srl/smart-import.css';
import '../../../styles/admin/cmp/smart-import/cmp-smart-import.css';

const CmpSmartImport: React.FC<SmartImportProps & { trigger?: React.ReactNode }> = ({ onSuccess, trigger }) => {
    const { t } = useTranslation();
    const { notify } = useNotify();
    
    // Core Modals
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [promptModalOpen, setPromptModalOpen] = useState(false);
    
    // Step & State Management
    const [currentStep, setCurrentStep] = useState(0);
    const [loading, setLoading] = useState(false);
    
    // Form Inputs
    const [brandId, setBrandId] = useState<string>('');
    const [categoryValue, setCategoryValue] = useState<string>('');
    const [textData, setTextData] = useState('');
    const [jsonContent, setJsonContent] = useState('');
    const [importMode, setImportMode] = useState<'json' | 'excel'>('json');
    const [excelFile, setExcelFile] = useState<File | null>(null);
    const [previewTab, setPreviewTab] = useState<'json' | 'table'>('table');

    // Hooks
    const { data: allBrands = [] } = useBrands();
    const activeBrands = useMemo(() => allBrands.filter((b: Brand) => b.is_active !== false), [allBrands]);
    
    const { refetch: fetchStandardPrompt } = useCmpImportStandardPrompt(false);
    const { mutateAsync: previewMutation } = useCmpImportPreview();
    const { mutateAsync: saveMutation } = useCmpImportSave();

    const [aiPrompt, setAiPrompt] = useState<string>('');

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

    const fetchAiPrompt = async () => {
        try {
            setLoading(true);
            const res = await fetchStandardPrompt();
            if (res.data) setAiPrompt(res.data);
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
            notify('error', t('cmp.smart_import.fetch_sample_failed'));
        }
    };

    const autoDetectMetadata = (productName: string, explicitBrand?: string): { brandId: string | null, categoryId: string | null } => {
        if (!productName && !explicitBrand) return { brandId: brandId || null, categoryId: categoryValue || null };
        let resultBrandId = brandId || null;
        let resultCategoryId = categoryValue || null;

        if (!resultBrandId) {
            let targetBrandName = explicitBrand || detectBrandFromModel(productName);
            if (targetBrandName) {
                let match = activeBrands.find(b => b.name.toLowerCase() === targetBrandName!.toLowerCase());
                if (!match) {
                    match = activeBrands.find(b => targetBrandName!.toLowerCase().includes(b.name.toLowerCase()) || b.name.toLowerCase().includes(targetBrandName!.toLowerCase()));
                }
                if (match) {
                    setBrandId(match._id);
                    resultBrandId = match._id;
                }
            }
        }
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
            const devices = await parseExcelToDevicesV2(file);
            if (devices.length === 0) {
                notify('error', 'Không tìm thấy dữ liệu thiết bị trong file Excel');
                return;
            }

            const firstDevice = devices.find(d => d.general_info?.Product);
            let currentBrandId = brandId;
            let currentCategoryId = categoryValue;
            if (firstDevice?.general_info?.Product) {
                const explicitBrand = firstDevice.general_info.Brand || firstDevice.general_info.brand;
                const detected = autoDetectMetadata(firstDevice.general_info.Product, explicitBrand);
                currentBrandId = detected.brandId || '';
                currentCategoryId = detected.categoryId || '';
            }

            if (!currentBrandId) return notify('error', 'Vui lòng chọn Brand (hoặc nhập tên thiết bị rõ ràng để xác định)');
            if (!currentCategoryId) return notify('error', 'Vui lòng chọn Category');

            const convertedDevices = devices.map(device => {
                const name = (device.general_info?.Product || 'Unknown Device').split('\n')[0].trim();
                const display: Record<string, unknown> = {};
                if (device.general_info) Object.entries(device.general_info).forEach(([key, value]) => display[key] = value);
                if (device.specifications) {
                    device.specifications.forEach(spec => spec.attributes.forEach(attr => display[attr.key] = attr.value));
                }
                return { name, display, spec_order: Object.keys(display) };
            });

            const jsonString = convertedDevices.length === 1 ? JSON.stringify(convertedDevices[0], null, 2) : JSON.stringify(convertedDevices, null, 2);
            setJsonContent(jsonString);
            setCurrentStep(1);
            notify('success', `Đã import ${devices.length} thiết bị từ file Excel`);
        } catch {
            notify('error', 'Lỗi khi đọc file Excel');
        } finally {
            setLoading(false);
        }
    };

    const handlePreview = async () => {
        try {
            setLoading(true);
            if (importMode === 'excel') {
                if (!excelFile) return notify('error', 'Vui lòng chọn file Excel');
                await handleExcelUpload(excelFile);
                return;
            }

            if (!textData.trim()) return notify('error', t('cmp.smart_import.enter_content'));

            const parsed = JSON.parse(textData);
            const firstItem = Array.isArray(parsed) ? parsed[0] : parsed;
            const productName = firstItem?.general_info?.Product || firstItem?.Product || firstItem?.name || firstItem?.['Product Model'];

            let currentBrandId = brandId;
            let currentCategoryId = categoryValue;
            if (productName && typeof productName === 'string') {
                const explicitBrand = firstItem?.general_info?.Brand || firstItem?.general_info?.brand || firstItem?.Brand || firstItem?.brand;
                const detected = autoDetectMetadata(productName, explicitBrand);
                if (detected.brandId) currentBrandId = detected.brandId;
                if (detected.categoryId) currentCategoryId = detected.categoryId;
            }

            if (!currentBrandId) return notify('error', 'Vui lòng chọn Brand');
            if (!currentCategoryId) return notify('error', 'Vui lòng chọn Category');

            const formData = new FormData();
            formData.append('content', textData);
            
            const data = await previewMutation(formData);
            setJsonContent(JSON.stringify(data, null, 2));
            setCurrentStep(1);
        } catch (error: any) {
            const msg = error?.response?.data?.detail || t('cmp.smart_import.preview_failed');
            notify('error', String(msg || 'Failed'));
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        try {
            let parsedJson: Record<string, unknown>[];
            try {
                const parsed = JSON.parse(jsonContent);
                parsedJson = Array.isArray(parsed) ? parsed : [parsed];
            } catch {
                return notify('error', t('cmp.smart_import.invalid_json'));
            }

            if (!parsedJson || parsedJson.length === 0 || !parsedJson[0]) {
                return notify('error', t('cmp.smart_import.no_data'));
            }

            setLoading(true);
            const payload = parsedJson.map((record) => {
                const display = (record.display || record.specs || {}) as Record<string, unknown>;
                const filter = record.filter || record.Filter || generateFilter(display);
                const spec_order = Array.isArray(record.spec_order) ? record.spec_order : Object.keys(display);
                return { ...record, display, spec_order, filter, brand_id: brandId, category_id: categoryValue };
            });

            await saveMutation(payload);
            notify('success', t('cmp.smart_import.import_success'));
            setIsModalOpen(false);
            if (onSuccess) onSuccess();
        } catch (error: any) {
            const msg = error?.response?.data?.detail || t('cmp.smart_import.save_failed');
            notify('error', String(msg || 'Failed to save'));
        } finally {
            setLoading(false);
        }
    };

    const tableData = useMemo(() => {
        try {
            const parsed = jsonContent ? JSON.parse(jsonContent) : [];
            const data = Array.isArray(parsed) ? parsed : [parsed];
            return mapTableData(data, brandId, categoryValue, activeBrands);
        } catch { return []; }
    }, [jsonContent, brandId, categoryValue, activeBrands]);

    return (
        <>
            {trigger ? (
                <div onClick={() => setIsModalOpen(true)} style={{ display: 'inline-block' }}>
                    {trigger}
                </div>
            ) : (
                <Button icon={<Upload size={16} />} onClick={() => setIsModalOpen(true)} title={t('cmp.smart_import.title')} />
            )}

            <Modal title={t('cmp.smart_import.modal_title')} isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} footer={null} width={800}>
                <SmartImportStepsProgress currentStep={currentStep} />

                <div className="smart-import-form-row">
                    <div className="smart-import-field">
                        <label className="smart-import-label">{t('cmp.smart_import.brand')}</label>
                        <Select
                            placeholder={t('cmp.smart_import.select_brand')}
                            value={brandId}
                            allowClear
                            showSearch
                            onChange={setBrandId}
                            options={activeBrands.map(b => ({ label: b.name, value: b._id }))}
                            size="medium" bordered
                        />
                    </div>
                    <div className="smart-import-field">
                        <label className="smart-import-label">{t('cmp.smart_import.category')}</label>
                        <CategorySelect
                            placeholder={t('cmp.smart_import.select_category')}
                            value={categoryValue}
                            onChange={setCategoryValue}
                            size="medium" bordered
                        />
                    </div>
                </div>

                {currentStep === 0 && (
                    <div>
                        <Alert tone="info" message={t('cmp.smart_import.guide_title')} description={t('cmp.smart_import.guide_description')} className="smart-import-alert-box" />
                        <Tabs
                            activeKey={importMode}
                            onChange={(key) => setImportMode(key as 'json' | 'excel')}
                            items={[
                                { key: 'json', label: 'JSON', children: <SmartImportJsonInput textData={textData} setTextData={setTextData} onFetchAiPrompt={fetchAiPrompt} onCopySample={handleCopySample} /> },
                                { key: 'excel', label: 'Excel', children: <SmartImportExcelInput excelFile={excelFile} onDownloadSample={() => downloadExcelSample()} onFileSelect={(e) => { const f = e.target.files?.[0]; if (f) { if (f.name.endsWith('.xlsx')) setExcelFile(f); else notify('error', 'Chỉ Excel (.xlsx)'); } }} /> }
                            ]}
                        />
                        <div className="smart-import-preview-actions">
                            <Button variant="primary" onClick={handlePreview} loading={loading}>{t('cmp.smart_import.next_preview')}</Button>
                        </div>
                    </div>
                )}

                {currentStep === 1 && (
                    <SmartImportPreview
                        deviceCount={deviceCount}
                        previewTab={previewTab}
                        setPreviewTab={setPreviewTab}
                        tableData={tableData}
                        jsonContent={jsonContent}
                        setJsonContent={setJsonContent}
                        onCancel={() => setCurrentStep(0)}
                        onSave={handleSave}
                        loading={loading}
                    />
                )}
            </Modal>

            <Modal title={t('cmp.smart_import.ai_modal_title')} isOpen={promptModalOpen} onClose={() => setPromptModalOpen(false)} width={800} footer={
                <div className="smart-import-ai-modal-footer">
                    <Button variant="outline" icon={<Copy size={16} />} onClick={() => { navigator.clipboard.writeText(aiPrompt); notify('success', t('cmp.smart_import.instructions_copied')); }}>
                        {t('cmp.smart_import.copy_instructions')}
                    </Button>
                    <Button variant="ghost" onClick={() => setPromptModalOpen(false)}>{t('common.cancel')}</Button>
                </div>
            }>
                <Alert tone="info" message={t('cmp.smart_import.source_trust_title')} description={t('cmp.smart_import.source_trust_description')} className="mb-4" />
                <Input multiline rows={20} value={aiPrompt} readOnly className="smart-import-code-input-readonly" />
            </Modal>
        </>
    );
};

export default CmpSmartImport;
