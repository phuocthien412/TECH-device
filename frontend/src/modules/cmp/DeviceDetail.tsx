import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button, Card, message, Spin, Tabs, Space, Upload, Image, Grid, Row, Col, Modal, Tag } from 'antd';
import { ArrowLeftOutlined, SaveOutlined, EditOutlined, CodeOutlined, ReloadOutlined, UploadOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import VisualSpecEditor from './components/VisualSpecEditor';
import JsonSpecEditor from './components/JsonSpecEditor';
import CategorySelect from './components/CategorySelect';
import BrandSelect from './components/BrandSelect';
import { useTranslation } from 'react-i18next';
import type { UploadChangeParam } from 'antd/es/upload';
import type { UploadFile } from 'antd/es/upload/interface';
import type { DeviceRecord, DeviceRawData, ApiResponse, SpecAttribute } from '../../types/adminDevice';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const DeviceDetail: React.FC = () => {
    const { t } = useTranslation();
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [device, setDevice] = useState<DeviceRecord | null>(null);
    const [editorData, setEditorData] = useState<DeviceRawData | null>(null);
    const [originalData, setOriginalData] = useState<DeviceRawData | null>(null);
    const [originalDevice, setOriginalDevice] = useState<DeviceRecord | null>(null);
    const screens = Grid.useBreakpoint();
    const getDaysRemaining = useCallback((endDateValue?: string): number | null => {
        if (!endDateValue) return null;
        const parsed = new Date(endDateValue);
        if (Number.isNaN(parsed.getTime())) return null;
        const today = new Date();
        const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
        const diffMs = parsed.getTime() - todayUTC;
        return Math.floor(diffMs / (1000 * 60 * 60 * 24));
    }, []);

    const sanitizeData = useCallback((data: DeviceRawData | null): DeviceRawData | null => {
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
            newData.specifications = newData.specifications.map((spec) => {
                const seenKeys = new Set<string>();
                const dedupedAttrs = (spec.attributes || []).reduce<SpecAttribute[]>((acc, attr) => {
                    const normKey = String(attr.key || '').trim().toLowerCase();
                    if (!normKey) return acc;
                    if (seenKeys.has(normKey)) return acc;
                    seenKeys.add(normKey);
                    acc.push({
                        ...attr,
                        _id: ensureUnique(attr._id)
                    });
                    return acc;
                }, []);

                return {
                    ...spec,
                    _id: ensureUnique(spec._id),
                    attributes: dedupedAttrs
                };
            });
        }
        return newData;
    }, []);

    const fetchDevice = useCallback(async () => {
        if (!id) return;
        try {
            setLoading(true);
            const response = await axiosClient.get<ApiResponse<DeviceRecord>, ApiResponse<DeviceRecord>>(`/cmp/devices/${id}`);
            const dev = response.data;
            setDevice(dev);

            // Initialize editor data
            let initialData: DeviceRawData | undefined = dev.raw_data;

            // If raw_data missing or doesn't carry structured spec info, build it from specs map
            if (!initialData || (!initialData.general_info && !initialData.specifications)) {
                const specEntries = Object.entries(dev.specs || {});
                const attributes: SpecAttribute[] = specEntries.map(([key, value]) => ({
                    key,
                    value: String(value ?? '')
                }));

                // Avoid duplicating fields in both general_info and specifications
                initialData = {
                    ...initialData,
                    general_info: {
                        Product: dev.name
                    },
                    specifications: [
                        {
                            category: "General",
                            attributes
                        }
                    ]
                };
            }

            if (initialData?.image && !initialData.images) {
                initialData.images = [initialData.image];
            }

            // Ensure every category has a unique ID for DnD
            const sanitized = sanitizeData(initialData);
            setEditorData(sanitized);
            setOriginalData(JSON.parse(JSON.stringify(sanitized)));
            setOriginalDevice(JSON.parse(JSON.stringify(dev)));
        } catch (error) {
            console.error('Failed to fetch device details', error);
            message.error(t('cmp.device_detail.fetch_failed'));
        } finally {
            setLoading(false);
        }
    }, [id, sanitizeData, t]);

    useEffect(() => {
        if (id) fetchDevice();
    }, [id, fetchDevice]);

    const handleDataChange = (newData: DeviceRawData) => {
        setEditorData(sanitizeData(newData));
    };

    const imageList = useMemo<string[]>(() => {
        if (!editorData) return [];
        if (Array.isArray(editorData.images)) {
            return editorData.images.filter(Boolean);
        }
        if (editorData.image) {
            return [editorData.image].filter(Boolean);
        }
        return [];
    }, [editorData]);

    const updateImages = (images: string[]) => {
        if (!editorData) return;
        const uniqueImages = Array.from(new Set(images.filter(Boolean)));
        const newData = { ...editorData, images: uniqueImages };
        if (uniqueImages.length > 0) {
            newData.image = uniqueImages[0];
        } else {
            delete newData.image;
        }
        setEditorData(newData);
    };

    const handleImageUpload = (info: UploadChangeParam<UploadFile>) => {
        if (info.file.status === 'uploading') return;
        if (info.file.status === 'done') {
            if (imageList.length >= 5) {
                message.warning(t('cmp.device_detail.max_images_warning'));
                return;
            }
            const uploadResponse = info.file.response as { data?: { url?: string } } | undefined;
            const url = uploadResponse?.data?.url;
            if (!url) {
                message.error('Invalid response from upload');
                return;
            }
            updateImages([...imageList, url]);
            message.success(t('cmp.device_detail.upload_success'));
        } else if (info.file.status === 'error') {
            message.error(t('cmp.device_detail.upload_failed'));
        }
    };

    const handleRemoveImage = (target: string) => {
        const filtered = imageList.filter((img) => img !== target);
        updateImages(filtered);
    };

    const confirmRemoveImage = (target: string) => {
        Modal.confirm({
            title: t('common.confirm', 'Confirm'),
            content: t('cmp.device_detail.remove_image_confirm', 'Remove this image?'),
            okText: t('common.confirm', 'Confirm'),
            cancelText: t('common.cancel', 'Cancel'),
            onOk: () => handleRemoveImage(target),
        });
    };

    const hasChanges = useMemo(() => {
        if (!device || !editorData || !originalDevice || !originalData) return false;

        // Check if brand or category changed
        if (device.brand !== originalDevice.brand || device.category !== originalDevice.category) {
            return true;
        }

        // Check if data changed
        return JSON.stringify(editorData) !== JSON.stringify(originalData);
    }, [device, editorData, originalDevice, originalData]);

    const handleSave = async () => {
        if (!device || !editorData) return;

        Modal.confirm({
            title: t('common.confirm', 'Confirm'),
            content: t('cmp.device_detail.save_confirm', 'Are you sure you want to save these changes?'),
            okText: t('common.confirm', 'Confirm'),
            cancelText: t('common.cancel', 'Cancel'),
            onOk: async () => {
                try {
                    setLoading(true);
                    const flatSpecs: Record<string, string> = {};
                    editorData.specifications?.forEach((cat) => {
                        cat.attributes?.forEach((attr) => {
                            if (attr.key) {
                                flatSpecs[attr.key] = attr.value;
                            }
                        });
                    });

                    const payload = {
                        name: editorData.general_info?.Product || device.name,
                        brand: device.brand,
                        category: device.category,
                        specs: flatSpecs,
                        raw_data: editorData
                    };

                    await axiosClient.put(`/cmp/devices/${id}`, payload);
                    message.success(t('cmp.device_detail.update_success'));
                    navigate('/admin/cmp/devices');
                } catch (error) {
                    console.error('Failed to update device', error);
                    message.error(t('cmp.device_detail.update_failed'));
                } finally {
                    setLoading(false);
                }
            }
        });
    };
    if (loading && !device) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;

    return (
        <div style={{ padding: screens.md ? 24 : 16, paddingBottom: 80 }}>
            <div style={{
                marginBottom: 24,
                position: 'sticky',
                top: 0,
                zIndex: 100,
                background: 'rgba(240, 242, 245, 0.95)',
                backdropFilter: 'blur(8px)',
                padding: '16px 0',
                borderBottom: '1px solid rgba(0,0,0,0.05)',
                margin: screens.md ? '-24px -24px 24px -24px' : '-16px -16px 16px -16px',
                paddingLeft: screens.md ? 24 : 16,
                paddingRight: screens.md ? 24 : 16
            }}>
                <Row justify="space-between" align="middle" gutter={[16, 16]}>
                    <Col xs={24} sm={8}>
                        <Button
                            icon={<ArrowLeftOutlined />}
                            onClick={() => navigate('/admin/cmp/devices')}
                            block={!screens.sm}
                        >
                            {t('cmp.device_detail.back_to_list')}
                        </Button>
                    </Col>
                    <Col xs={24} sm={16} style={{ textAlign: screens.sm ? 'right' : 'left' }}>
                        <Space orientation={screens.sm ? 'horizontal' : 'vertical'} style={{ width: '100%', justifyContent: screens.sm ? 'flex-end' : 'stretch', gap: 8 }}>
                            <Button
                                icon={<ReloadOutlined />}
                                onClick={fetchDevice}
                                loading={loading}
                                block={!screens.sm}
                            >
                                {t('cmp.device_detail.reset')}
                            </Button>
                            <Button
                                type="primary"
                                icon={<SaveOutlined />}
                                onClick={handleSave}
                                loading={loading}
                                disabled={!hasChanges}
                                block={!screens.sm}
                            >
                                {t('cmp.device_detail.save_changes')}
                            </Button>
                        </Space>
                    </Col>
                </Row>
            </div>

            <Card
                title={
                    <div style={{ whiteSpace: 'normal', lineHeight: 1.5, padding: '8px 0' }}>
                        {t('cmp.device_detail.edit_device')}: <span style={{ color: '#1890ff' }}>{device?.name}</span>
                        {(() => {
                            const end = String(device?.specs?.end_date || device?.specs?.['End Date'] || '');
                            const days = getDaysRemaining(end);
                            if (days === null) return <Tag style={{ marginLeft: 8 }}>{t('cmp.device_list.status_unknown')}</Tag>;
                            if (days < 0) return <Tag color="red" style={{ marginLeft: 8 }}>{t('cmp.device_list.expired')}</Tag>;
                            if (days <= 90) return <Tag color="orange" style={{ marginLeft: 8 }}>{t('cmp.device_list.expiring_label')}</Tag>;
                            return <Tag color="green" style={{ marginLeft: 8 }}>{t('cmp.device_list.active_short')}</Tag>;
                        })()}
                    </div>
                }
                styles={{ header: { height: 'auto' } }}
            >
                <Row gutter={[24, 24]} style={{ marginBottom: 24 }}>
                    <Col xs={24} md={12}>
                        <div style={{ marginBottom: 8, fontWeight: 500 }}>{t('common.brand')}</div>
                        <BrandSelect
                            value={device?.brand}
                            onChange={(val) => setDevice((prev) => (prev ? { ...prev, brand: val } : prev))}
                            style={{ width: '100%' }}
                        />
                    </Col>
                    <Col xs={24} md={12}>
                        <div style={{ marginBottom: 8, fontWeight: 500 }}>{t('common.category')}</div>
                        <CategorySelect
                            value={device?.category}
                            onChange={(val) => setDevice((prev) => (prev ? { ...prev, category: val } : prev))}
                            style={{ width: '100%' }}
                        />
                    </Col>
                </Row>

                <Card
                    type="inner"
                    title={t('cmp.device_detail.images')}
                    style={{ marginBottom: 24 }}
                    extra={
                        <Upload
                            name="file"
                            action={FILE_BASE_URL + "/api/v1/uploads/images"}
                            showUploadList={false}
                            multiple
                            onChange={handleImageUpload}
                            disabled={imageList.length >= 5}
                        >
                            <Button
                                icon={<UploadOutlined />}
                                disabled={imageList.length >= 5}
                                title={imageList.length >= 5 ? t('cmp.device_detail.max_images_warning') : t('cmp.device_detail.upload')}
                            >
                                {t('cmp.device_detail.upload')} ({imageList.length}/5)
                            </Button>
                        </Upload>
                    }
                >
                    {imageList.length > 0 ? (
                        <Image.PreviewGroup>
                            <div style={{
                                display: 'grid',
                                gridTemplateColumns: `repeat(auto-fit, minmax(${screens.sm ? '150px' : '120px'}, 1fr))`,
                                gap: 12,
                                justifyItems: 'center'
                            }}>
                                {imageList.map((img, index) => (
                                    <div key={`${img}-${index}`} style={{ textAlign: 'center', width: '100%' }}>
                                        <Image
                                            src={getImageUrl(img)}
                                            width={screens.sm ? 150 : 120}
                                            height={screens.sm ? 120 : 100}
                                            style={{
                                                objectFit: 'contain',
                                                borderRadius: 8,
                                                border: '1px solid #f0f0f0',
                                                background: '#fafafa',
                                                padding: 8,
                                                width: '100%',
                                                maxWidth: screens.sm ? 150 : 120
                                            }}
                                            onError={(e) => {
                                                const target = e.target as HTMLImageElement;
                                                if (target.src !== window.location.origin + '/images/customer-logo.png') {
                                                    target.src = '/images/customer-logo.png';
                                                }
                                            }}
                                        />
                                        <Button
                                            type="link"
                                            danger
                                            size="small"
                                            onClick={() => confirmRemoveImage(img)}
                                            style={{ padding: 0, marginTop: 4 }}
                                        >
                                            {t('cmp.device_detail.remove')}
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        </Image.PreviewGroup>
                    ) : (
                        <div style={{ textAlign: 'center', padding: '20px 0' }}>
                            <Image
                                src="/images/customer-logo.png"
                                width={120}
                                preview={false}
                                style={{ objectFit: 'contain', marginBottom: 8, opacity: 0.6 }}
                            />
                        </div>
                    )}
                </Card>
                <Tabs
                    defaultActiveKey="visual"
                    items={[
                        {
                            key: 'visual',
                            label: (<span><EditOutlined /> {t('cmp.device_detail.visual_editor')}</span>),
                            children: <VisualSpecEditor data={editorData || {}} onChange={handleDataChange} />
                        },
                        {
                            key: 'json',
                            label: (<span><CodeOutlined /> {t('cmp.device_detail.json_editor')}</span>),
                            children: <JsonSpecEditor data={editorData || {}} onChange={handleDataChange} />
                        }
                    ]}
                />
            </Card>
        </div>
    );
};

export default DeviceDetail;
