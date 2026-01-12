import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, Pencil, Code, RefreshCw, UploadCloud, Trash2 } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import VisualSpecEditor from './components/VisualSpecEditor';
import JsonSpecEditor from './components/JsonSpecEditor';
import CategorySelect from './components/CategorySelect';
import BrandSelect from './components/BrandSelect';
import Select from '../../components/ui/Select';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import type { DeviceRecord, DeviceRawData, ApiResponse, SpecAttribute, ServiceActionRecord, ServiceStatus } from '../../types/device';
import Card from '../../components/ui/Card';
import Tag from '../../components/ui/Tag';
import Empty from '../../components/ui/Empty';
import Spinner from '../../components/ui/Spinner';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { useNotify } from '../../hooks/useNotify';
import '../../styles/admin-device-detail.css';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

type Breakpoints = {
    sm: boolean;
    md: boolean;
};

const useBreakpoints = (): Breakpoints => {
    const [state, setState] = useState<Breakpoints>({
        sm: false,
        md: false,
    });

    useEffect(() => {
        const smQuery = window.matchMedia('(min-width: 576px)');
        const mdQuery = window.matchMedia('(min-width: 768px)');

        const update = () => {
            setState({
                sm: smQuery.matches,
                md: mdQuery.matches,
            });
        };

        update();

        smQuery.addEventListener?.('change', update);
        mdQuery.addEventListener?.('change', update);

        return () => {
            smQuery.removeEventListener?.('change', update);
            mdQuery.removeEventListener?.('change', update);
        };
    }, []);

    return state;
};

