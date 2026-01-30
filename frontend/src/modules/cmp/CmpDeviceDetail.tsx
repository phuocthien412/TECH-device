import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Pencil } from 'lucide-react';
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
import { detectBrandFromModel } from '../../utils/analyticsConstants';

import '../../styles/cmp-device-detail.css';
import '../../styles/admin-device-detail.css';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const CmpDeviceDetail: React.FC = () => {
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
        const raw = device.raw_data;
        const imgs: string[] = [];

        if (device.image) imgs.push(getImageUrl(device.image));
        if (raw?.image) imgs.push(getImageUrl(raw.image));
        if (raw?.images && Array.isArray(raw.images)) {
            raw.images.forEach(img => img && imgs.push(getImageUrl(img)));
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

    // Attempt to render general info dynamically
    const renderGeneralInfo = () => {
        const info = device.raw_data?.general_info || {};
        const priorityKeys = ['Product', 'Category', 'Type', 'Price', 'Description', 'Site'];

        // Helper to find key case-insensitively with fallback
        const getValue = (targetKey: string) => {
            // 1. Check general_info
            let val = info[targetKey];
            if (val) return val;

            // 2. Case-insensitive in general_info
            let foundKey = Object.keys(info).find(k => k.toLowerCase() === targetKey.toLowerCase());
            if (foundKey) return info[foundKey];

            // 3. Check raw_data root (e.g. Type might be here)
            if (device.raw_data && device.raw_data[targetKey]) return device.raw_data[targetKey];

            // 4. Case-insensitive in raw_data root
            if (device.raw_data) {
                foundKey = Object.keys(device.raw_data).find(k => k.toLowerCase() === targetKey.toLowerCase());
                if (foundKey) return device.raw_data[foundKey];
            }

            return undefined;
        };

        return priorityKeys.map(key => {
            let val = getValue(key);

            // Fallback for Category if not in general_info (it's usually top-level)
            if (key === 'Category' && !val) {
                val = device.category;
            }

            if (!val) return null;

            // Handle Site as Link
            let displayVal: React.ReactNode = String(val);
            if (key === 'Site' && (String(val).startsWith('http'))) {
                displayVal = <a href={String(val)} target="_blank" rel="noopener noreferrer" className="cmp-device-detail-site-link">{val}</a>;
            }

            return (
                <div key={key} className="cmp-device-detail-info-item">
                    <div className="cmp-device-detail-info-label">{key}</div>
                    <div className="cmp-device-detail-info-value">{displayVal}</div>
                </div>
            );
        });
    };

    // Attempt to render specifications dynamically if structured
    const renderSpecs = () => {
        const specs = device.raw_data?.specifications;
        if (Array.isArray(specs)) {
            return specs.map((cat: any, idx: number) => {
                const rows = (cat.attributes || []).map((attr: any) => ({
                    label: attr.key,
                    value: attr.value
                }));

                return (
                    <Card key={idx} title={cat.category || `Section ${idx + 1}`} className="device-detail-card cmp-device-detail-section-card">
                        <div className="device-detail-spec-list">
                            {rows.map((row: any, rIdx: number) => (
                                <div key={`${idx}-${rIdx}`} className="device-detail-spec-row">
                                    <div className="device-detail-spec-label">{row.label}</div>
                                    <div className="device-detail-spec-value">{row.value}</div>
                                </div>
                            ))}
                        </div>
                    </Card>
                );
            });
        }

        // Fallback or other structure
        return (
            <Card title="Raw Data" className="device-detail-card">
                <pre className="cmp-device-detail-raw-data">
                    {JSON.stringify(device.raw_data, null, 2)}
                </pre>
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
                        onClick={() => navigate('/admin/cmp/devices')}
                    />
                    <div>
                        <h1 className="cmp-device-detail-title">{device.name}</h1>
                        <div className="cmp-device-detail-tags">
                            {device.brand && (
                                <Tag tone="blue">
                                    {detectBrandFromModel(device.brand) || device.brand}
                                </Tag>
                            )}
                            {device.category && <Tag tone="green">{device.category}</Tag>}
                        </div>
                    </div>
                </div>
                {/* Actions */}
                <div>
                    <Button
                        variant="primary"
                        size="medium"
                        icon={<Pencil size={18} />}
                        onClick={() => navigate(`/admin/cmp/devices/${id}/edit`)}
                    />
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

export default CmpDeviceDetail;
