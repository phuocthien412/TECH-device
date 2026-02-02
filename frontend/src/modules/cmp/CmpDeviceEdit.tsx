import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, Pencil, Code, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import type { CmpDevice } from '../../types/cmp';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Empty from '../../components/ui/Empty';
import Spinner from '../../components/ui/Spinner';
import ImageUploader from '../../components/common/ImageUploader';
import VisualSpecEditor from './components/VisualSpecEditor';
import JsonSpecEditor from './components/JsonSpecEditor';
import CategorySelect from './components/CategorySelect';
import BrandSelect from './components/BrandSelect';

import '../../styles/admin-device-detail.css';

const CmpDeviceEdit: React.FC = () => {
    const { t } = useTranslation();
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { confirm } = useConfirmPopup();
    const { notify, contextHolder } = useNotify();

    const [loading, setLoading] = useState(false);
    const [device, setDevice] = useState<CmpDevice | null>(null);

    // Editor state
    const [editorData, setEditorData] = useState<any | null>(null); // raw_data structure
    const [displayData, setDisplayData] = useState<Record<string, any>>({});
    const [filterData, setFilterData] = useState<Record<string, any>>({});

    const [originalData, setOriginalData] = useState<any | null>(null); // raw_data
    const [originalDisplay, setOriginalDisplay] = useState<Record<string, any>>({});
    const [originalFilter, setOriginalFilter] = useState<Record<string, any>>({});
    const [originalDevice, setOriginalDevice] = useState<CmpDevice | null>(null);

    const [activeTab, setActiveTab] = useState<'visual' | 'json'>('visual');
    const [localImages, setLocalImages] = useState<(string | File)[]>([]);

    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const fetchDevice = useCallback(async () => {
        if (!id) return;
        try {
            setLoading(true);
            const res = await axiosClient.get(`/cmp/devices/${id}`);
            const dev = res.data as CmpDevice;
            setDevice(dev);

            // Prepare raw_data for editor
            const initialData = dev.raw_data || {};
            if (!initialData.specifications) {
                initialData.specifications = [];
            }

            // Sync images
            const existingImages: string[] = [];
            if (initialData.images && Array.isArray(initialData.images)) {
                existingImages.push(...initialData.images);
            } else if (initialData.image) {
                existingImages.push(initialData.image);
            } else if (dev.image) {
                existingImages.push(dev.image);
            }
            const uniqueImages = Array.from(new Set(existingImages));
            setLocalImages(uniqueImages);
            initialData.images = uniqueImages;

            setEditorData(JSON.parse(JSON.stringify(initialData)));
            setOriginalData(JSON.parse(JSON.stringify(initialData)));

            const initialDisplay = dev.display || {};
            setDisplayData(JSON.parse(JSON.stringify(initialDisplay)));
            setOriginalDisplay(JSON.parse(JSON.stringify(initialDisplay)));

            const initialFilter = dev.filter || {};
            setFilterData(JSON.parse(JSON.stringify(initialFilter)));
            setOriginalFilter(JSON.parse(JSON.stringify(initialFilter)));

            setOriginalDevice(JSON.parse(JSON.stringify(dev)));

        } catch (error) {
            console.error(error);
            notify('error', t('common.error'), t('cmp.device_list.fetch_failed'));
        } finally {
            setLoading(false);
        }
    }, [id, t, notify]);

    useEffect(() => {
        if (id) fetchDevice();
    }, [id, fetchDevice]);

    const updateImages = (images: (string | File)[]) => {
        setLocalImages(images);
    };

    const hasImagesChanged = useMemo(() => {
        if (!originalData) return false;
        const originalImgs = originalData.images || (originalData.image ? [originalData.image] : []);

        if (localImages.length !== originalImgs.length) return true;

        for (let i = 0; i < localImages.length; i++) {
            const img = localImages[i];
            if (img instanceof File) return true;
            if (img !== originalImgs[i]) return true;
        }
        return false;
    }, [localImages, originalData]);

    const hasChanges = useMemo(() => {
        if (!device || !originalDevice || !editorData || !originalData) return false;

        if (device.name !== originalDevice.name) return true;
        if (device.brand !== originalDevice.brand) return true;
        if (device.category !== originalDevice.category) return true;

        const editorJson = JSON.stringify({ ...editorData, images: [] });
        const originalJson = JSON.stringify({ ...originalData, images: [] });
        if (editorJson !== originalJson) return true;

        if (JSON.stringify(displayData) !== JSON.stringify(originalDisplay)) return true;
        if (JSON.stringify(filterData) !== JSON.stringify(originalFilter)) return true;

        return hasImagesChanged;
    }, [device, originalDevice, editorData, originalData, displayData, originalDisplay, filterData, originalFilter, hasImagesChanged]);

    const handleSave = async () => {
        if (!device || !editorData) return;

        confirm({
            title: t('common.confirm'),
            content: t('cmp.device_detail.save_changes') + '?',
            onConfirm: async () => {
                try {
                    setLoading(true);

                    // 1. Upload images
                    const finalImageUrls: string[] = [];
                    for (const img of localImages) {
                        if (img instanceof File) {
                            const formData = new FormData();
                            formData.append('file', img);
                            try {
                                const response = await axiosClient.post('/uploads/images', formData, {
                                    headers: { 'Content-Type': 'multipart/form-data' },
                                });
                                const data = response.data as any;
                                if (data?.url) finalImageUrls.push(data.url);
                                else if (data?.data?.url) finalImageUrls.push(data.data.url);
                            } catch (uploadErr) {
                                console.error('Image upload failed', uploadErr);
                                notify('error', t('common.error'), 'Image upload failed');
                                setLoading(false);
                                return;
                            }
                        } else {
                            finalImageUrls.push(img);
                        }
                    }

                    // 2. Prepare payload
                    const updatedRawData = { ...editorData };
                    updatedRawData.images = finalImageUrls;
                    if (finalImageUrls.length > 0) {
                        updatedRawData.image = finalImageUrls[0];
                    } else {
                        delete updatedRawData.image;
                    }

                    // Legacy specs flattening (optional if we rely on display)
                    const flatSpecs: Record<string, string> = {};
                    if (updatedRawData.specifications && Array.isArray(updatedRawData.specifications)) {
                        updatedRawData.specifications.forEach((cat: any) => {
                            if (cat.attributes && Array.isArray(cat.attributes)) {
                                cat.attributes.forEach((attr: any) => {
                                    if (attr.key) flatSpecs[attr.key] = String(attr.value || '');
                                });
                            }
                        });
                    }

                    const payload = {
                        name: device.name,
                        brand: device.brand,
                        category: device.category,
                        image: finalImageUrls.length > 0 ? finalImageUrls[0] : null,
                        specs: flatSpecs,
                        raw_data: updatedRawData, // Saving legacy structure
                        display: displayData,     // Saving new structure
                        filter: filterData        // Saving new structure
                    };

                    await axiosClient.put(`/cmp/devices/${id}`, payload);

                    notify('success', t('common.success'), 'Device updated successfully');
                    fetchDevice();
                    navigate(`/admin/cmp/devices/${id}`);

                } catch (error) {
                    console.error('Update failed', error);
                    notify('error', t('common.error'), 'Failed to update device');
                } finally {
                    setLoading(false);
                }
            }
        });
    };

    const handleBack = () => {
        if (hasChanges) {
            confirm({
                title: t('common.confirm'),
                content: t('common.unsaved_changes'),
                okType: 'danger',
                onConfirm: () => navigate(`/admin/cmp/devices/${id}`)
            });
        } else {
            navigate(`/admin/cmp/devices/${id}`);
        }
    };

    if (loading && !device) {
        return (
            <div className="device-detail-loading">
                <Spinner size={36} />
            </div>
        );
    }

    if (!device) return <Empty description="Device not found" />;

    return (
        <div className={`device-detail-container ${isMobile ? 'mobile' : ''}`}>
            {contextHolder}

            <div className={`device-detail-header ${isMobile ? 'mobile' : 'desktop'}`}>
                <div className={`device-detail-header-content ${isMobile ? 'mobile' : ''}`}>
                    <Button
                        variant="ghost"
                        icon={<ArrowLeft size={16} />}
                        onClick={handleBack}
                    >
                        {t('common.cancel')}
                    </Button>

                    <div className="device-edit-header-actions">
                        <Button
                            variant="outline"
                            icon={<RefreshCw size={16} />}
                            onClick={() => fetchDevice()}
                            disabled={loading}
                        >
                            {t('common.refresh')}
                        </Button>
                        <Button
                            variant="primary"
                            icon={<Save size={16} />}
                            onClick={handleSave}
                            disabled={loading || !hasChanges}
                        >
                            {t('common.save')}
                        </Button>
                    </div>
                </div>
            </div>

            <Card title={
                <div className="device-edit-title-wrapper">
                    <Pencil size={18} />
                    <span>{t('cmp.device_list.edit')} {displayData?.Product || device.name}</span>
                </div>
            }>
                <div className="device-edit-grid device-detail-mb-24">
                    <div className="device-edit-field">
                        <div className="device-detail-label">{t('cmp.device_list.device_name')}</div>
                        <input
                            className="device-edit-input"
                            value={displayData?.Product || ''}
                            onChange={(e) => {
                                const newVal = e.target.value;
                                setDisplayData(prev => ({ ...prev, Product: newVal }));
                                // Optional: Update device.name locally for immediate UI feedback in title if needed
                                // setDevice(prev => ({ ...prev, name: newVal } as CmpDevice)); 
                            }}
                            placeholder="Device Name (Product)"
                        />
                    </div>
                </div>

                <div className="device-edit-grid device-detail-mb-24">
                    <div className="device-edit-field">
                        <div className="device-detail-label">{t('common.brand')}</div>
                        <BrandSelect
                            value={device.brand}
                            onChange={(val) => setDevice({ ...device, brand: val })}
                            className="device-edit-select-full"
                        />
                    </div>
                    <div className="device-edit-field">
                        <div className="device-detail-label">{t('common.category')}</div>
                        <CategorySelect
                            value={device.category}
                            onChange={(val) => setDevice({ ...device, category: val })}
                            className="device-edit-select-full"
                        />
                    </div>
                </div>

                <div className="device-detail-mb-24">
                    <ImageUploader
                        title={t('cmp.device_detail.images')}
                        value={localImages}
                        onChange={updateImages}
                        maxCount={5}
                        variant="card"
                    />
                </div>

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
                        <VisualSpecEditor
                            data={{
                                general_info: displayData || {},
                                specifications: []
                            }}
                            onChange={(newData: any) => {
                                if (newData.general_info) {
                                    setDisplayData(newData.general_info);
                                }
                            }}
                            mode="flat"
                        />
                    ) : (
                        <JsonSpecEditor
                            data={{
                                display: displayData || {},
                                filter: filterData || {}
                            }}
                            onChange={(newData: any) => {
                                // Decompose and update states
                                if (newData.display) setDisplayData(newData.display);
                                if (newData.filter) setFilterData(newData.filter);
                            }}
                        />
                    )}
                </div>

            </Card>
        </div>
    );
};

export default CmpDeviceEdit;
