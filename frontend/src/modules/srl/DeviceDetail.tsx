import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Edit2 } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import type { ApiResponse, DeviceRecord } from '../../types/device';
import Card from '../../components/ui/Card';
import Tag from '../../components/ui/Tag';
import Empty from '../../components/ui/Empty';
import Spinner from '../../components/ui/Spinner';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import '../../styles/admin-device-detail.css';
import ImagePreviewModal from '../../components/common/ImagePreviewModal';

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

const DeviceDetail: React.FC = () => {
    const { t } = useTranslation();
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { confirm } = useConfirmPopup();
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
        if (id) fetchDevice();
    }, [id]);

    const parseDateSafe = (value: string): Date | null => {
        if (!value) return null;
        const iso = new Date(value);
        if (!Number.isNaN(iso.getTime())) return iso;

        const parts = value.split(/[/-]/).map((p) => Number(p));
        if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
            const [a, b, c] = parts;
            const day = a > 12 ? a : b;
            const month = a > 12 ? b : a;
            const year = c;
            const parsed = new Date(Date.UTC(year, month - 1, day));
            if (!Number.isNaN(parsed.getTime())) return parsed;
        }

        return null;
    };

    const getDaysRemaining = (endDateValue?: string): number | null => {
        if (!endDateValue) return null;
        const parsed = parseDateSafe(endDateValue);
        if (!parsed) return null;
        const today = new Date();
        const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
        const diffMs = parsed.getTime() - todayUTC;
        return Math.floor(diffMs / (1000 * 60 * 60 * 24));
    };

    const formatDateValue = (value: string): string => {
        if (!value) return '';
        if (!Number.isNaN(Number(value))) {
            const serial = Number(value);
            const excelEpoch = Date.UTC(1899, 11, 30);
            const date = new Date(excelEpoch + serial * 24 * 60 * 60 * 1000);
            if (!Number.isNaN(date.getTime())) {
                return date.toISOString().slice(0, 10);
            }
        }

        const parsed = new Date(value);
        if (!Number.isNaN(parsed.getTime())) {
            return parsed.toISOString().slice(0, 10);
        }
        return value;
    };

    const getSpec = (keys: string | string[]) => {
        if (!device?.specs) return '';
        const list = Array.isArray(keys) ? keys : [keys];
        for (const key of list) {
            const val = (device.specs as Record<string, unknown>)[key];
            if (val !== undefined && val !== null) {
                if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') return String(val);
                if (Array.isArray(val)) return val.join(', ');
                return String(val);
            }
        }
        return '';
    };

    const endDate = getSpec(['End Date', 'end_date']);
    const daysRemaining = getDaysRemaining(endDate);

    const getStatusTone = () => {
        if (!endDate) return 'neutral';
        if (daysRemaining === null) return 'neutral';
        if (daysRemaining < 0) return 'red';
        if (daysRemaining <= 90) return 'orange';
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

        const specs = device.specs || {};
        const statusLabel = getStatusLabel();
        const serviceStatusLabel = getServiceStatusLabel();
        type SpecRow = { label: string; value: string };

        if (device.raw_data?.specifications) {
            return device.raw_data.specifications.map((cat: any, idx: number) => {
                const rows: SpecRow[] = (cat.attributes || []).map((attr: any) => {
                    const keyText = String(attr.key || '');
                    const normalizedKey = keyText.trim().toLowerCase();
                    if (normalizedKey === 'status') {
                        return { label: keyText, value: statusLabel };
                    }
                    if (normalizedKey === 'service status' || normalizedKey === 'service_status') {
                        return { label: keyText, value: serviceStatusLabel || String(attr.value) };
                    }
                    return { label: keyText, value: String(attr.value) };
                });

                if (
                    idx === 0 &&
                    serviceStatusLabel &&
                    !cat.attributes?.some((attr: any) => {
                        const normalizedKey = String(attr.key || '').trim().toLowerCase();
                        return normalizedKey === 'service status' || normalizedKey === 'service_status';
                    })
                ) {
                    rows.push({ label: 'Service Status', value: serviceStatusLabel });
                }

                return (
                    <Card key={idx} title={cat.category} className="device-detail-card">
                        <div className="device-detail-spec-list">
                            {rows.map((row, rowIdx) => (
                                <div key={`${row.label}-${rowIdx}`} className="device-detail-spec-row">
                                    <div className="device-detail-spec-label">{row.label}</div>
                                    <div className="device-detail-spec-value">{row.value}</div>
                                </div>
                            ))}
                        </div>
                    </Card>
                );
            });
        }

        if (!device.specs) return null;

        const rows: SpecRow[] = Object.entries(specs).map(([key, val]) => {
            const normalizedKey = key.trim().toLowerCase();
            if (normalizedKey === 'status') {
                return { label: key, value: statusLabel };
            }
            if (normalizedKey === 'service status' || normalizedKey === 'service_status') {
                return { label: key, value: serviceStatusLabel || String(val) };
            }
            return { label: key, value: String(val) };
        });

        if (
            serviceStatusLabel &&
            !Object.keys(specs).some((key) => {
                const normalizedKey = key.trim().toLowerCase();
                return normalizedKey === 'service status' || normalizedKey === 'service_status';
            })
        ) {
            rows.push({ label: 'Service Status', value: serviceStatusLabel });
        }

        return (
            <Card title={t('client.device_detail.specifications')} className="device-detail-card">
                <div className="device-detail-spec-list">
                    {rows.map((row) => (
                        <div key={row.label} className="device-detail-spec-row">
                            <div className="device-detail-spec-label">{row.label}</div>
                            <div className="device-detail-spec-value">{row.value}</div>
                        </div>
                    ))}
                </div>
            </Card>
        );
    };

    const images = useMemo(() => {
        const output: string[] = [];
        if (device?.raw_data?.images && Array.isArray(device.raw_data.images)) {
            device.raw_data.images.forEach((img) => img && output.push(getImageUrl(img)));
        } else if (device?.raw_data?.image) {
            output.push(getImageUrl(device.raw_data.image));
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
                </div>

                <div className="device-detail-right">
                    <Card title={t('client.device_detail.general_information')} className="device-detail-card">
                        <div className={`device-detail-info-grid ${isMobile ? 'single' : 'double'}`}>
                            <div className="device-detail-info-item">
                                <div className="device-detail-info-label">{t('common.brand')}</div>
                                <div className="device-detail-info-value">{device.brand}</div>
                            </div>
                            <div className="device-detail-info-item">
                                <div className="device-detail-info-label">{t('common.category')}</div>
                                <div className="device-detail-info-value">{device.category}</div>
                            </div>
                            <div className="device-detail-info-item">
                                <div className="device-detail-info-label">Serial Number</div>
                                <div className="device-detail-info-value">{getSpec(['Serial Number', 'serial_number'])}</div>
                            </div>
                            <div className="device-detail-info-item">
                                <div className="device-detail-info-label">SLA</div>
                                <div className="device-detail-info-value">
                                    {getSpec(['SLA', 'sla', 'Service Level Agreement', 'service_level_agreement'])}
                                </div>
                            </div>
                            <div className="device-detail-info-item">
                                <div className="device-detail-info-label">Start Date</div>
                                <div className="device-detail-info-value">
                                    {formatDateValue(getSpec(['Start Date', 'start_date'])) || '-'}
                                </div>
                            </div>
                            <div className="device-detail-info-item">
                                <div className="device-detail-info-label">End Date</div>
                                <div className="device-detail-info-value">
                                    {formatDateValue(getSpec(['End Date', 'end_date'])) || '-'}
                                </div>
                            </div>
                            <div className="device-detail-info-item span-2">
                                <div className="device-detail-info-label">Note</div>
                                <div className="device-detail-info-value">{getSpec(['Note', 'note']) || '-'}</div>
                            </div>
                        </div>
                    </Card>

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
