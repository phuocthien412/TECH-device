import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import type { TFunction } from 'i18next';
import { useSrlDevice, useUpdateSrlDevice, useSyncServiceActions, useDeleteServiceActionsByDevice } from '../../../../hooks/useSrlDevices';
import { useImageUpload } from '../../../../hooks/useImageUpload';
import type { DeviceRecord, DeviceRawData, SpecAttribute, ServiceStatus } from '../../../../types/device';
import { useConfirmPopup } from '../../../../components/common/ConfirmPopup';
import { useNotify } from '../../../../hooks/useNotify';

export const useDeviceEditData = (id: string | undefined, t: TFunction) => {
    const navigate = useNavigate();
    const { confirm } = useConfirmPopup();
    const { notify } = useNotify();
    const hasInitialized = useRef(false);

    const { data: rawDevice, isLoading: isDeviceLoading } = useSrlDevice(id);
    const { mutateAsync: updateDevice } = useUpdateSrlDevice();
    const { mutateAsync: syncServiceActionMutate } = useSyncServiceActions();
    const { mutateAsync: deleteServiceActions } = useDeleteServiceActionsByDevice();
    const { uploadImage } = useImageUpload();

    const [localLoading, setLoading] = useState(false);
    const [device, setDevice] = useState<DeviceRecord | null>(null);
    const [editorData, setEditorData] = useState<DeviceRawData | null>(null);
    const [originalData, setOriginalData] = useState<DeviceRawData | null>(null);
    const [originalDevice, setOriginalDevice] = useState<DeviceRecord | null>(null);
    const [localImages, setLocalImages] = useState<(string | File)[]>([]);
    
    const loading = localLoading || isDeviceLoading;

    // --- Helpers ---
    const generateUUID = () => {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
        return `uuid-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    };

    const toDayjs = (value: string | undefined) => {
        if (!value) return null;
        const parsed = dayjs(value);
        return parsed.isValid() ? parsed : null;
    };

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

    const getServiceDates = useCallback(() => {
        const startRaw = getEditorSpecValue('Service Start Date') || getEditorSpecValue('service_start_date');
        const endRaw = getEditorSpecValue('Service End Date') || getEditorSpecValue('service_end_date');
        const start = toDayjs(startRaw);
        const end = toDayjs(endRaw);
        return {
            startDate: start ? start.format('YYYY-MM-DD') : '',
            startDateObj: start,
            endDate: end ? end.format('YYYY-MM-DD') : '',
            endDateObj: end,
        };
    }, [getEditorSpecValue]);

    const sanitizeData = useCallback((data: DeviceRawData | null): DeviceRawData | null => {
        if (!data) return data;
        const newData = { ...data };
        const seenIds = new Set<string>();

        const ensureUnique = (uid?: string) => {
            if (!uid || seenIds.has(uid)) return generateUUID();
            seenIds.add(uid);
            return uid;
        };

        if (newData.specifications) {
            newData.specifications = newData.specifications.map((spec: { category: string; attributes?: SpecAttribute[]; _id?: string }) => {
                const seenKeys = new Set<string>();
                const dedupedAttrs = (spec.attributes || []).reduce((acc: SpecAttribute[], attr: SpecAttribute) => {
                    const normKey = String(attr.key || '').trim().toLowerCase();
                    if (!normKey || !seenKeys.has(normKey)) {
                        if (normKey) seenKeys.add(normKey);
                        acc.push({ ...attr, _id: ensureUnique(attr._id) });
                    }
                    return acc;
                }, []);
                return { ...spec, _id: ensureUnique(spec._id), attributes: dedupedAttrs };
            });
        }
        return newData;
    }, []);

    const updateEditorSpecValue = useCallback((key: string, value: string) => {
        if (!editorData) return;
        const nextData = { ...editorData };
        if (!nextData.specifications) nextData.specifications = [{ category: 'General', attributes: [] }];

        const normalizedKey = key.trim().toLowerCase();
        let targetCategory = nextData.specifications.find((cat: { category: string; attributes?: SpecAttribute[]; _id?: string }) =>
            (cat.attributes || []).some((attr: SpecAttribute) => String(attr.key || '').trim().toLowerCase() === normalizedKey),
        );

        if (!targetCategory) targetCategory = nextData.specifications[0];
        if (!targetCategory.attributes) targetCategory.attributes = [];

        const existing = targetCategory.attributes.find(
            (attr: SpecAttribute) => String(attr.key || '').trim().toLowerCase() === normalizedKey,
        );

        if (existing) {
            existing.value = value;
        } else {
            targetCategory.attributes.push({ _id: generateUUID(), key, value });
        }

        setEditorData(sanitizeData(nextData));
    }, [editorData, sanitizeData]);

    const initializeEditor = useCallback((dev: DeviceRecord) => {
        setDevice(dev);
        const displayData = dev.display || {};
        const specOrder = dev.spec_order || Object.keys(displayData);

        const attributes: SpecAttribute[] = specOrder.map(key => ({
            key: key,
            value: String(displayData[key] ?? '')
        }));

        Object.keys(displayData).forEach(key => {
            if (!specOrder.includes(key)) {
                attributes.push({ key, value: String(displayData[key]) });
            }
        });

        const initialData: DeviceRawData = {
            general_info: { Product: dev.name },
            specifications: [{ category: 'Specifications', attributes }],
            images: (dev.images && dev.images.length > 0) ? dev.images : (dev.image ? [dev.image] : []),
            image: dev.image,
        };

        if (initialData.image && !initialData.images) {
            initialData.images = [initialData.image];
        }

        const sanitized = sanitizeData(initialData);
        setEditorData(sanitized);
        setOriginalData(JSON.parse(JSON.stringify(sanitized)));
        setOriginalDevice(JSON.parse(JSON.stringify(dev)));

        const initialImages: string[] = [];
        if (sanitized?.images && Array.isArray(sanitized.images)) {
            initialImages.push(...sanitized.images.filter((img: string | null) => !!img));
        } else if (sanitized?.image) {
            initialImages.push(sanitized.image);
        }
        setLocalImages(initialImages);
    }, [sanitizeData]);

    useEffect(() => {
        if (!rawDevice || hasInitialized.current) return;
        hasInitialized.current = true;
        initializeEditor(rawDevice);
    }, [rawDevice, initializeEditor]);

    const hasImagesChanged = useMemo(() => {
        if (!originalData) return false;
        const originalImages = originalData.images || (originalData.image ? [originalData.image] : []);
        if (localImages.length !== originalImages.length) return true;
        for (let i = 0; i < localImages.length; i++) {
            const img = localImages[i];
            if (img instanceof File) return true;
            if (img !== originalImages[i]) return true;
        }
        return false;
    }, [localImages, originalData]);

    const hasChanges = useMemo(() => {
        if (!device || !editorData || !originalDevice || !originalData) return false;
        if (device.brand !== originalDevice.brand || device.category !== originalDevice.category) return true;
        if (device.service_status !== originalDevice.service_status) return true;
        if (JSON.stringify(editorData) !== JSON.stringify(originalData)) return true;
        return hasImagesChanged;
    }, [device, editorData, originalDevice, originalData, hasImagesChanged]);

    const handleDataChange = useCallback((newData: DeviceRawData) => {
        setEditorData(sanitizeData(newData));
    }, [sanitizeData]);

    const updateImages = useCallback((images: (string | File)[]) => {
        setLocalImages(images);
    }, []);

    const handleSave = async () => {
        if (!id || !device || !editorData) return;

        confirm({
            title: t('common.confirm', 'Confirm'),
            content: t('cmp.device_detail.save_confirm', 'Are you sure you want to save these changes?'),
            onConfirm: async () => {
                try {
                    setLoading(true);

                    // Upload images
                    const finalImageUrls: string[] = [];
                    for (const img of localImages) {
                        if (img instanceof File) {
                            try {
                                const url = await uploadImage(img, 'srl/device');
                                if (url) finalImageUrls.push(url);
                            } catch {
                                notify('error', t('common.error'), t('cmp.device_detail.upload_failed'));
                                setLoading(false);
                                return;
                            }
                        } else {
                            finalImageUrls.push(img);
                        }
                    }

                    const uniqueImages = Array.from(new Set(finalImageUrls));
                    const updatedRawData = { ...editorData };
                    updatedRawData.images = uniqueImages;
                    if (uniqueImages.length > 0) updatedRawData.image = uniqueImages[0];
                    else delete updatedRawData.image;

                    const flatSpecs: Record<string, string> = {};
                    const specOrder: string[] = [];

                    editorData.specifications?.forEach((cat: { category: string; attributes?: SpecAttribute[]; _id?: string }) => {
                        cat.attributes?.forEach((attr: SpecAttribute) => {
                            if (attr.key) {
                                flatSpecs[attr.key] = attr.value;
                                specOrder.push(attr.key);
                            }
                        });
                    });

                    const payload = {
                        name: editorData.general_info?.Product || device.name,
                        brand: device.brand,
                        category: device.category,
                        service_status: device.service_status,
                        display: {
                            ...flatSpecs,
                            ...(device.brand && { Brand: device.brand }),
                            ...(device.category && { Category: device.category }),
                        },
                        spec_order: [
                            ...(device.brand ? ['Brand'] : []),
                            ...(device.category ? ['Category'] : []),
                            ...specOrder.filter(key => key !== 'Brand' && key !== 'Category'),
                        ],
                        images: uniqueImages,
                    };

                    await updateDevice({ id, payload });

                    const serviceStatus = device.service_status as ServiceStatus | undefined;
                    const { startDate, endDate } = getServiceDates();

                    if (serviceStatus === 'normal') {
                        try {
                            await deleteServiceActions(device._id);
                        } catch { }
                    } else if (serviceStatus && startDate) {
                        try {
                            await syncServiceActionMutate({
                                deviceId: device._id,
                                status: serviceStatus,
                                startDate,
                                endDate: endDate || undefined
                            });
                        } catch { }
                    }

                    notify('success', t('common.success'), t('cmp.device_detail.update_success'));
                    setTimeout(() => { navigate(`/admin/srl/devices/${id}`); }, 100);
                } catch (error) {
                    console.error('Update error:', error);
                    notify('error', t('common.error'), t('cmp.device_detail.update_failed'));
                } finally {
                    setLoading(false);
                }
            },
        });
    };

    const handleBackToList = () => {
        if (hasChanges) {
            confirm({
                title: t('common.confirm', 'Confirm'),
                content: t('cmp.device_detail.unsaved_changes_warning', 'You have unsaved changes. Are you sure you want to leave?'),
                okType: 'danger',
                onConfirm: () => navigate('/admin/srl/devices'),
            });
        } else {
            navigate('/admin/srl/devices');
        }
    };

    const handleReset = () => {
        if (hasChanges) {
            confirm({
                title: t('common.confirm', 'Confirm'),
                content: t('cmp.device_detail.reset_confirm', 'Are you sure you want to discard all changes?'),
                okType: 'danger',
                onConfirm: () => { if (originalDevice) initializeEditor(originalDevice); },
            });
        } else {
            if (originalDevice) initializeEditor(originalDevice);
        }
    };

    const noteValue = (getEditorSpecValue('Note') || getEditorSpecValue('note')).trim();

    return {
        device,
        setDevice,
        editorData,
        loading,
        hasChanges,
        localImages,
        noteValue,
        getServiceDates,
        updateEditorSpecValue,
        handleDataChange,
        updateImages,
        handleSave,
        handleBackToList,
        handleReset,
    };
};
