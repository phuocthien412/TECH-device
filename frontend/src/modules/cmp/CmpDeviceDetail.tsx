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
import { usePermissions } from '../../hooks/usePermissions';
import { useAppStore } from '../../store/useAppStore';

import '../../styles/admin-device-detail.css';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const CmpDeviceDetail: React.FC = () => {
    const { t } = useTranslation();
    const { user } = useAppStore();
    const { hasPermission } = usePermissions(user?.role || null);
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
                const responseData = (res as any).data;
                if (responseData && typeof responseData === 'object' && 'data' in responseData && !('name' in responseData)) {
                    setDevice(responseData.data);
                } else {
                    setDevice(responseData);
                }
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
                <Empty description="Device not found" />
            </div>
        );
    }

    const renderGeneralInfo = () => {
        const info = device.display || {};
        const priorityKeys = ['Product', 'Category', 'Part Number', 'Type', 'Price', 'Description', 'Site'];

        const getValue = (targetKey: string) => {
            let val = (info as Record<string, unknown>)[targetKey];
            if (val !== undefined && val !== null) return val;

            const infoObj = info as Record<string, unknown>;
            const foundKey = Object.keys(infoObj).find(k => k.toLowerCase() === targetKey.toLowerCase());
            return foundKey ? infoObj[foundKey] : undefined;
        };

        return priorityKeys.map(key => {
            let val = getValue(key);

            if (key === 'Category' && !val) {
                val = device.category;
            }

            if (key === 'Part Number' && !val) {
                val = device.part_number;
            }

            if (key === 'Description' && !val) {
                val = device.description;
            }

            if (val === undefined || val === null || val === '') return null;

            let displayVal: React.ReactNode = String(val);
            if (key === 'Site' && (String(val).startsWith('http'))) {
                displayVal = (
                    <a
                        href={String(val)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cmp-device-detail-site-link"
                    >
                        {String(val)}
                    </a>
                );
            }

            return (
                <div key={key} className="device-detail-info-item">
                    <div className="device-detail-info-label">{key}</div>
                    <div className="device-detail-info-value" style={{ whiteSpace: 'pre-wrap' }}>{displayVal}</div>
                </div>
            );
        });
    };

    const renderSpecs = () => {
        const display = device.display as Record<string, unknown> | undefined;
        const order = Array.isArray(device.spec_order) ? device.spec_order : undefined;

        if (display && Object.keys(display).length > 0) {
            const keys = order && order.length > 0 ? order : Object.keys(display);
            const rows = keys
                .filter((k) => k !== 'Product')
                .map((key) => {
                    const val = display[key];
                    const strVal = String(val ?? '');
                    const displayValue = (!val || strVal.trim() === '' || strVal === 'null' || strVal === 'undefined') ? 'N/A' : strVal;

                    return {
                        label: key,
                        value: displayValue,
                    };
                });

            return (
                <Card title={t('client.device_detail.specifications')} className="device-detail-card">
                    <div className="device-detail-spec-list">
                        {rows.map((row, idx) => (
                            <div key={`${row.label}-${idx}`} className="device-detail-spec-row">
                                <div className="device-detail-spec-label">{row.label}</div>
                                <div className="device-detail-spec-value" style={{ whiteSpace: 'pre-wrap' }}>
                                    {row.value}
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>
            );
        }

        return null; // <Empty description={t('common.no_data')} />;
    };

    return (
        <div className={`device-detail-container ${isMobile ? 'mobile' : ''} ${isMobile ? 'is-mobile' : ''}`}>
            {contextHolder}
            {/* Breadcrumb section */}
            <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: '#64748b' }}>
                <span style={{ cursor: 'pointer', fontWeight: 500 }} onClick={() => navigate('/admin/dashboard')}>
                    {t('admin.layout.home', 'Home')}
                </span>
                <span>/</span>
                <span style={{ cursor: 'pointer', fontWeight: 500 }} onClick={() => navigate('/admin/cmp/devices')}>
                    CMP Devices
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
                            onClick={() => navigate('/admin/cmp/devices')}
                            style={{ margin: 0, padding: 0 }}
                        />
                        <h2 className="device-detail-title">{device.name}</h2>
                    </div>
                    
                    <div className={`device-detail-header-actions ${isMobile ? 'mobile' : ''}`}>
                        {hasPermission('cmp.devices.edit') && (
                            <Button
                                variant="primary"
                                size="medium"
                                icon={<Pencil size={18} />}
                                onClick={() => navigate(`/admin/cmp/devices/${id}/edit`)}
                            >
                                Edit
                            </Button>
                        )}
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
                            {device.brand && (
                                <Tag tone="blue">
                                    {detectBrandFromModel(device.brand) || device.brand}
                                </Tag>
                            )}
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

export default CmpDeviceDetail;
