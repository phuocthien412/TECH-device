import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button, Card, message, Spin, Tabs, Space, Upload, Image, Grid, Row, Col, Modal, Tag, Select, Input, DatePicker } from 'antd';
import { ArrowLeftOutlined, SaveOutlined, EditOutlined, CodeOutlined, ReloadOutlined, UploadOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import VisualSpecEditor from './components/VisualSpecEditor';
import JsonSpecEditor from './components/JsonSpecEditor';
import CategorySelect from './components/CategorySelect';
import BrandSelect from './components/BrandSelect';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import type { UploadChangeParam } from 'antd/es/upload';
import type { UploadFile } from 'antd/es/upload/interface';
import type { DeviceRecord, DeviceRawData, ApiResponse, SpecAttribute, ServiceActionRecord, ServiceStatus } from '../../types/device';
import '../../styles/admin-device-detail.css';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const DeviceEdit: React.FC = () => {
    const { t } = useTranslation();
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [device, setDevice] = useState<DeviceRecord | null>(null);
    const [editorData, setEditorData] = useState<DeviceRawData | null>(null);
    const [originalData, setOriginalData] = useState<DeviceRawData | null>(null);
    const [originalDevice, setOriginalDevice] = useState<DeviceRecord | null>(null);
    const screens = Grid.useBreakpoint();
    const isMobile = !screens.md;

    const getDaysRemaining = useCallback((endDateValue?: string): number | null => {
        if (!endDateValue) return null;
        const parsed = new Date(endDateValue);
        if (Number.isNaN(parsed.getTime())) return null;
        const today = new Date();
        const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
        const diffMs = parsed.getTime() - todayUTC;
        return Math.floor(diffMs / (1000 * 60 * 60 * 24));
    }, []);

    const getEditorSpecValue = useCallback((key: string): string => {
        if (!editorData?.specifications) return '';
        const normalizedKey = key.trim().toLowerCase();
        for (const category of editorData.specifications) {
            for (const attr of category.attributes || []) {
                const attrKey = String(attr.key || '').trim().toLowerCase();
                if (attrKey === normalizedKey) {
                    return String(attr.value ?? '');
                }
            }
        }
        return '';
    }, [editorData]);

    const serviceStatusOptions = useMemo(() => ([
        { value: 'active', label: t('cmp.device_list.service_status_active') },
        { value: 'replaced', label: t('cmp.device_list.service_status_replaced') },
        { value: 'exchanged', label: t('cmp.device_list.service_status_exchanged') },
        { value: 'repaired', label: t('cmp.device_list.service_status_repaired') },
    ]), [t]);

    const getServiceStatusMeta = (value?: string): { color?: string; label: string } | null => {
        if (!value) return null;
        const match = serviceStatusOptions.find((option) => option.value === value);
        if (match) {
            let color: string | undefined;
            if (value === 'active') color = 'green';
            if (value === 'replaced') color = 'blue';
            if (value === 'exchanged') color = 'purple';
            if (value === 'repaired') color = 'gold';
            return { color, label: match.label };
        }
        return { label: value };
    };

    const noteValue = useMemo(() => {
        const note = getEditorSpecValue('Note') || getEditorSpecValue('note');
        return note.trim();
    }, [getEditorSpecValue]);

    const toDayjs = (value: string) => {
        if (!value) return null;
        const parsed = dayjs(value);
        return parsed.isValid() ? parsed : null;
    };

    const getServiceDates = () => {
        const startRaw = getEditorSpecValue('Service Start Date') || getEditorSpecValue('service_start_date');
        const endRaw = getEditorSpecValue('Service End Date') || getEditorSpecValue('service_end_date');
        const start = toDayjs(startRaw);
        const end = toDayjs(endRaw);
        return {
            startDate: start ? start.format('YYYY-MM-DD') : '',
            endDate: end ? end.format('YYYY-MM-DD') : ''
        };
    };

    const syncServiceAction = async (deviceId: string, status: ServiceStatus, startDate: string, endDate?: string) => {
        const today = dayjs().startOf('day');
        if (!startDate || dayjs(startDate).isBefore(today, 'day')) return;

        const res = await axiosClient.get<ApiResponse<ServiceActionRecord[]>>('/cmp/service-actions', {
            params: { device_id: deviceId }
        });
        const api = res as unknown as ApiResponse<ServiceActionRecord[]>;
        const actions = Array.isArray(api.data) ? api.data : [];
        const match = actions.find((action) => action.status === status) || actions[0];

        if (match?._id) {
            await axiosClient.put(`/cmp/service-actions/${match._id}`, {
                status,
                start_date: startDate,
                end_date: endDate || undefined
            });
        } else {
            await axiosClient.post('/cmp/service-actions', {
                device_id: deviceId,
                status,
                start_date: startDate,
                end_date: endDate || undefined
            });
        }
    };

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
            newData.specifications = newData.specifications.map((spec: { _id?: string; category: string; attributes?: SpecAttribute[] }) => {
                const seenKeys = new Set<string>();
                const dedupedAttrs = (spec.attributes || []).reduce<SpecAttribute[]>((acc: SpecAttribute[], attr: SpecAttribute) => {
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

    const updateEditorSpecValue = useCallback((key: string, value: string) => {
        if (!editorData) return;
        const nextData = { ...editorData };
        if (!nextData.specifications) {
            nextData.specifications = [{ category: 'General', attributes: [] }];
        }

        const normalizedKey = key.trim().toLowerCase();
        let targetCategory = nextData.specifications.find((cat) =>
            (cat.attributes || []).some((attr) => String(attr.key || '').trim().toLowerCase() === normalizedKey)
        );

        if (!targetCategory) {
            targetCategory = nextData.specifications[0];
        }

        if (!targetCategory.attributes) {
            targetCategory.attributes = [];
        }

        const existing = targetCategory.attributes.find(
            (attr) => String(attr.key || '').trim().toLowerCase() === normalizedKey
        );

        if (existing) {
            existing.value = value;
        } else {
            targetCategory.attributes.push({
                _id: crypto.randomUUID(),
                key,
                value
            });
        }

        setEditorData(sanitizeData(nextData));
    }, [editorData, sanitizeData]);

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

    const handleBackToList = () => {
        if (hasChanges) {
            Modal.confirm({
                title: t('common.confirm', 'Confirm'),
                content: t('cmp.device_detail.unsaved_changes_warning', 'You have unsaved changes. Are you sure you want to leave?'),
                okText: t('common.leave', 'Leave'),
                okType: 'danger',
                cancelText: t('common.cancel', 'Cancel'),
                onOk: () => navigate('/admin/cmp/devices'),
            });
        } else {
            navigate('/admin/cmp/devices');
        }
    };

    const handleReset = () => {
        if (hasChanges) {
            Modal.confirm({
                title: t('common.confirm', 'Confirm'),
                content: t('cmp.device_detail.reset_confirm', 'Are you sure you want to discard all changes?'),
                okText: t('common.confirm', 'Confirm'),
                okType: 'danger',
                cancelText: t('common.cancel', 'Cancel'),
                onOk: () => fetchDevice(),
            });
        } else {
            fetchDevice();
        }
    };

    const hasChanges = useMemo(() => {
        if (!device || !editorData || !originalDevice || !originalData) return false;

        // Check if brand or category changed
        if (device.brand !== originalDevice.brand || device.category !== originalDevice.category) {
            return true;
        }
        if (device.service_status !== originalDevice.service_status) {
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
                    editorData.specifications?.forEach((cat: { category: string; attributes?: SpecAttribute[] }) => {
                        cat.attributes?.forEach((attr: SpecAttribute) => {
                            if (attr.key) {
                                flatSpecs[attr.key] = attr.value;
                            }
                        });
                    });

                    const payload = {
                        name: editorData.general_info?.Product || device.name,
                        brand: device.brand,
                        category: device.category,
                        service_status: device.service_status,
                        specs: flatSpecs,
                        raw_data: editorData
                    };

                    await axiosClient.put(`/cmp/devices/${id}`, payload);

                    const serviceStatus = device.service_status as ServiceStatus | undefined;
                    const { startDate, endDate } = getServiceDates();
                    if (serviceStatus && startDate) {
                        try {
                            await syncServiceAction(device._id, serviceStatus, startDate, endDate || undefined);
                        } catch (error) {
                            console.error('Failed to sync service action', error);
                        }
                    }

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
        <div className={`device-detail-container ${isMobile ? 'mobile' : ''}`}>
            <div className={`device-detail-header ${isMobile ? 'mobile' : 'desktop'}`}>
                <Row justify="space-between" align="middle" gutter={[16, 16]}>
                    <Col xs={24} sm={8}>
                        <Button
                            icon={<ArrowLeftOutlined />}
                            onClick={handleBackToList}
                            block={isMobile}
                        >
                            {t('cmp.device_detail.back_to_list')}
                        </Button>
                    </Col>
                    <Col xs={24} sm={16} className={`device-detail-header-actions ${isMobile ? 'mobile' : ''}`}>
                        <Space orientation={!isMobile ? 'horizontal' : 'vertical'} style={{ width: '100%', justifyContent: !isMobile ? 'flex-end' : 'stretch', gap: 8 }}>
                            <Button
                                icon={<ReloadOutlined />}
                                onClick={handleReset}
                                loading={loading}
                                block={isMobile}
                            >
                                {t('cmp.device_detail.reset')}
                            </Button>
                            <Button
                                type="primary"
                                icon={<SaveOutlined />}
                                onClick={handleSave}
                                loading={loading}
                                disabled={!hasChanges}
                                block={isMobile}
                            >
                                {t('cmp.device_detail.save_changes')}
                            </Button>
                        </Space>
                    </Col>
                </Row>
            </div>

            <Card
                title={
                    <div className="device-detail-title-wrapper">
                        {t('cmp.device_detail.edit_device')}: <span className="device-detail-title-product">{device?.name}</span>
                        {(() => {
                            const end = String(device?.specs?.end_date || device?.specs?.['End Date'] || '');
                            const days = getDaysRemaining(end);
                            if (days === null) return <Tag className="device-detail-status-tag">{t('cmp.device_list.status_unknown')}</Tag>;
                            if (days < 0) return <Tag color="red" className="device-detail-status-tag">{t('cmp.device_list.expired')}</Tag>;
                            if (days <= 90) return <Tag color="orange" className="device-detail-status-tag">{t('cmp.device_list.expiring_label')}</Tag>;
                            return <Tag color="green" className="device-detail-status-tag">{t('cmp.device_list.active_short')}</Tag>;
                        })()}
                        {(() => {
                            const meta = getServiceStatusMeta(device?.service_status);
                            if (!meta) return null;
                            return <Tag color={meta.color} className="device-detail-status-tag">{meta.label}</Tag>;
                        })()}
                    </div>
                }
                styles={{ header: { height: 'auto' } }}
            >
                <Row gutter={[24, 24]} className="device-detail-mb-24">
                    <Col xs={24} md={12}>
                        <div className="device-detail-label">{t('common.brand')}</div>
                        <BrandSelect
                            value={device?.brand}
                            onChange={(val) => setDevice((prev: DeviceRecord | null) => (prev ? { ...prev, brand: val } : prev))}
                            style={{ width: '100%' }}
                        />
                    </Col>
                    <Col xs={24} md={12}>
                        <div className="device-detail-label">{t('common.category')}</div>
                        <CategorySelect
                            value={device?.category}
                            onChange={(val) => setDevice((prev: DeviceRecord | null) => (prev ? { ...prev, category: val } : prev))}
                            style={{ width: '100%' }}
                        />
                    </Col>
                </Row>
                <Row gutter={[24, 24]} className="device-detail-mb-24">
                    <Col xs={24} md={12}>
                        <div className="device-detail-label">{t('cmp.device_detail.service_status')}</div>
                        <Select
                            allowClear
                            placeholder={t('cmp.device_detail.service_status_placeholder')}
                            value={device?.service_status}
                            onChange={(val) => setDevice((prev: DeviceRecord | null) => (prev ? { ...prev, service_status: val } : prev))}
                            options={serviceStatusOptions}
                            style={{ width: '100%' }}
                        />
                    </Col>
                </Row>
                {device?.service_status && (
                    <Row gutter={[24, 24]} className="device-detail-mb-24">
                        <Col xs={24} md={12}>
                            <div className="device-detail-label">Service Start Date</div>
                            <DatePicker
                                value={toDayjs(getEditorSpecValue('Service Start Date') || getEditorSpecValue('service_start_date'))}
                                onChange={(value) => updateEditorSpecValue('Service Start Date', value ? value.format('YYYY-MM-DD') : '')}
                                disabledDate={(current) => !!current && current.isBefore(dayjs().startOf('day'), 'day')}
                                style={{ width: '100%' }}
                            />
                        </Col>
                        <Col xs={24} md={12}>
                            <div className="device-detail-label">Service End Date</div>
                            <DatePicker
                                value={toDayjs(getEditorSpecValue('Service End Date') || getEditorSpecValue('service_end_date'))}
                                onChange={(value) => updateEditorSpecValue('Service End Date', value ? value.format('YYYY-MM-DD') : '')}
                                disabledDate={(current) => {
                                    if (!current) return false;
                                    const startValue = toDayjs(getEditorSpecValue('Service Start Date') || getEditorSpecValue('service_start_date'));
                                    const minDate = startValue || dayjs().startOf('day');
                                    return current.isBefore(minDate, 'day');
                                }}
                                style={{ width: '100%' }}
                            />
                        </Col>
                    </Row>
                )}
                <Row gutter={[24, 24]} className="device-detail-mb-24">
                    <Col xs={24}>
                        <div className="device-detail-label">{t('cmp.device_list.note')}</div>
                        <Input.TextArea
                            rows={3}
                            value={noteValue}
                            placeholder={t('cmp.manual_device.placeholders.note')}
                            onChange={(event) => updateEditorSpecValue('Note', event.target.value)}
                        />
                    </Col>
                </Row>

                <Card
                    type="inner"
                    title={t('cmp.device_detail.images')}
                    className="device-detail-mb-24"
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
                                size={isMobile ? 'small' : 'middle'}
                            >
                                {t('cmp.device_detail.upload')} ({imageList.length}/5)
                            </Button>
                        </Upload>
                    }
                >
                    {imageList.length > 0 ? (
                        <Image.PreviewGroup>
                            <div className={`device-detail-images-grid ${isMobile ? 'mobile' : 'desktop'}`}>
                                {imageList.map((img, index) => (
                                    <div key={`${img}-${index}`} className="device-detail-image-item">
                                        <Image
                                            src={getImageUrl(img)}
                                            className={`device-detail-image-preview ${isMobile ? 'mobile' : 'desktop'}`}
                                            width={isMobile ? 120 : 150}
                                            height={isMobile ? 100 : 120}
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

export default DeviceEdit;
