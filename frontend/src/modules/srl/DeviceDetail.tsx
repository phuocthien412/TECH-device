import React, { useEffect, useMemo, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Edit2, HelpCircle } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import type { ApiResponse, DeviceRecord } from '../../types/device';
import Card from '../../components/ui/Card';
import Tag from '../../components/ui/Tag';
import Empty from '../../components/ui/Empty';
import Spinner from '../../components/ui/Spinner';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import '../../styles/admin/srl/admin-device-detail.css';
import ImagePreviewModal from '../../components/common/ImagePreviewModal';
import DeviceDetailQuickSearch from '../../components/srl/DeviceDetailQuickSearch';
import { usePermissions } from '../../hooks/usePermissions';
import { useAppStore } from '../../store/useAppStore';
import { useBreakpoints, parseDateSafe } from './deviceList/srlDeviceHelpers';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};



const DeviceDetail: React.FC = () => {
    const { t } = useTranslation();
    const { user } = useAppStore();
    const { hasPermission } = usePermissions(user?.role || null);
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { confirm } = useConfirmPopup();
    const hasInitialized = useRef(false);
    const [loading, setLoading] = useState(false);
    const [device, setDevice] = useState<DeviceRecord | null>(null);
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const screens = useBreakpoints();
    const isMobile = !screens.md;

    const fetchDevice = async () => {
        try {
            setLoading(true);
            const response = await axiosClient.get<ApiResponse<DeviceRecord>>(`/srl/devices/${id}`);
            const apiResponse = response as unknown as ApiResponse<DeviceRecord>;
            setDevice(apiResponse.data || null);
        } catch (error) {
            console.error('Failed to fetch device:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (hasInitialized.current) return;
        if (id) {
            hasInitialized.current = true;
            fetchDevice();
        }
    }, [id]);

    const getDaysRemainingLocal = (endDateValue?: string): number | null => {
        if (!endDateValue) return null;
        const parsed = parseDateSafe(endDateValue);
        if (!parsed) return null;
        const today = new Date();
        const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
        return Math.floor((parsed.getTime() - todayUTC) / (1000 * 60 * 60 * 24));
    };

    const getSpec = (keys: string | string[]) => {
        const list = Array.isArray(keys) ? keys : [keys];
        // Check display first
        const sources = [device?.display];

        for (const source of sources) {
            if (!source) continue;
            for (const key of list) {
                const val = (source as Record<string, unknown>)[key];
                if (val !== undefined && val !== null) {
                    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') return String(val);
                    if (Array.isArray(val)) return val.join(', ');
                    return String(val);
                }
            }
        }
        return '';
    };

    const endDate = getSpec(['End Date', 'end_date']);
    const daysRemaining = getDaysRemainingLocal(endDate);

    const getStatusTone = (): React.ComponentProps<typeof Tag>['tone'] => {
        if (!endDate || daysRemaining === null) return 'neutral';
        if (daysRemaining < 0) return 'red';
        if (daysRemaining <= 30) return 'red';
        if (daysRemaining <= 90) return 'orange';
        if (daysRemaining <= 180) return 'yellow';
        return 'green';
    };

    const getStatusLabel = (): string => {
        if (!endDate) return t('cmp.device_list.status_unknown');
        if (daysRemaining === null) return t('cmp.device_list.status_unknown');
        if (daysRemaining < 0) return t('cmp.device_list.expired');
        if (daysRemaining <= 90) return t('cmp.device_list.expiring_label');
        return t('cmp.device_list.active_short');
    };

    const getServiceStatusMeta = (status?: string) => {
        if (!status) return null;
        let tone: React.ComponentProps<typeof Tag>['tone'] = 'neutral';
        let label = status;

        switch (status) {
            case 'normal':
                tone = 'green';
                label = t('cmp.device_list.service_status_normal');
                break;
            case 'active':
                tone = 'green';
                label = t('cmp.device_list.service_status_active');
                break;
            case 'replaced':
                tone = 'blue';
                label = t('cmp.device_list.service_status_replaced');
                break;
            case 'exchanged':
                tone = 'purple';
                label = t('cmp.device_list.service_status_exchanged');
                break;
            case 'repaired':
                tone = 'orange';
                label = t('cmp.device_list.service_status_repaired');
                break;
        }

        return { tone, label };
    };

    const getServiceStatusLabel = (): string => {
        const raw = device?.service_status || getSpec(['Service Status', 'service_status']);
        if (!raw) return '';
        switch (raw) {
            case 'normal':
                return t('cmp.device_list.service_status_normal');
            case 'active':
                return t('cmp.device_list.service_status_active');
            case 'replaced':
                return t('cmp.device_list.service_status_replaced');
            case 'exchanged':
                return t('cmp.device_list.service_status_exchanged');
            case 'repaired':
                return t('cmp.device_list.service_status_repaired');
            default:
                return raw;
        }
    };

    const serviceStatusMeta = getServiceStatusMeta(device?.service_status || getSpec(['Service Status', 'service_status']));

    const renderSpecs = () => {
        if (!device) return null;

        const display = device.display || {};
        const statusLabel = getStatusLabel();
        const serviceStatusLabel = getServiceStatusLabel();

        // Same ordering as ClientDeviceDetail: Object.entries(display) insertion order (no spec_order branch)
        // Consolidate redundant notes
        const noteValues: string[] = [];
        Object.entries(display).forEach(([key, value]) => {
            const lowKey = key.trim().toLowerCase();
            if (['note', 'ghi chú', 'ghi chu'].includes(lowKey) && value) {
                const valStr = String(value).trim();
                if (valStr && valStr !== '-') noteValues.push(valStr);
            }
        });
        const combinedNote = Array.from(new Set(noteValues)).join('; ');

        const entries = Object.entries(display)
            .filter(([key]) => {
                const lowKey = key.trim().toLowerCase();
                return !['note', 'ghi chú', 'ghi chu'].includes(lowKey);
            })
            .map(([key, value]) => {
                const normalizedKey = key.trim().toLowerCase();
                if (normalizedKey === 'status') {
                    return { key, value: statusLabel };
                }
                if (normalizedKey === 'service status' || normalizedKey === 'service_status') {
                    return { key, value: serviceStatusLabel || String(value) };
                }
                return { key, value: String(value) };
            });

        if (combinedNote) {
            entries.push({ key: 'Note', value: combinedNote });
        }

        if (
            serviceStatusLabel &&
            !Object.keys(display).some((key) => {
                const nk = key.trim().toLowerCase();
                return nk === 'service status' || nk === 'service_status';
            })
        ) {
            entries.push({ key: 'Service Status', value: serviceStatusLabel });
        }

        return (
            <Card title={t('client.device_detail.specifications')} className="device-detail-card">
                <div className="device-detail-spec-list">
                    {entries.map((row, idx) => {
                        const isSerial = ['serial number', 'serial_number'].includes(row.key.trim().toLowerCase());
                        const isStatus = row.key.trim().toLowerCase() === 'status';
                        return (
                            <div key={`${row.key}-${idx}`} className="device-detail-spec-row">
                                <div className="device-detail-spec-label">
                                    {row.key}
                                    {isStatus && (
                                        <div className="status-help-tooltip">
                                            <HelpCircle size={14} />
                                            <div className="tooltip-content">
                                                <div className="tooltip-title">{t('cmp.device_list.status_legend', 'Trạng thái hợp đồng')}</div>
                                                <div className="tooltip-row">
                                                    <div className="tooltip-dot" style={{ backgroundColor: '#dc2626' }}></div>
                                                    <span>{t('cmp.device_list.red_desc', 'Hết hạn hoặc sắp hết hạn (≤ 30 ngày)')}</span>
                                                </div>
                                                <div className="tooltip-row">
                                                    <div className="tooltip-dot" style={{ backgroundColor: '#d97706' }}></div>
                                                    <span>{t('cmp.device_list.orange_desc', 'Sắp đến hạn (31 - 90 ngày)')}</span>
                                                </div>
                                                <div className="tooltip-row">
                                                    <div className="tooltip-dot" style={{ backgroundColor: '#ca8a04' }}></div>
                                                    <span>{t('cmp.device_list.yellow_desc', 'Còn hạn (91 - 180 ngày)')}</span>
                                                </div>
                                                <div className="tooltip-row">
                                                    <div className="tooltip-dot" style={{ backgroundColor: '#16a34a' }}></div>
                                                    <span>{t('cmp.device_list.green_desc', 'Còn hạn dài (> 180 ngày)')}</span>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <div className="device-detail-spec-value">
                                    {isStatus ? (
                                        <Tag tone={getStatusTone()}>{row.value}</Tag>
                                    ) : isSerial ? (
                                        <span style={{
                                            fontWeight: 700,
                                            color: 'var(--ui-primary)',
                                            fontFamily: 'monospace',
                                            fontSize: '14px',
                                            background: 'rgba(var(--ui-primary-rgb), 0.1)',
                                            padding: '2px 10px',
                                            borderRadius: '4px',
                                            display: 'inline-block',
                                            letterSpacing: '0.5px',
                                        }}>
                                            {row.value}
                                        </span>
                                    ) : (
                                        row.value
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </Card>
        );
    };

    const images = useMemo(() => {
        const output: string[] = [];
        if (device?.images && device.images.length > 0) {
            output.push(...device.images.map(getImageUrl));
        } else if (device?.image) {
            output.push(getImageUrl(device.image));
        }
        return Array.from(new Set(output));
    }, [device]);

    useEffect(() => {
        setSelectedImage(images[0] || '/images/customer-logo.png');
    }, [images]);

    if (loading) {
        return (
            <div className="device-detail-loading">
                <Spinner size={36} label={t('common.loading', 'Loading')} />
            </div>
        );
    }
    if (!device) return <Empty description={t('cmp.device_detail.not_found')} />;

    return (
        <div className={`device-detail-container ${isMobile ? 'mobile' : ''}`}>
            <div className={`device-detail-header ${isMobile ? 'mobile' : 'desktop'}`}>
                <div className={`device-detail-header-content ${isMobile ? 'mobile' : ''}`}>
                    <div className="device-detail-title-wrapper">
                        <h2 className="device-detail-title">{device.name}</h2>
                    </div>
                    <div className={`device-detail-header-actions ${isMobile ? 'mobile' : ''}`}>
                        {hasPermission('devices.edit') && (
                            <button
                                type="button"
                                className="ui-button ui-button-primary"
                                onClick={() => {
                                    confirm({
                                        title: t('common.confirm', 'Confirm'),
                                        content: t('cmp.device_detail.confirm_edit', 'Edit this device?'),
                                        onConfirm: () => navigate(`/admin/srl/devices/${id}/edit`),
                                    });
                                }}
                                title={t('common.edit', 'Edit')}
                            >
                                <Edit2 size={20} />
                            </button>
                        )}
                    </div>
                </div>
            </div>

            <div className="device-detail-grid">
                <div className="device-detail-left">
                    <Card className="device-detail-card device-detail-image-card">
                        <div
                            className="device-detail-primary-image"
                            style={{ cursor: 'pointer' }}
                            onClick={() => setPreviewImage(selectedImage || '/images/customer-logo.png')}
                        >
                            <img
                                src={selectedImage || '/images/customer-logo.png'}
                                alt={device.name}
                                onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    target.src = '/images/customer-logo.png';
                                }}
                            />
                        </div>
                        {images.length > 1 && (
                            <div className={`device-detail-images-grid ${isMobile ? 'mobile' : 'desktop'}`}>
                                {images.map((img) => (
                                    <button
                                        key={img}
                                        type="button"
                                        className={`device-detail-image-item ${selectedImage === img ? 'is-active' : ''}`}
                                        onClick={() => setSelectedImage(img)}
                                    >
                                        <img src={img} alt="Device thumbnail" />
                                    </button>
                                ))}
                            </div>
                        )}
                        <div className="device-detail-tags">
                            <Tag tone={getStatusTone()}>{getStatusLabel()}</Tag>
                            {serviceStatusMeta ? (
                                <Tag tone={serviceStatusMeta.tone}>{serviceStatusMeta.label}</Tag>
                            ) : null}
                        </div>
                    </Card>

                    {device._id && (
                        <Card
                            title={t('client.device_detail.quick_search_section_title')}
                            className="device-detail-card device-detail-quick-search-card"
                        >
                            <DeviceDetailQuickSearch
                                currentDeviceId={device._id}
                                toPath={(deviceId) => `/admin/srl/devices/${deviceId}`}
                            />
                        </Card>
                    )}
                </div>

                <div className="device-detail-right">


                    {renderSpecs()}
                </div>
            </div>

            <ImagePreviewModal
                visible={!!previewImage}
                src={previewImage}
                onClose={() => setPreviewImage(null)}
            />
        </div>
    );
};


export default DeviceDetail;
