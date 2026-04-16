import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, Pencil, Code, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import type { CmpDevice } from '../../types/cmp';
import Card from '../../components/ui/Card';
import Empty from '../../components/ui/Empty';
import Spinner from '../../components/ui/Spinner';
import ImageUploader from '../../components/common/ImageUploader';
import VisualSpecEditor from './components/VisualSpecEditor';
import JsonSpecEditor from './components/JsonSpecEditor';
import CategorySelect from './components/CategorySelect';
import BrandSelect from './components/BrandSelect';

import '../../styles/admin/srl/admin-device-detail.css';

const CmpDeviceEdit: React.FC = () => {
    const { t } = useTranslation();
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { confirm } = useConfirmPopup();
    const { notify, contextHolder } = useNotify();

    const [loading, setLoading] = useState(false);
    const [device, setDevice] = useState<CmpDevice | null>(null);


    const [displayData, setDisplayData] = useState<Record<string, any>>({});
    const [filterData, setFilterData] = useState<Record<string, any>>({});

    const [originalDisplay, setOriginalDisplay] = useState<Record<string, any>>({});
    const [originalFilter, setOriginalFilter] = useState<Record<string, any>>({});
    const [originalDevice, setOriginalDevice] = useState<CmpDevice | null>(null);

    const [activeTab, setActiveTab] = useState<'visual' | 'json'>('visual');
    const [localImages, setLocalImages] = useState<(string | File)[]>([]);

    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    const hasInitialized = useRef(false);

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

            // Sync images
            const existingImages: string[] = [];
            if (dev.images && Array.isArray(dev.images)) {
                existingImages.push(...dev.images);
            } else if (dev.image) {
                existingImages.push(dev.image);
            }
            const uniqueImages = Array.from(new Set(existingImages));
            setLocalImages(uniqueImages);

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
        if (hasInitialized.current) return;
        if (id) {
            hasInitialized.current = true;
            fetchDevice();
        }
    }, [id, fetchDevice]);

    const updateImages = (images: (string | File)[]) => {
        setLocalImages(images);
    };

    const hasImagesChanged = useMemo(() => {
        if (!originalDevice) return false;
        // Compare localImages with originalDevice.images
        const originalImgs = originalDevice.images || (originalDevice.image ? [originalDevice.image] : []);

        if (localImages.length !== originalImgs.length) return true;

        for (let i = 0; i < localImages.length; i++) {
            const img = localImages[i];
            if (img instanceof File) return true;
            if (img !== originalImgs[i]) return true;
        }
        return false;
    }, [localImages, originalDevice]);

    const hasChanges = useMemo(() => {
        if (!device || !originalDevice) return false;

        if (device.name !== originalDevice.name) return true;
        if (device.brand !== originalDevice.brand) return true;
        if (device.category !== originalDevice.category) return true;

        if (JSON.stringify(displayData) !== JSON.stringify(originalDisplay)) return true;
        if (JSON.stringify(filterData) !== JSON.stringify(originalFilter)) return true;

        return hasImagesChanged;
    }, [device, originalDevice, displayData, originalDisplay, filterData, originalFilter, hasImagesChanged]);

    const handleSave = async () => {
        if (!device) return;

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
                            formData.append('folder', 'cmp/device');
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
                    const payload = {
                        name: device.name,
                        brand: device.brand,
                        category: device.category,
                        image: finalImageUrls.length > 0 ? finalImageUrls[0] : null,
                        images: finalImageUrls,
                        display: {
                            ...displayData,
                            // Sync brand and category into display
                            ...(device.brand && { Brand: device.brand }),
                            ...(device.category && { Category: device.category }),
                        },
                        filter: filterData,
                        spec_order: [
                            // Add Brand and Category to the beginning if they exist
                            ...(device.brand ? ['Brand'] : []),
                            ...(device.category ? ['Category'] : []),
                            ...Object.keys(displayData).filter(key => key !== 'Brand' && key !== 'Category'),
                        ]
                    };

                    await axiosClient.put(`/cmp/devices/${id}`, payload);

                    notify('success', t('common.success'), t('cmp.device_detail.update_success'));
                    // Update original states
                    setOriginalDisplay(JSON.parse(JSON.stringify(displayData)));
                    setOriginalFilter(JSON.parse(JSON.stringify(filterData)));
                    setOriginalDevice(JSON.parse(JSON.stringify({ ...device, ...payload })));

                    // No need to full fetch if we update local state properly, but safer to fetch
                    fetchDevice();
                    // navigate(`/admin/cmp/devices/${id}`); 
                    setTimeout(() => {
                        navigate(`/admin/cmp/devices/${id}`);
                    }, 100);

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
                    <button type="button" className="ui-button ui-button-outline" onClick={handleBack}>
                        <ArrowLeft size={16} />
                        {t('common.cancel')}
                    </button>

                    <div className={`device-detail-header-actions ${isMobile ? 'mobile' : ''}`}>
                        <div className="device-edit-header-actions">
                            <button
                                type="button"
                                className="ui-button ui-button-outline"
                                onClick={() => fetchDevice()}
                                disabled={loading}
                            >
                                <RefreshCw size={16} />
                                {t('common.refresh')}
                            </button>
                            <button
                                type="button"
                                className="ui-button ui-button-primary"
                                onClick={handleSave}
                                disabled={loading || !hasChanges}
                            >
                                <Save size={16} />
                                {t('common.save')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <Card title={
                <div className="device-detail-title-wrapper">
                    {t('cmp.device_list.edit')}: <span className="device-detail-title-product">{displayData?.Product || device.name}</span>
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
                        enableCrop={true}
                    />
                </div>

                <div className="device-detail-mb-24" />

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
                    <Card className="json-editor-card">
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
                    </Card>
                )}

            </Card>
        </div>
    );
};

export default CmpDeviceEdit;
