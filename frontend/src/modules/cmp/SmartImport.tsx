// src/modules/cmp/SmartImport.tsx
// Version: 3.3 - Smart Import Wizard with JSON Support & Editable AI Prompts
import React, { useState, useEffect } from 'react';
import { Upload, Button, message, Modal, Select, Form, Tabs, Input, Row, Col, Steps, Alert } from 'antd';
import { InboxOutlined, UploadOutlined, FileTextOutlined, SaveOutlined, CheckCircleOutlined, CopyOutlined, RobotOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import CategorySelect from './components/CategorySelect';

interface SmartImportProps {
    onSuccess?: () => void;
}

const SmartImport: React.FC<SmartImportProps> = ({ onSuccess }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [currentStep, setCurrentStep] = useState(0);
    const [loading, setLoading] = useState(false);

    // Metadata
    const [brands, setBrands] = useState<any[]>([]);

    // Form Data
    const [form] = Form.useForm();
    const [activeTab, setActiveTab] = useState('upload');
    const [textData, setTextData] = useState('');
    const [jsonContent, setJsonContent] = useState('');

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
        }
    }, [isModalOpen]);

    const fetchMetadata = async () => {
        try {
            const [brandRes] = await Promise.all([
                axiosClient.get('/brands')
            ]);
            // @ts-ignore
            setBrands(brandRes.data || []);
        } catch (e) {
            console.error("Failed to fetch metadata");
        }
    };

    const fetchAiPrompt = async () => {
        try {
            setLoading(true);
            const response = await axiosClient.get('/cmp/import/standard-prompt');
            // @ts-ignore
            setAiPrompt(response.data || 'No instructions found.');
            setPromptModalOpen(true);
        } catch (error) {
            message.error('Failed to fetch AI instructions');
        } finally {
            setLoading(false);
        }
    };

    const handleCopySample = async () => {
        try {
            setLoading(true);
            const response = await axiosClient.get('/cmp/import/standard-prompt');
            // @ts-ignore
            const content = response.data || '';

            // Extract JSON block
            const match = content.match(/```json\s*([\s\S]*?)\s*```/);
            if (match && match[1]) {
                const jsonStr = match[1];
                navigator.clipboard.writeText(jsonStr);
                message.success("Standard Sample JSON copied to clipboard");
                setTextData(jsonStr);
            } else {
                message.warning("No JSON block found in standard prompt");
            }
        } catch (error) {
            message.error("Failed to fetch sample JSON");
        } finally {
            setLoading(false);
        }
    };


    // Step 1: Generate Preview
    const handlePreview = async () => {
        try {
            setLoading(true);
            const formData = new FormData();

            if (activeTab === 'upload') {
                const file = form.getFieldValue('file');
                if (!file || file.length === 0) {
                    message.error("Please select a file");
                    setLoading(false);
                    return;
                }
                formData.append('file', file[0].originFileObj);
            } else {
                if (!textData.trim()) {
                    message.error("Please enter content");
                    setLoading(false);
                    return;
                }

                // Client-side validation for JSON
                if (activeTab === 'paste') {
                    try {
                        JSON.parse(textData);
                    } catch (e) {
                        message.error("Invalid JSON format. Please check your syntax.");
                        setLoading(false);
                        return;
                    }
                }

                formData.append('content', textData);
            }

            const response = await axiosClient.post('/cmp/import/preview', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            // @ts-ignore
            const data = response.data;
            setJsonContent(JSON.stringify(data, null, 2));
            setCurrentStep(1);
        } catch (error: any) {
            message.error(error.response?.data?.detail || 'Preview failed');
        } finally {
            setLoading(false);
        }
    };

    // Step 2: Save Data
    const handleSave = async () => {
        try {
            const values = await form.validateFields(['brand_id', 'category_id']);
            let parsedJson;
            try {
                parsedJson = JSON.parse(jsonContent);
            } catch (e) {
                message.error("Invalid JSON format");
                return;
            }

            setLoading(true);

            // Handle both Single Object and Array
            let payload;
            if (Array.isArray(parsedJson)) {
                payload = parsedJson.map(item => ({
                    ...item,
                    brand_id: values.brand_id,
                    category_id: values.category_id
                }));
            } else {
                payload = {
                    ...parsedJson,
                    brand_id: values.brand_id,
                    category_id: values.category_id
                };
            }

            await axiosClient.post('/cmp/import/save', payload);

            message.success('Import successful');
            setIsModalOpen(false);
            if (onSuccess) onSuccess();
        } catch (error: any) {
            message.error(error.response?.data?.detail || 'Save failed');
        } finally {
            setLoading(false);
        }
    };

    const normFile = (e: any) => {
        if (Array.isArray(e)) {
            return e;
        }
        return e?.fileList;
    };

    return (
        <>
            <Button icon={<UploadOutlined />} onClick={() => setIsModalOpen(true)}>
                Smart Import
            </Button>

            <Modal
                title="Smart Import Wizard"
                open={isModalOpen}
                onCancel={() => setIsModalOpen(false)}
                footer={null}
                width={800}
                maskClosable={false}
            >
                <Steps current={currentStep} style={{ marginBottom: 24 }} items={[
                    { title: 'Upload', icon: <UploadOutlined /> },
                    { title: 'Preview & Edit', icon: <FileTextOutlined /> },
                    { title: 'Done', icon: <CheckCircleOutlined /> }
                ]} />

                <Form form={form} layout="vertical">
                    {/* Common Fields */}
                    <Row gutter={16}>
                        <Col span={12}>
                            <Form.Item name="brand_id" label="Brand" rules={[{ required: true }]}>
                                <Select placeholder="Select Brand" allowClear>
                                    {brands.map(b => <Select.Option key={b._id} value={b._id}>{b.name}</Select.Option>)}
                                </Select>
                            </Form.Item>
                        </Col>
                        <Col span={12}>
                            <Form.Item name="category_id" label="Category" rules={[{ required: true }]}>
                                <CategorySelect placeholder="Select or Add Category" />
                            </Form.Item>
                        </Col>
                    </Row>

                    {/* Step 0: Input */}
                    {currentStep === 0 && (
                        <div>
                            <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
                                {
                                    key: 'upload',
                                    label: 'Upload File',
                                    children: (
                                        <Form.Item
                                            name="file"
                                            valuePropName="fileList"
                                            getValueFromEvent={normFile}
                                        >
                                            <Upload.Dragger beforeUpload={() => false} maxCount={1} accept=".csv,.txt">
                                                <p className="ant-upload-drag-icon">
                                                    <InboxOutlined />
                                                </p>
                                                <p className="ant-upload-text">Click or drag CSV file to this area</p>
                                            </Upload.Dragger>
                                        </Form.Item>
                                    )
                                },
                                {
                                    key: 'paste',
                                    label: 'Paste JSON',
                                    children: (
                                        <div>
                                            <div style={{ marginBottom: 8, textAlign: 'right' }}>
                                                <Button icon={<RobotOutlined />} size="small" onClick={fetchAiPrompt} style={{ marginRight: 8 }}>
                                                    Get AI Instructions
                                                </Button>
                                                <Button icon={<CopyOutlined />} size="small" onClick={handleCopySample}>
                                                    Copy Sample JSON
                                                </Button>
                                            </div>
                                            <Input.TextArea
                                                rows={10}
                                                value={textData}
                                                onChange={(e) => setTextData(e.target.value)}
                                                placeholder="Paste JSON content here..."
                                                style={{ fontFamily: 'monospace' }}
                                            />
                                        </div>
                                    )
                                }
                            ]} />
                            <div style={{ marginTop: 24, textAlign: 'right' }}>
                                <Button type="primary" onClick={handlePreview} loading={loading}>
                                    Next: Preview
                                </Button>
                            </div>
                        </div>
                    )}

                    {/* Step 1: Preview */}
                    {currentStep === 1 && (
                        <div>
                            <Alert
                                message="Preview Data"
                                description="Please review the parsed JSON below. You can edit it directly before saving."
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
                                    Back
                                </Button>
                                <Button type="primary" icon={<SaveOutlined />} onClick={handleSave} loading={loading}>
                                    Save & Import
                                </Button>
                            </div>
                        </div>
                    )}
                </Form>
            </Modal>

            {/* AI Instructions Modal */}
            <Modal
                title="AI Import Instructions (Standard)"
                open={promptModalOpen}
                onCancel={() => setPromptModalOpen(false)}
                width={800}
                footer={[
                    <Button key="copy" icon={<CopyOutlined />} onClick={() => {
                        navigator.clipboard.writeText(aiPrompt);
                        message.success("Instructions copied");
                    }}>
                        Copy Instructions
                    </Button>,
                    <Button key="close" onClick={() => setPromptModalOpen(false)}>
                        Close
                    </Button>
                ]}
            >
                <Alert
                    message="Single Source of Trust"
                    description="These instructions are loaded from 'backend/app/prompts/DEVICE_JSON_STANDARD.txt'. To modify them, please update the file in the source code."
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