const DeviceEdit: React.FC = () => {
    const { t } = useTranslation();
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { confirm, confirmDelete } = useConfirmPopup();
    const { notify, contextHolder } = useNotify();
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [device, setDevice] = useState<DeviceRecord | null>(null);
    const [editorData, setEditorData] = useState<DeviceRawData | null>(null);
    const [originalData, setOriginalData] = useState<DeviceRawData | null>(null);
    const [originalDevice, setOriginalDevice] = useState<DeviceRecord | null>(null);
    const [activeTab, setActiveTab] = useState<'visual' | 'json'>('visual');
    const screens = useBreakpoints();
    const isMobile = !screens.md;
    const fileInputRef = useRef<HTMLInputElement | null>(null);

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

    const getServiceStatusMeta = (value?: string): { tone?: React.ComponentProps<typeof Tag>['tone']; label: string } | null => {
        if (!value) return null;
        const match = serviceStatusOptions.find((option) => option.value === value);
        if (match) {
            let tone: React.ComponentProps<typeof Tag>['tone'] = 'neutral';
            if (value === 'active') tone = 'green';
            if (value === 'replaced') tone = 'blue';
            if (value === 'exchanged') tone = 'purple';
            if (value === 'repaired') tone = 'orange';
            return { tone, label: match.label };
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
            endDate: end ? end.format('YYYY-MM-DD') : '',
        };
    };

    const syncServiceAction = async (deviceId: string, status: ServiceStatus, startDate: string, endDate?: string) => {
        const today = dayjs().startOf('day');
        if (!startDate || dayjs(startDate).isBefore(today, 'day')) return;

        const res = await axiosClient.get<ApiResponse<ServiceActionRecord[]>>('/cmp/service-actions', {
            params: { device_id: deviceId },
        });
        const api = res as unknown as ApiResponse<ServiceActionRecord[]>;
        const actions = Array.isArray(api.data) ? api.data : [];
        const match = actions.find((action) => action.status === status) || actions[0];

        if (match?._id) {
            await axiosClient.put(`/cmp/service-actions/${match._id}`, {
                status,
                start_date: startDate,
                end_date: endDate || undefined,
            });
        } else {
            await axiosClient.post('/cmp/service-actions', {
                device_id: deviceId,
                status,
                start_date: startDate,
                end_date: endDate || undefined,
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
                        _id: ensureUnique(attr._id),
                    });
                    return acc;
                }, []);

                return {
                    ...spec,
                    _id: ensureUnique(spec._id),
                    attributes: dedupedAttrs,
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
            (cat.attributes || []).some((attr) => String(attr.key || '').trim().toLowerCase() === normalizedKey),
        );

        if (!targetCategory) {
            targetCategory = nextData.specifications[0];
        }

        if (!targetCategory.attributes) {
            targetCategory.attributes = [];
        }

        const existing = targetCategory.attributes.find(
            (attr) => String(attr.key || '').trim().toLowerCase() === normalizedKey,
        );

        if (existing) {
            existing.value = value;
        } else {
            targetCategory.attributes.push({
                _id: crypto.randomUUID(),
                key,
                value,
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

            let initialData: DeviceRawData | undefined = dev.raw_data;

            if (!initialData || (!initialData.general_info && !initialData.specifications)) {
                const specEntries = Object.entries(dev.specs || {});
                const attributes: SpecAttribute[] = specEntries.map(([key, value]) => ({
                    key,
                    value: String(value ?? ''),
                }));

                initialData = {
                    ...initialData,
                    general_info: {
                        Product: dev.name,
                    },
                    specifications: [
                        {
                            category: 'General',
                            attributes,
                        },
                    ],
                };
            }

            if (initialData?.image && !initialData.images) {
                initialData.images = [initialData.image];
            }

            const sanitized = sanitizeData(initialData);
            setEditorData(sanitized);
            setOriginalData(JSON.parse(JSON.stringify(sanitized)));
            setOriginalDevice(JSON.parse(JSON.stringify(dev)));
        } catch (error) {
            console.error('Failed to fetch device details', error);
            notify('error', t('common.error'), t('cmp.device_detail.fetch_failed'));
        } finally {
            setLoading(false);
        }
    }, [id, sanitizeData, t, notify]);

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

    const handleImageUpload = async (files: FileList | null) => {
        if (!files || !files.length) return;
        if (imageList.length >= 5) {
            notify('warning', t('common.warning', 'Warning'), t('cmp.device_detail.max_images_warning'));
            return;
        }
        setUploading(true);
        const pending = Array.from(files);
        const maxSlots = Math.max(0, 5 - imageList.length);
        const toUpload = pending.slice(0, maxSlots);

        try {
            const nextImages = [...imageList];
            for (const file of toUpload) {
                const formData = new FormData();
                formData.append('file', file);
                const response = await axiosClient.post('/uploads/images', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });
                const data = response as { data?: { url?: string } };
                const url = data?.data?.url;
                if (url) {
                    nextImages.push(url);
                } else {
                    notify('error', t('common.error'), 'Invalid response from upload');
                }
            }
            updateImages(nextImages);
            if (toUpload.length > 0) {
                notify('success', t('common.success'), t('cmp.device_detail.upload_success'));
            }
        } catch (error) {
            console.error('Failed to upload image', error);
            notify('error', t('common.error'), t('cmp.device_detail.upload_failed'));
        } finally {
            setUploading(false);
        }
    };

    const handleRemoveImage = (target: string) => {
        const filtered = imageList.filter((img) => img !== target);
        updateImages(filtered);
    };

    const confirmRemoveImage = (target: string) => {
        confirmDelete({
            title: t('common.confirm', 'Confirm'),
            content: t('cmp.device_detail.remove_image_confirm', 'Remove this image?'),
            onConfirm: () => handleRemoveImage(target),
        });
    };

    const handleBackToList = () => {
        if (hasChanges) {
            confirm({
                title: t('common.confirm', 'Confirm'),
                content: t('cmp.device_detail.unsaved_changes_warning', 'You have unsaved changes. Are you sure you want to leave?'),
                okType: 'danger',
                onConfirm: () => navigate('/admin/cmp/devices'),
            });
        } else {
            navigate('/admin/cmp/devices');
        }
    };

    const handleReset = () => {
        if (hasChanges) {
            confirm({
                title: t('common.confirm', 'Confirm'),
                content: t('cmp.device_detail.reset_confirm', 'Are you sure you want to discard all changes?'),
                okType: 'danger',
                onConfirm: () => fetchDevice(),
            });
        } else {
            fetchDevice();
        }
    };

    const hasChanges = useMemo(() => {
        if (!device || !editorData || !originalDevice || !originalData) return false;

        if (device.brand !== originalDevice.brand || device.category !== originalDevice.category) {
            return true;
        }
        if (device.service_status !== originalDevice.service_status) {
            return true;
        }

        return JSON.stringify(editorData) !== JSON.stringify(originalData);
    }, [device, editorData, originalDevice, originalData]);

    const handleSave = async () => {
        if (!device || !editorData) return;

        confirm({
            title: t('common.confirm', 'Confirm'),
            content: t('cmp.device_detail.save_confirm', 'Are you sure you want to save these changes?'),
            onConfirm: async () => {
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
                        raw_data: editorData,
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

                    notify('success', t('common.success'), t('cmp.device_detail.update_success'));
                    navigate('/admin/cmp/devices');
                } catch (error) {
                    console.error('Failed to update device', error);
                    notify('error', t('common.error'), t('cmp.device_detail.update_failed'));
                } finally {
                    setLoading(false);
                }
            },
        });
    };

    if (loading && !device) {
        return (
            <div className="device-detail-loading">
                <Spinner size={36} label={t('common.loading', 'Loading')} />
            </div>
        );
    }

    if (!device) return <Empty description={t('cmp.device_detail.not_found')} />;

    const todayValue = dayjs().format('YYYY-MM-DD');
    const startDateValue = toDayjs(getEditorSpecValue('Service Start Date') || getEditorSpecValue('service_start_date'));
    const endDateValue = toDayjs(getEditorSpecValue('Service End Date') || getEditorSpecValue('service_end_date'));

    return (
        <div className={`device-detail-container ${isMobile ? 'mobile' : ''}`}>
            {contextHolder}
            <div className={`device-detail-header ${isMobile ? 'mobile' : 'desktop'}`}>
                <div className={`device-detail-header-content ${isMobile ? 'mobile' : ''}`}>
                    <button type="button" className="ui-button ui-button-outline" onClick={handleBackToList}>
                        <ArrowLeft size={16} />
                        {t('cmp.device_detail.back_to_list')}
                    </button>
                    <div className={`device-detail-header-actions ${isMobile ? 'mobile' : ''}`}>
                        <div className="device-edit-header-actions">
                            <button
                                type="button"
                                className="ui-button ui-button-outline"
                                onClick={handleReset}
                                disabled={loading}
                            >
                                <RefreshCw size={16} />
                                {t('cmp.device_detail.reset')}
                            </button>
                            <button
                                type="button"
                                className="ui-button ui-button-primary"
                                onClick={handleSave}
                                disabled={loading || !hasChanges}
                            >
                                <Save size={16} />
                                {t('cmp.device_detail.save_changes')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <Card
                title={
                    <div className="device-detail-title-wrapper">
                        {t('cmp.device_detail.edit_device')}: <span className="device-detail-title-product">{device?.name}</span>
                        {(() => {
                            const end = String(device?.specs?.end_date || device?.specs?.['End Date'] || '');
                            const days = getDaysRemaining(end);
                            if (days === null) return <Tag className="device-detail-status-tag">{t('cmp.device_list.status_unknown')}</Tag>;
                            if (days < 0) return <Tag tone="red" className="device-detail-status-tag">{t('cmp.device_list.expired')}</Tag>;
                            if (days <= 90) return <Tag tone="orange" className="device-detail-status-tag">{t('cmp.device_list.expiring_label')}</Tag>;
                            return <Tag tone="green" className="device-detail-status-tag">{t('cmp.device_list.active_short')}</Tag>;
                        })()}
                        {(() => {
                            const meta = getServiceStatusMeta(device?.service_status);
                            if (!meta) return null;
                            return <Tag tone={meta.tone} className="device-detail-status-tag">{meta.label}</Tag>;
                        })()}
                    </div>
                }
            >
                <div className="device-edit-grid device-detail-mb-24">
                    <div className="device-edit-field">
                        <div className="device-detail-label">{t('common.brand')}</div>
                        <BrandSelect
                            value={device?.brand}
                            onChange={(val) => setDevice((prev: DeviceRecord | null) => (prev ? { ...prev, brand: val } : prev))}
                            style={{ width: '100%' }}
                        />
                    </div>
                    <div className="device-edit-field">
                        <div className="device-detail-label">{t('common.category')}</div>
                        <CategorySelect
                            value={device?.category}
                            onChange={(val) => setDevice((prev: DeviceRecord | null) => (prev ? { ...prev, category: val } : prev))}
                            style={{ width: '100%' }}
                        />
                    </div>
                </div>

                <div className="device-edit-grid device-detail-mb-24">
                    <div className="device-edit-field">
                        <div className="device-detail-label">{t('cmp.device_detail.service_status')}</div>
                        <Select
                            placeholder={t('cmp.device_detail.service_status_placeholder')}
                            value={device?.service_status || ''}
                            onChange={(val) =>
                                setDevice((prev: DeviceRecord | null) =>
                                    prev ? { ...prev, service_status: (val || undefined) as ServiceStatus | undefined } : prev
                                )
                            }
                            options={serviceStatusOptions}
                            allowClear
                        />
                    </div>
                </div>

                {device?.service_status && (
                    <div className="device-edit-grid device-detail-mb-24">
                        <div className="device-edit-field">
                            <div className="device-detail-label">Service Start Date</div>
                            <input
                                type="date"
                                className="device-edit-input"
                                value={startDateValue ? startDateValue.format('YYYY-MM-DD') : ''}
                                min={todayValue}
                                onChange={(event) => updateEditorSpecValue('Service Start Date', event.target.value)}
                            />
                        </div>
                        <div className="device-edit-field">
                            <div className="device-detail-label">Service End Date</div>
                            <input
                                type="date"
                                className="device-edit-input"
                                value={endDateValue ? endDateValue.format('YYYY-MM-DD') : ''}
                                min={(startDateValue || dayjs()).format('YYYY-MM-DD')}
                                onChange={(event) => updateEditorSpecValue('Service End Date', event.target.value)}
                            />
                        </div>
                    </div>
                )}

                <div className="device-detail-mb-24">
                    <div className="device-detail-label">{t('cmp.device_list.note')}</div>
                    <textarea
                        rows={3}
                        className="device-edit-textarea"
                        value={noteValue}
                        placeholder={t('cmp.manual_device.placeholders.note')}
                        onChange={(event) => updateEditorSpecValue('Note', event.target.value)}
                    />
                </div>

                <Card
                    title={t('cmp.device_detail.images')}
                    className="device-detail-mb-24"
                    extra={
                        <div className="device-edit-upload">
                            <input
                                ref={fileInputRef}
                                type="file"
                                multiple
                                accept="image/*"
                                className="device-edit-file"
                                onChange={(event) => {
                                    handleImageUpload(event.target.files);
                                    event.currentTarget.value = '';
                                }}
                                disabled={uploading || imageList.length >= 5}
                            />
                            <button
                                type="button"
                                className="ui-button ui-button-outline"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={uploading || imageList.length >= 5}
                                title={imageList.length >= 5 ? t('cmp.device_detail.max_images_warning') : t('cmp.device_detail.upload')}
                            >
                                <UploadCloud size={16} />
                                {t('cmp.device_detail.upload')} ({imageList.length}/5)
                            </button>
                        </div>
                    }
                >
                    {imageList.length > 0 ? (
                        <div className={`device-detail-images-grid ${isMobile ? 'mobile' : 'desktop'}`}>
                            {imageList.map((img, index) => (
                                <div key={`${img}-${index}`} className="device-edit-image-item">
                                    <img
                                        src={getImageUrl(img)}
                                        className={`device-detail-image-preview ${isMobile ? 'mobile' : 'desktop'}`}
                                        onError={(e) => {
                                            const target = e.target as HTMLImageElement;
                                            if (target.src !== window.location.origin + '/images/customer-logo.png') {
                                                target.src = '/images/customer-logo.png';
                                            }
                                        }}
                                        alt="Device"
                                    />
                                    <button
                                        type="button"
                                        className="ui-button ui-button-ghost ui-button-danger"
                                        onClick={() => confirmRemoveImage(img)}
                                    >
                                        <Trash2 size={14} />
                                        {t('cmp.device_detail.remove')}
                                    </button>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="device-edit-empty-image">
                            <img
                                src="/images/customer-logo.png"
                                width={120}
                                alt="Placeholder"
                            />
                        </div>
                    )}
                </Card>

                <div className="device-edit-tabs">
                    <button
                        type="button"
                        className={`device-edit-tab ${activeTab === 'visual' ? 'is-active' : ''}`}
                        onClick={() => setActiveTab('visual')}
                    >
                        <Pencil size={16} />
                        {t('cmp.device_detail.visual_editor')}
                    </button>
                    <button
                        type="button"
                        className={`device-edit-tab ${activeTab === 'json' ? 'is-active' : ''}`}
                        onClick={() => setActiveTab('json')}
                    >
                        <Code size={16} />
                        {t('cmp.device_detail.json_editor')}
                    </button>
                </div>
                <div className="device-edit-tab-panel">
                    {activeTab === 'visual' ? (
                        <VisualSpecEditor data={editorData || {}} onChange={handleDataChange} />
                    ) : (
                        <JsonSpecEditor data={editorData || {}} onChange={handleDataChange} />
                    )}
                </div>
            </Card>
        </div>
    );
};

export default DeviceEdit;
