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

import '../../styles/admin-device-detail.css';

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
    const { notify, contextHolder } = useNotify();

    const [device, setDevice] = useState<CmpDevice | null>(null);
    const [loading, setLoading] = useState(false);
    const [primaryImageIndex, setPrimaryImageIndex] = useState(0);
    const [previewImage, setPreviewImage] = useState<string | null>(null);

    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    useEffect(() => {
        const fetchDevice = async () => {
            try {
                setLoading(true);
                const res = await axiosClient.get(`/cmp/devices/${id}`);
                setDevice(res.data);
                setPrimaryImageIndex(0);
            } catch (error) {
                console.error(error);
                notify('error', t('common.error'), 'Failed to fetch device details');
            } finally {
                setLoading(false);
            }
        };
        if (id) fetchDevice();
    }, [id]);

    const images = useMemo(() => {
        if (!device) return [];
        const imgs: string[] = [];
        if (device.image) imgs.push(getImageUrl(device.image));
        if (device.images && Array.isArray(device.images)) {
            device.images.forEach(img => img && imgs.push(getImageUrl(img)));
        }
        return Array.from(new Set(imgs)); // unique
    }, [device]);

    const primaryImage = images.length > 0 ? images[primaryImageIndex] : null;
    useEffect(() => {
        setPrimaryImageIndex(0);
    }, [images]);

    if (loading) {
        return (
            <div className="device-detail-loading">
                {contextHolder}
                <Spinner size={36} label={t('common.loading', 'Loading')} />
            </div>
        );
    }

    if (!device) {
        return (
            <div className="device-detail-container">
                {contextHolder}
                <Empty description={t('client.shared.device_not_found') || "Device not found"} />
            </div>
        );
    }

    const renderGeneralInfo = () => {
        const info = device.display || {};
        const priorityKeys = ['Product', 'Category', 'Price', 'Description', 'Site'];

        const getValue = (targetKey: string) => {
            if (info[targetKey]) return info[targetKey];
            const foundKey = Object.keys(info).find(k => k.toLowerCase() === targetKey.toLowerCase());
            return foundKey ? info[foundKey] : undefined;
        };

        return priorityKeys.map(key => {
            let val = getValue(key);
            if (key === 'Category' && !val) {
                val = device.category;
            }
            if (!val) return null;

            let displayVal: React.ReactNode = String(val);
            if (key === 'Site' && (String(val).startsWith('http'))) {
                displayVal = <a href={String(val)} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary-color)' }}>{String(val)}</a>;
            }

            if (typeof val === 'object') return null;

            return (
                <div key={key} className="device-detail-info-item">
                    <div className="device-detail-info-label">{key}</div>
                    <div className="device-detail-info-value">{displayVal}</div>
                </div>
            );
        });
    };

    const renderSpecs = () => {
        const displayData = device.display || {};
        const specOrder = device.spec_order || Object.keys(displayData);

        const validKeys = specOrder.filter(key =>
            key !== 'image' &&
            key !== 'images' &&
            displayData[key] !== undefined &&
            displayData[key] !== null &&
            String(displayData[key]).trim() !== ''
        );

        if (validKeys.length === 0) return null;

        return (
            <Card title={t('client.device_detail.specifications') || "Specifications"} className="device-detail-card">
                <div className="device-detail-spec-list">
                    {validKeys.map((key) => (
                        <div key={key} className="device-detail-spec-row">
                            <div className="device-detail-spec-label">{key}</div>
                            <div className="device-detail-spec-value" style={{ whiteSpace: 'pre-wrap' }}>{String(displayData[key])}</div>
                        </div>
                    ))}
                </div>
            </Card>
        );
    };

    return (
        <div className={`device-detail-container ${isMobile ? 'mobile' : ''} ${isMobile ? 'is-mobile' : ''}`}>
            {contextHolder}
            {/* Breadcrumb section */}
            <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: '#64748b' }}>
                <span style={{ cursor: 'pointer', fontWeight: 500 }} onClick={() => navigate('/client/dashboard')}>
                    {t('client.layout.home')}
                </span>
                <span>/</span>
                <span style={{ cursor: 'pointer', fontWeight: 500 }} onClick={() => navigate('/client/comparison')}>
                    Comparison Profiles
                </span>
                <span>/</span>
                <span style={{ color: '#0f172a', fontWeight: 600 }}>
                    {device.name || 'Device Details'}
                </span>
            </div>

            <div className={`device-detail-header ${isMobile ? 'mobile' : ''}`}>
                <div className={`device-detail-header-content ${isMobile ? 'mobile' : ''}`}>
                    <div className="device-detail-title-wrapper" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <Button
                            variant="ghost"
                            size="small"
                            icon={<ArrowLeft size={20} />}
                            onClick={() => navigate('/client/comparison')}
                            style={{ margin: 0, padding: 0 }}
                        />
                        <h2 className="device-detail-title">{device.name}</h2>
                    </div>
                </div>
            </div>

            <div className="device-detail-grid">
                {/* Left Column: Image */}
                <div className="device-detail-left">
                    <Card className="device-detail-card device-detail-image-card">
                        <div
                            className="device-detail-primary-image"
                            onClick={() => primaryImage && setPreviewImage(primaryImage)}
                            style={{ cursor: 'pointer' }}
                        >
                            <img
                                src={primaryImage || '/images/customer-logo.png'}
                                alt={device.name}
                                onError={(e) => { (e.target as HTMLImageElement).src = '/images/customer-logo.png'; }}
                            />
                        </div>

                        {images.length > 1 && (
                            <div className={`device-detail-images-grid ${isMobile ? 'mobile' : 'desktop'}`}>
                                {images.map((img, i) => (
                                    <div
                                        key={i}
                                        onClick={() => setPrimaryImageIndex(i)}
                                        className={`device-detail-image-item ${primaryImageIndex === i ? 'is-active' : ''}`}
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

                        <div className="device-detail-tags">
                            {device.brand && <Tag tone="blue">{device.brand}</Tag>}
                            {device.category && <Tag tone="green">{device.category}</Tag>}
                        </div>
                    </Card>
                </div>

                {/* Right Column: Details */}
                <div className="device-detail-right">
                    <Card title={t('client.device_detail.product_overview') || "Product Overview"} className="device-detail-card">
                        <div className={`device-detail-info-grid ${isMobile ? 'single' : 'double'}`}>
                            {renderGeneralInfo()}
                        </div>
                    </Card>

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
