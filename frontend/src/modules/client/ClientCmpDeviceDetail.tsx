import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import type { CmpDevice } from '../../types/cmp';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Spinner from '../../components/ui/Spinner';
import Tag from '../../components/ui/Tag';
import Empty from '../../components/ui/Empty';
import ImagePreviewModal from '../../components/common/ImagePreviewModal';

import '../../styles/cmp-device-detail.css';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const ClientCmpDeviceDetail: React.FC = () => {
    const { t } = useTranslation();
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { notify } = useNotify();

    const [device, setDevice] = useState<CmpDevice | null>(null);
    const [loading, setLoading] = useState(false);
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [previewImage, setPreviewImage] = useState<string | null>(null);

    // Simple mobile check
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    useEffect(() => {
        if (id) {
            fetchDevice();
        }
    }, [id]);

    const fetchDevice = async () => {
        try {
            setLoading(true);
            const res = await axiosClient.get(`/cmp/devices/${id}`);
            setDevice(res.data);
        } catch (error) {
            console.error(error);
            notify('error', t('common.error'), 'Failed to fetch device details');
        } finally {
            setLoading(false);
        }
    };

    const images = useMemo(() => {
        if (!device) return [];
        const imgs: string[] = [];

        if (device.image) imgs.push(getImageUrl(device.image));
        if (device.images && Array.isArray(device.images)) {
            device.images.forEach(img => img && imgs.push(getImageUrl(img)));
        }

        return Array.from(new Set(imgs)); // unique
    }, [device]);

    useEffect(() => {
        if (images.length > 0) {
            setSelectedImage(images[0]);
        } else {
            setSelectedImage('/images/customer-logo.png');
        }
    }, [images]);

    if (loading) {
        return (
            <div className="cmp-device-detail-loading">
                <Spinner size={36} />
            </div>
        );
    }

    if (!device) {
        return (
            <Empty description="Device not found" />
        );
    }

    // Use display for general info
    const renderGeneralInfo = () => {
        const info = device.display || {};
        const priorityKeys = ['Product', 'Category', 'Price', 'Description', 'Site'];

        // Helper to find key case-insensitively
        const getValue = (targetKey: string) => {
            // Direct lookup first
            if (info[targetKey]) return info[targetKey];
            // Case insensitive
            const foundKey = Object.keys(info).find(k => k.toLowerCase() === targetKey.toLowerCase());
            return foundKey ? info[foundKey] : undefined;
        };

        return priorityKeys.map(key => {
            let val = getValue(key);

            // Fallback for Category
            if (key === 'Category' && !val) {
                val = device.category;
            }

            if (!val) return null;

            // Handle Site as Link
            let displayVal: React.ReactNode = String(val);
            if (key === 'Site' && (String(val).startsWith('http'))) {
                displayVal = <a href={String(val)} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary-color)' }}>{val}</a>;
            }

            // Don't show complex objects here
            if (typeof val === 'object') return null;

            return (
                <div key={key} className="cmp-device-detail-info-item">
                    <div className="cmp-device-detail-info-label">{key}</div>
                    <div className="cmp-device-detail-info-value">{displayVal}</div>
                </div>
            );
        });
    };

    // Render specifications from display and spec_order
    const renderSpecs = () => {
        const displayData = device.display || {};
        const specOrder = device.spec_order || Object.keys(displayData);

        // Filter out keys already shown in General Info to avoid duplication?
        // Or just show everything in 'Specifications' section.
        // Let's create a single "Specifications" card for flat data.

        // Exclude general info keys if desired, but user might want them in specs too.
        // We'll exclude 'image', 'images' if they leaked into display.

        const validKeys = specOrder.filter(key =>
            key !== 'image' &&
            key !== 'images' &&
            displayData[key] !== undefined &&
            displayData[key] !== null &&
            String(displayData[key]).trim() !== ''
        );

        if (validKeys.length === 0) return <Empty description="No specifications available" />;

        return (
            <Card title={t('client.device_detail.specifications') || "Specifications"}>
                <div className={`cmp-device-detail-specs-grid ${isMobile ? 'mobile' : ''}`}>
                    {validKeys.map((key) => (
                        <div key={key} className="cmp-device-detail-spec-item">
                            <div className="cmp-device-detail-spec-key">{key}</div>
                            <div className="cmp-device-detail-spec-value">{String(displayData[key])}</div>
                        </div>
                    ))}
                </div>
            </Card>
        );
    };

    return (
        <div className={`cmp-device-detail-container ${isMobile ? 'mobile' : ''}`}>
            {/* Header */}
            <div className="cmp-device-detail-header">
                <div className="cmp-device-detail-header-left">
                    <Button
                        variant="ghost"
                        size="small"
                        icon={<ArrowLeft size={20} />}
                        onClick={() => navigate('/client/comparison')}
                    />
                    <div>
                        <h1 className="cmp-device-detail-title">{device.name}</h1>
                        <div className="cmp-device-detail-tags">
                            {device.brand && <Tag tone="blue">{device.brand}</Tag>}
                            {device.category && <Tag tone="green">{device.category}</Tag>}
                        </div>
                    </div>
                </div>
            </div>

            <div className={`cmp-device-detail-grid ${isMobile ? 'mobile' : ''}`}>
                {/* Left Column: Image */}
                <div>
                    <Card>
                        <div
                            className="cmp-device-detail-image-wrapper"
                            onClick={() => setPreviewImage(selectedImage)}
                        >
                            <img
                                src={selectedImage || ''}
                                alt={device.name}
                                onError={(e) => { (e.target as HTMLImageElement).src = '/images/customer-logo.png'; }}
                            />
                        </div>

                        {images.length > 1 && (
                            <div className="cmp-device-detail-thumbnails">
                                {images.map((img, i) => (
                                    <div
                                        key={i}
                                        onClick={() => setSelectedImage(img)}
                                        className={`cmp-device-detail-thumbnail ${selectedImage === img ? 'is-active' : ''}`}
                                    >
                                        <img
                                            src={img}
                                            alt={`${device.name} ${i + 1}`}
                                            onError={(e) => { (e.target as HTMLImageElement).src = '/images/customer-logo.png'; }}
                                        />
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>

                    <Card title={t('client.device_detail.general_information')} className="cmp-device-detail-general-info">
                        {renderGeneralInfo()}
                    </Card>
                </div>

                {/* Right Column: Details */}
                <div>
                    {renderSpecs()}
                </div>
            </div>

            <ImagePreviewModal
                visible={!!previewImage}
                src={previewImage || ''}
                onClose={() => setPreviewImage(null)}
            />
        </div>
    );
};

export default ClientCmpDeviceDetail;
