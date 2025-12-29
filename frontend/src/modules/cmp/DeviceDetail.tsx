import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button, Card, message, Spin, Tabs, Space, Upload } from 'antd';
import { ArrowLeftOutlined, SaveOutlined, EditOutlined, CodeOutlined, ReloadOutlined, UploadOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import VisualSpecEditor from './components/VisualSpecEditor';
import JsonSpecEditor from './components/JsonSpecEditor';
import CategorySelect from './components/CategorySelect';
import BrandSelect from './components/BrandSelect';

const DeviceDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [device, setDevice] = useState<any>(null);
    const [editorData, setEditorData] = useState<any>(null);

    useEffect(() => {
        if (id) fetchDevice();
    }, [id]);

    const fetchDevice = async () => {
        try {
            setLoading(true);
            const response = await axiosClient.get(`/cmp/devices/${id}`);
            // @ts-ignore
            const dev = response.data;
            setDevice(dev);

            // Initialize editor data
            let initialData = dev.raw_data;

            if (!initialData) {
                // Fallback for legacy devices: Group all flat specs into one "General" category
                const attributes = Object.entries(dev.specs || {}).map(([key, value]) => ({
                    key,
                    value
                }));

                initialData = {
                    general_info: {
                        Product: dev.name,
                        ...dev.specs
                    },
                    specifications: [
                        {
                            category: "General",
                            attributes: attributes
                        }
                    ]
                };
            }

            // Ensure every category has a unique ID for DnD
            const sanitized = sanitizeData(initialData);
            setEditorData(sanitized);
        } catch (error) {
            message.error('Failed to fetch device details');
        } finally {
            setLoading(false);
        }
    };

    const sanitizeData = (data: any) => {
        if (!data) return data;
        const newData = { ...data };
        const seenIds = new Set<string>();

        const ensureUnique = (id?: string) => {
            if (!id || seenIds.has(id)) {
                return crypto.randomUUID();
            }
            seenIds.add(id);
            return id;
        };

        if (newData.specifications) {
            newData.specifications = newData.specifications.map((spec: any) => ({
                ...spec,
                _id: ensureUnique(spec._id),
                attributes: (spec.attributes || []).map((attr: any) => ({
                    ...attr,
                    _id: ensureUnique(attr._id)
                }))
            }));
        }
        return newData;
    };

    const handleDataChange = (newData: any) => {
        setEditorData(sanitizeData(newData));
    };

    const handleSave = async () => {
        try {
            setLoading(true);
            // Flatten specs for the backend
            // Flatten specs for the backend
            const flatSpecs: any = {};
            if (editorData.specifications && Array.isArray(editorData.specifications)) {
                editorData.specifications.forEach((cat: any) => {
                    if (cat.attributes && Array.isArray(cat.attributes)) {
                        cat.attributes.forEach((attr: any) => {
                            if (attr.key) {
                                // Use simple key for now to match backend logic
                                flatSpecs[attr.key] = attr.value;
                            }
                        });
                    }
                });
            }

            const payload = {
                name: editorData.general_info?.Product || device.name,
                brand: device.brand,
                category: device.category,
                specs: flatSpecs,
                raw_data: editorData
            };

            await axiosClient.put(`/cmp/devices/${id}`, payload);
            message.success('Device updated successfully');
            navigate('/admin/cmp/devices');
        } catch (error) {
            message.error('Failed to update device');
        } finally {
            setLoading(false);
        }
    };
    if (loading && !device) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;

    return (
        <div style={{ padding: 24 }}>
            <div style={{
                marginBottom: 16,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                position: 'sticky',
                top: 0,
                zIndex: 100,
                background: '#f0f2f5',
                padding: '16px 0',
                borderBottom: '1px solid #e8e8e8',
                flexWrap: 'wrap',
                gap: 16
            }}>
                <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/admin/cmp/devices')}>
                    Back to List
                </Button>
                <Space>
                    <Button icon={<ReloadOutlined />} onClick={fetchDevice} loading={loading}>
                        Reset to Original
                    </Button>
                    <Button type="primary" icon={<SaveOutlined />} onClick={handleSave} loading={loading}>
                        Save Changes
                    </Button>
                </Space>
            </div>

            <Card title={`Edit Device: ${device?.name}`} extra={
                <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                    <Upload
                        name="file"
                        action={`${import.meta.env.VITE_API_URL}/uploads/images`}
                        showUploadList={false}
                        onChange={(info) => {
                            if (info.file.status === 'done') {
                                const url = info.file.response.data.url;
                                // Update device image in raw_data or a specific field
                                // Assuming we store it in raw_data.image for now
                                const newData = { ...editorData, image: url };
                                setEditorData(newData);
                                message.success('Image uploaded successfully');
                            } else if (info.file.status === 'error') {
                                message.error('Image upload failed');
                            }
                        }}
                    >
                        <Button icon={<UploadOutlined />}>Upload Image</Button>
                    </Upload>
                    <BrandSelect
                        value={device?.brand}
                        onChange={(val) => setDevice({ ...device, brand: val })}
                        style={{ width: 200 }}
                    />
                    <CategorySelect
                        value={device?.category}
                        onChange={(val) => setDevice({ ...device, category: val })}
                        style={{ width: 200 }}
                    />
                </div>
            }>
                {editorData?.image && (
                    <div style={{ marginBottom: 16, textAlign: 'center' }}>
                        <img src={`${import.meta.env.VITE_API_URL}${editorData.image}`} alt="Device" style={{ maxHeight: 200, maxWidth: '100%', objectFit: 'contain' }} />
                    </div>
                )}
                <Tabs
                    defaultActiveKey="visual"
                    items={[
                        {
                            key: 'visual',
                            label: (<span><EditOutlined /> Visual Editor</span>),
                            children: <VisualSpecEditor data={editorData || {}} onChange={handleDataChange} />
                        },
                        {
                            key: 'json',
                            label: (<span><CodeOutlined /> JSON Editor</span>),
                            children: <JsonSpecEditor data={editorData || {}} onChange={handleDataChange} />
                        }
                    ]}
                />
            </Card>
        </div>
    );
};

export default DeviceDetail;
