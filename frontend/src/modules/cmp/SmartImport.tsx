// src/modules/cmp/SmartImport.tsx
// Version: 3.5 - Smart Import Wizard with JSON, Excel Support & Sample Download
import React, { useState, useEffect } from 'react';
import { Button, message, Modal, Select, Form, Input, Row, Col, Steps, Alert, Upload, Tabs } from 'antd';
import { UploadOutlined, FileTextOutlined, SaveOutlined, CheckCircleOutlined, CopyOutlined, RobotOutlined, FileExcelOutlined, DownloadOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import CategorySelect from './components/CategorySelect';
import { useTranslation } from 'react-i18next';
import { parseExcelToDevicesV2 } from '../../utils/excelParser';
import { downloadExcelSample } from '../../utils/excelSampleGenerator';
import { getJSONSampleString, getMinimalJSONString } from '../../utils/jsonSampleData';
import type { UploadFile } from 'antd/es/upload';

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
    const [importMode, setImportMode] = useState<'json' | 'excel'>('json');
    const [excelFileList, setExcelFileList] = useState<UploadFile[]>([]);
    const [excelFile, setExcelFile] = useState<File | null>(null);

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
            setImportMode('json');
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

    // Generate and download sample Excel file based on JSON standard
    const handleDownloadSampleExcel = () => {
        downloadExcelSample();
    };


    // Handle Excel file upload
    const handleExcelUpload = async (file: File) => {
        try {
            setLoading(true);
            console.log('Parsing Excel file:', file.name);
            const devices = await parseExcelToDevicesV2(file);
            console.log('Parsed devices:', devices);
            
            if (devices.length === 0) {
                message.error('Không tìm thấy dữ liệu thiết bị trong file Excel');
                setLoading(false);
                return;
            }

            // Convert to format expected by backend
            const convertedDevices = devices.map(device => {
                // Extract name from general_info.Product
                const productName = device.general_info?.Product || 'Unknown Device';
                const name = productName.split('\n')[0].trim();

                // Build specs from general_info and specifications
                const specs: Record<string, unknown> = {};
                
                // Add general_info fields to specs (except Product)
                if (device.general_info) {
                    Object.entries(device.general_info).forEach(([key, value]) => {
                        if (key !== 'Product') {
                            specs[key] = value;
                        }
                    });
                }

                // Add specifications to specs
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

            // Convert to JSON string for preview
            const jsonString = convertedDevices.length === 1 
                ? JSON.stringify(convertedDevices[0], null, 2)
                : JSON.stringify(convertedDevices, null, 2);

            setJsonContent(jsonString);
            setCurrentStep(1);
            message.success(`Đã import ${devices.length} thiết bị từ file Excel`);
        } catch (error) {
            console.error('Error parsing Excel:', error);
            const errorMessage = error instanceof Error ? error.message : 'Lỗi khi đọc file Excel';
            message.error(`Lỗi: ${errorMessage}`);
            throw error; // Re-throw to be caught by handlePreview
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
            const values = await form.validateFields(['brand_id', 'category_id']) as FormValues;
            let parsedJson: unknown;
            try {
                parsedJson = JSON.parse(jsonContent);
            } catch {
                message.error(t('cmp.smart_import.invalid_json'));
                return;
            }

            setLoading(true);

            // Handle both Single Object and Array
            let payload: unknown;
            if (Array.isArray(parsedJson)) {
                payload = parsedJson.map(item => ({
                    ...item as Record<string, unknown>,
                    brand_id: values.brand_id,
                    category_id: values.category_id
                }));
            } else {
                payload = {
                    ...parsedJson as Record<string, unknown>,
                    brand_id: values.brand_id,
                    category_id: values.category_id
                };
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

    return (
        <>
            <Button icon={<UploadOutlined />} onClick={() => setIsModalOpen(true)}>
                {t('cmp.smart_import.title')}
            </Button>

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
                            <Form.Item name="brand_id" label={t('cmp.smart_import.brand')} rules={[{ required: true }]}>
                                <Select placeholder={t('cmp.smart_import.select_brand')} allowClear>
                                    {brands.map(b => <Select.Option key={b._id} value={b._id}>{b.name}</Select.Option>)}
                                </Select>
                            </Form.Item>
                        </Col>
                        <Col span={12}>
                            <Form.Item name="category_id" label={t('cmp.smart_import.category')} rules={[{ required: true }]}>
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
                                                    message="Định dạng file Excel theo chuẩn JSON"
                                                    description={
                                                        <div>
                                                            <p><strong>Cột A:</strong> Tên field theo chuẩn JSON (Product, Part Number, Physical Properties, Port Types, ...)</p>
                                                            <p><strong>Cột B, C, D, ...:</strong> Từng model thiết bị (mỗi cột = 1 thiết bị)</p>
                                                            <p><strong>Categories:</strong> Dòng không có dấu cách đầu = general_info, dòng có dấu cách = specifications</p>
                                                            <p><strong>Lưu ý:</strong> Cấu trúc file Excel sẽ được convert theo đúng format JSON Standard</p>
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
                            <Input.TextArea
                                rows={15}
                                value={jsonContent}
                                onChange={(e) => setJsonContent(e.target.value)}
                                style={{ fontFamily: 'monospace' }}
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
