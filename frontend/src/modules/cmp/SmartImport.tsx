import React, { useState, useEffect, useMemo } from 'react';
import { Button, message, Modal, Select, Form, Input, Row, Col, Steps, Alert, Upload, Tabs, Tooltip, Table, Space } from 'antd';
import { UploadOutlined, FileTextOutlined, SaveOutlined, CheckCircleOutlined, CopyOutlined, RobotOutlined, FileExcelOutlined, DownloadOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import CategorySelect from './components/CategorySelect';
import { useTranslation } from 'react-i18next';
import { parseContractTrackingExcel } from '../../utils/excelParser';
import { getJSONSampleString, getMinimalJSONString } from '../../utils/jsonSampleData';
import type { UploadFile } from 'antd/es/upload';

type XlsxModule = typeof import('xlsx');

const loadXlsx = async (): Promise<XlsxModule> => {
    return await import('xlsx');
};

interface Brand {
    _id: string;
    name: string;
    is_active?: boolean;
}

interface FormValues {
    brand_id: string;
    category_id: string;
}

interface SmartImportProps {
    onSuccess?: () => void;
}

interface AxiosError {
    response?: {
        data?: {
            detail?: string;
        };
    };
}

const SmartImport: React.FC<SmartImportProps> = ({ onSuccess }) => {
    const { t } = useTranslation();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [currentStep, setCurrentStep] = useState(0);
    const [loading, setLoading] = useState(false);

    // Metadata
    const [brands, setBrands] = useState<Brand[]>([]);

    // Form Data
    const [form] = Form.useForm();
    const [textData, setTextData] = useState('');
    const [jsonContent, setJsonContent] = useState('');
    const [importMode, setImportMode] = useState<'json' | 'excel'>('excel');
    const [excelFileList, setExcelFileList] = useState<UploadFile[]>([]);
    const [excelFile, setExcelFile] = useState<File | null>(null);
    const [previewTab, setPreviewTab] = useState<'json' | 'table'>('table');

    // AI Prompt
    const [promptModalOpen, setPromptModalOpen] = useState(false);
    const [aiPrompt, setAiPrompt] = useState('');

    useEffect(() => {
        if (isModalOpen) {
            fetchMetadata();
            setCurrentStep(0);
            setJsonContent('');
            form.resetFields();
            setTextData('');
            setImportMode('excel');
            setExcelFileList([]);
            setExcelFile(null);
        }
    }, [isModalOpen, form]);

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
            // Handle different response structures
            const promptData = response.data?.data || response.data || 'No instructions found.';
            setAiPrompt(promptData);
            setPromptModalOpen(true);
        } catch {
            message.error(t('cmp.smart_import.fetch_ai_failed'));
        } finally {
            setLoading(false);
        }
    };

    const handleCopySample = () => {
        try {
            const jsonStr = getJSONSampleString();
            navigator.clipboard.writeText(jsonStr);
            message.success(t('cmp.smart_import.sample_copied'));
            setTextData(jsonStr);
        } catch (error) {
            console.error('Error copying sample JSON:', error);
            message.error(t('cmp.smart_import.fetch_sample_failed'));
        }
    };

    // Generate and download sample Excel file for contract tracking
    const handleDownloadSampleExcel = async () => {
        try {
            const XLSX = await loadXlsx();
            const customerSheet = XLSX.utils.aoa_to_sheet([
                ['Contract_ID', 'Deal_Name', 'ENDUSER', 'NAME PIC', 'Email', 'Phone', 'SI', 'NAME PIC (SI)', 'Email (SI)', 'Phone (SI)', 'DISTRIBUTOR', 'Email (Distributor)'],
                ['CT-0001', 'Sample Deal', 'Sample End User', 'Nguyen Van A', 'a@example.com', '0909123456', 'Sample SI', 'Tran Thi B', 'b@si.com', '0912345678', 'Distributor X', 'distributor@example.com']
            ]);

            const deviceSheet = XLSX.utils.aoa_to_sheet([
                ['Contract_ID', 'Deal_Name', 'SI', 'PRODUCT/MODEL', 'SERIAL NUMBER', 'QUANTITY', 'Service Level Agreement (SLA)', 'Year', 'SLA', 'START DATE (DD/MM/YYYY)', 'END DATE (DD/MM/YYYY)', 'Note'],
                ['CT-0001', 'Sample Deal', 'Sample SI', 'Aruba 7220 (RW) Controller', 'SN123456', '1', 'HPE 1Y PBS NBD Support', '1Y', 'Next Businessday', '01/01/2025', '01/01/2026', 'Demo note'],
                ['', '', '', 'ArubaUXI-Series.11ax_EthernetSensor', 'SN654321', '2', 'HPE 1Y PBS NBD Support', '1Y', 'Next Businessday', '01/01/2025', '01/01/2026', '']
            ]);

            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, customerSheet, 'Customer_Requests');
            XLSX.utils.book_append_sheet(workbook, deviceSheet, 'Devices');
            XLSX.writeFile(workbook, 'aitc-tracking-contract-sample.xlsx');
            message.success('Đã tạo file mẫu (.xlsx)');
        } catch (error) {
            console.error('Unable to download sample Excel', error);
            message.error('Không thể tải file mẫu');
        }
    };


    // Handle Excel file upload
    const handleExcelUpload = async (file: File) => {
        try {
            setLoading(true);
            const devices = await parseContractTrackingExcel(file);

            if (devices.length === 0) {
                message.warning('Không tìm thấy dữ liệu thiết bị trong file Excel');
                return;
            }

            const jsonString = devices.length === 1
                ? JSON.stringify(devices[0], null, 2)
                : JSON.stringify(devices, null, 2);

            setJsonContent(jsonString);
            setCurrentStep(1);
            message.success(`Đã đọc ${devices.length} thiết bị từ file Excel`);
        } catch (error) {
            console.error('Error parsing Excel:', error);
            const errorMessage = error instanceof Error ? error.message : 'Lỗi khi đọc file Excel';
            message.error(errorMessage);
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
                    message.error('Vui lòng chọn file Excel');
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
                message.error(t('cmp.smart_import.enter_content'));
                setLoading(false);
                return;
            }

            // Client-side validation for JSON
            try {
                JSON.parse(textData);
            } catch {
                message.error(t('cmp.smart_import.invalid_json'));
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
            message.error(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    // Step 2: Save Data
    const handleSave = async () => {
        try {
            const values = (await form.validateFields(['brand_id', 'category_id']).catch(() => form.getFieldsValue())) as FormValues;
            let parsedJson: unknown;
            try {
                parsedJson = JSON.parse(jsonContent);
            } catch {
                message.error(t('cmp.smart_import.invalid_json'));
                return;
            }

            setLoading(true);

            const applyBrandCategory = (item: Record<string, unknown>): Record<string, unknown> => {
                const specs = (item.specs || {}) as Record<string, unknown>;
                const detectedBrand = (specs['brand'] as string) || (specs['Brand'] as string);
                const detectedCategory = (specs['category'] as string) || (specs['Category'] as string);

                return {
                    ...item,
                    brand_id: values.brand_id || item.brand_id,
                    category_id: values.category_id || item.category_id,
                    brand: values.brand_id ? undefined : (item.brand || detectedBrand),
                    category: values.category_id ? undefined : (item.category || detectedCategory)
                };
            };

            // Handle both Single Object and Array
            let payload: unknown;
            if (Array.isArray(parsedJson)) {
                payload = parsedJson.map(item => applyBrandCategory(item as Record<string, unknown>));
            } else {
                payload = applyBrandCategory(parsedJson as Record<string, unknown>);
            }

            await axiosClient.post('/cmp/import/save', payload);

            message.success(t('cmp.smart_import.import_success'));
            setIsModalOpen(false);
            if (onSuccess) onSuccess();
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error 
                ? (error as AxiosError).response?.data?.detail || t('cmp.smart_import.save_failed')
                : t('cmp.smart_import.save_failed');
            message.error(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const parsedPreview = useMemo(() => {
        try {
            const parsed = jsonContent ? JSON.parse(jsonContent) : [];
            return Array.isArray(parsed) ? parsed : [parsed];
        } catch (err) {
            return [];
        }
    }, [jsonContent]);

    const previewParseError = useMemo(() => {
        try {
            if (!jsonContent) return null;
            JSON.parse(jsonContent);
            return null;
        } catch (err: any) {
            return err?.message || t('cmp.smart_import.invalid_json');
        }
    }, [jsonContent, t]);

    const getValue = (item: Record<string, any>, keys: string[]) => {
        for (const k of keys) {
            if (item[k] !== undefined) return item[k];
            if (item?.specs && item.specs[k] !== undefined) return item.specs[k];
        }
        return '';
    };

    const tableData = useMemo(() => {
        return parsedPreview.map((item, idx) => {
            const record = item as Record<string, any>;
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

    const tableColumns = [
        { title: '#', dataIndex: 'index', key: 'index', width: 60 },
        { title: 'Contract ID', dataIndex: 'contract_id', key: 'contract_id', width: 140 },
        { title: 'Deal Name', dataIndex: 'deal_name', key: 'deal_name', width: 180 },
        { title: 'End User', dataIndex: 'end_user', key: 'end_user', width: 160 },
        { title: 'SI', dataIndex: 'si', key: 'si', width: 140 },
        { title: 'SI PIC', dataIndex: 'si_pic', key: 'si_pic', width: 180 },
        { title: 'SI Email', dataIndex: 'si_email', key: 'si_email', width: 200 },
        { title: 'SI Phone', dataIndex: 'si_phone', key: 'si_phone', width: 140 },
        { title: 'Distributor', dataIndex: 'distributor', key: 'distributor', width: 200 },
        { title: 'Product Model', dataIndex: 'product_model', key: 'product_model', width: 200 },
        { title: 'Brand', dataIndex: 'brand', key: 'brand', width: 140 },
        { title: 'Category', dataIndex: 'category', key: 'category', width: 160 },
        { title: 'Serial', dataIndex: 'serial_number', key: 'serial_number', width: 140 },
        { title: 'Service Level Agreement', dataIndex: 'sla_detail', key: 'sla_detail', width: 260 },
        { title: 'Maintenance Year', dataIndex: 'maintenance_year', key: 'maintenance_year', width: 140 },
        { title: 'SLA', dataIndex: 'sla', key: 'sla', width: 140 },
        { title: 'Start Date', dataIndex: 'start_date', key: 'start_date', width: 140 },
        { title: 'End Date', dataIndex: 'end_date', key: 'end_date', width: 140 },
        { title: 'Note', dataIndex: 'note', key: 'note', width: 220 },
    ];

    return (
        <>
            <Tooltip title={t('cmp.smart_import.title')}>
                <Button icon={<UploadOutlined />} onClick={() => setIsModalOpen(true)} />
            </Tooltip>

            <Modal
                title={t('cmp.smart_import.modal_title')}
                open={isModalOpen}
                onCancel={() => setIsModalOpen(false)}
                footer={null}
                width={800}
                maskClosable={false}
            >
                <Steps current={currentStep} style={{ marginBottom: 24 }} items={[
                    { title: t('cmp.smart_import.step_input'), icon: <UploadOutlined /> },
                    { title: t('cmp.smart_import.step_preview'), icon: <FileTextOutlined /> },
                    { title: t('cmp.smart_import.step_done'), icon: <CheckCircleOutlined /> }
                ]} />

                <Form form={form} layout="vertical">
                    {/* Common Fields */}
                    <Row gutter={16}>
                        <Col span={12}>
                            <Form.Item name="brand_id" label={t('cmp.smart_import.brand')}>
                                <Select placeholder={t('cmp.smart_import.select_brand')} allowClear>
                                    {brands.map(b => <Select.Option key={b._id} value={b._id}>{b.name}</Select.Option>)}
                                </Select>
                            </Form.Item>
                        </Col>
                        <Col span={12}>
                            <Form.Item name="category_id" label={t('cmp.smart_import.category')}>
                                <CategorySelect placeholder={t('cmp.smart_import.select_category')} />
                            </Form.Item>
                        </Col>
                    </Row>

                    {/* Step 0: Input */}
                    {currentStep === 0 && (
                        <div>
                            <Alert
                                title={t('cmp.smart_import.guide_title')}
                                description={t('cmp.smart_import.guide_description')}
                                type="info"
                                showIcon
                                style={{ marginBottom: 16 }}
                            />
                            
                            <Tabs
                                activeKey={importMode}
                                onChange={(key) => setImportMode(key as 'json' | 'excel')}
                                items={[
                                    {
                                        key: 'json',
                                        label: 'JSON',
                                        icon: <FileTextOutlined />,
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
                                                    <Button icon={<RobotOutlined />} size="small" onClick={fetchAiPrompt} style={{ marginRight: 8 }}>
                                                        {t('cmp.smart_import.get_ai_instructions')}
                                                    </Button>
                                                    <Button icon={<CopyOutlined />} size="small" onClick={handleCopySample}>
                                                        {t('cmp.smart_import.copy_sample_json')}
                                                    </Button>
                                                </div>
                                                
                                                <Input.TextArea
                                                    rows={10}
                                                    value={textData}
                                                    onChange={(e) => setTextData(e.target.value)}
                                                    placeholder={t('cmp.smart_import.paste_placeholder')}
                                                    style={{ fontFamily: 'monospace' }}
                                                />
                                            </div>
                                        )
                                    },
                                    {
                                        key: 'excel',
                                        label: 'Excel',
                                        icon: <FileExcelOutlined />,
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
                                                    type="info"
                                                    showIcon
                                                    style={{ marginBottom: 16 }}
                                                />
                                                
                                                <div style={{ marginBottom: 16, textAlign: 'right' }}>
                                                    <Button 
                                                        icon={<DownloadOutlined />} 
                                                        onClick={handleDownloadSampleExcel}
                                                        type="dashed"
                                                        style={{ marginBottom: 8 }}
                                                    >
                                                        Tải xuống file Excel mẫu (.xlsx)
                                                    </Button>
                                                </div>
                                                
                                                <Upload
                                                    fileList={excelFileList}
                                                    beforeUpload={(file) => {
                                                        const isExcel = file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
                                                            || file.type === 'application/vnd.ms-excel'
                                                            || file.name.endsWith('.xlsx')
                                                            || file.name.endsWith('.xls');
                                                        if (!isExcel) {
                                                            message.error('Chỉ chấp nhận file Excel (.xlsx, .xls)');
                                                            return false;
                                                        }
                                                        // Create UploadFile object
                                                        const uploadFile: UploadFile = {
                                                            uid: `${Date.now()}`,
                                                            name: file.name,
                                                            status: 'done',
                                                            originFileObj: file
                                                        };
                                                        setExcelFileList([uploadFile]);
                                                        setExcelFile(file);
                                                        return false; // Prevent auto upload
                                                    }}
                                                    onRemove={() => {
                                                        setExcelFileList([]);
                                                        setExcelFile(null);
                                                        return true;
                                                    }}
                                                    accept=".xlsx,.xls"
                                                    maxCount={1}
                                                >
                                                    <Button icon={<UploadOutlined />}>Chọn file Excel</Button>
                                                </Upload>
                                            </div>
                                        )
                                    }
                                ]}
                            />
                            
                            <div style={{ marginTop: 24, textAlign: 'right' }}>
                                <Button type="primary" onClick={handlePreview} loading={loading}>
                                    {t('cmp.smart_import.next_preview')}
                                </Button>
                            </div>
                        </div>
                    )}

                    {/* Step 1: Preview */}
                            {currentStep === 1 && (
                                <div>
                                    <Alert
                                        title={t('cmp.smart_import.preview_title')}
                                        description={t('cmp.smart_import.preview_description')}
                                        type="info"
                                        showIcon
                                        style={{ marginBottom: 16 }}
                                    />
                            {previewParseError && (
                                <Alert
                                    title={t('cmp.smart_import.invalid_json')}
                                    description={previewParseError}
                                    type="error"
                                    showIcon
                                    style={{ marginBottom: 12 }}
                                />
                            )}

                                    <Space size={[12, 12]} wrap style={{ marginBottom: 12 }}>
                                        <Button type="text" icon={<CheckCircleOutlined />} style={{ padding: 0 }}>
                                            {t('cmp.smart_import.preview_total', { count: summaryInfo.total }) || `Total: ${summaryInfo.total}`}
                                        </Button>
                                        <Button type="text" icon={<FileExcelOutlined />} style={{ padding: 0 }}>
                                            {t('cmp.smart_import.preview_contracts', { count: summaryInfo.contracts }) || `Contracts: ${summaryInfo.contracts}`}
                                        </Button>
                                        <Button type="text" icon={<FileTextOutlined />} style={{ padding: 0 }}>
                                            {t('cmp.smart_import.preview_brands', { count: summaryInfo.brands }) || `Brands: ${summaryInfo.brands}`}
                                        </Button>
                                        <Button type="text" icon={<CopyOutlined />} style={{ padding: 0 }}>
                                            {t('cmp.smart_import.preview_categories', { count: summaryInfo.categories }) || `Categories: ${summaryInfo.categories}`}
                                        </Button>
                                    </Space>

                                    <Tabs
                                        activeKey={previewTab}
                                        onChange={(key) => setPreviewTab(key as 'json' | 'table')}
                                        items={[
                                    {
                                        key: 'table',
                                        label: t('cmp.smart_import.table_preview') || 'Table',
                                        children: (
                                            <Table
                                                size="small"
                                                bordered
                                                scroll={{ x: 'max-content', y: 360 }}
                                                columns={tableColumns}
                                                dataSource={tableData}
                                                pagination={false}
                                                locale={{
                                                    emptyText: t('cmp.smart_import.no_preview_data') || 'No data',
                                                }}
                                            />
                                        ),
                                    },
                                    {
                                        key: 'json',
                                        label: 'JSON',
                                        children: (
                                            <Input.TextArea
                                                rows={15}
                                                value={jsonContent}
                                                onChange={(e) => setJsonContent(e.target.value)}
                                                style={{ fontFamily: 'monospace' }}
                                            />
                                        ),
                                    },
                                ]}
                            />
                            <div style={{ marginTop: 24, textAlign: 'right' }}>
                                <Button onClick={() => setCurrentStep(0)} style={{ marginRight: 8 }}>
                                    {t('common.cancel')}
                                </Button>
                                <Button type="primary" icon={<SaveOutlined />} onClick={handleSave} loading={loading}>
                                    {t('cmp.smart_import.save_import')}
                                </Button>
                            </div>
                        </div>
                    )}
                </Form>
            </Modal>

            {/* AI Instructions Modal */}
            <Modal
                title={t('cmp.smart_import.ai_modal_title')}
                open={promptModalOpen}
                onCancel={() => setPromptModalOpen(false)}
                width={800}
                footer={[
                    <Button key="copy" icon={<CopyOutlined />} onClick={() => {
                        navigator.clipboard.writeText(aiPrompt);
                        message.success(t('cmp.smart_import.instructions_copied'));
                    }}>
                        {t('cmp.smart_import.copy_instructions')}
                    </Button>,
                    <Button key="close" onClick={() => setPromptModalOpen(false)}>
                        {t('common.cancel')}
                    </Button>
                ]}
            >
                <Alert
                    title={t('cmp.smart_import.source_trust_title')}
                    description={t('cmp.smart_import.source_trust_description')}
                    type="info"
                    showIcon
                    style={{ marginBottom: 16 }}
                />
                <Input.TextArea
                    rows={20}
                    value={aiPrompt}
                    readOnly
                    style={{ fontFamily: 'monospace' }}
                />
            </Modal>
        </>
    );
};

export default SmartImport;
