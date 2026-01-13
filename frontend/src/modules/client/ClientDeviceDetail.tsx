import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Download, X } from 'lucide-react';
import { useParams, useNavigate } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import '../../styles/admin-device-detail.css';
import type { ApiResponse, ClientDevice } from '../../types/client';
import Card from '../../components/ui/Card';
import Tag from '../../components/ui/Tag';
import Button from '../../components/ui/Button';
import Spinner from '../../components/ui/Spinner';
import Empty from '../../components/ui/Empty';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { useNotify } from '../../hooks/useNotify';
import ImagePreviewModal from '../../components/common/ImagePreviewModal';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

type XlsxModule = typeof import('xlsx');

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

const loadXlsx = async (): Promise<XlsxModule> => {
    return await import('xlsx');
};

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const ClientDeviceDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [device, setDevice] = useState<ClientDevice | null>(null);
    const [primaryImageIndex, setPrimaryImageIndex] = useState(0);
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const { t } = useTranslation();
    const screens = useBreakpoints();
    const isMobile = !screens.md;
    const { confirm } = useConfirmPopup();
    const { notify, contextHolder } = useNotify();

    useEffect(() => {
        const fetchDevice = async () => {
            try {
                setLoading(true);
                const response = await axiosClient.get<ApiResponse<ClientDevice>>(`/cmp/devices/${id}`);
                setDevice((response as unknown as ApiResponse<ClientDevice>).data);
                setPrimaryImageIndex(0);
            } catch (error) {
                console.error('Failed to fetch device:', error);
            } finally {
                setLoading(false);
            }
        };

        if (id) {
            fetchDevice();
        }
    }, [id]);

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

    const getSpec = (keys: string | string[]): string => {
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

    const parseDateSafe = (value: string): Date | null => {
        if (!value) return null;
        const parsed = new Date(value);
        if (!Number.isNaN(parsed.getTime())) return parsed;

        const parts = value.split(/[/-]/).map((p) => Number(p));
        if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
            const [a, b, c] = parts;
            const day = a > 12 ? a : b;
            const month = a > 12 ? b : a;
            const year = c;
            const parsedFallback = new Date(Date.UTC(year, month - 1, day));
            if (!Number.isNaN(parsedFallback.getTime())) return parsedFallback;
        }

        return null;
    };

    const getDaysRemaining = (endDateValue: string): number | null => {
        if (!endDateValue) return null;
        const end = parseDateSafe(endDateValue);
        if (!end) return null;
        const today = new Date();
        const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
        const diffMs = end.getTime() - todayUTC;
        return Math.floor(diffMs / (1000 * 60 * 60 * 24));
    };

    const getStatusLabel = (): string => {
        const end = getSpec(['End Date', 'end_date']);
        const days = getDaysRemaining(end);
        if (days === null) return t('cmp.device_list.status_unknown');
        if (days < 0) return t('cmp.device_list.expired');
        if (days <= 90) return t('cmp.device_list.expiring_label');
        return t('cmp.device_list.active_short');
    };

    const getStatusTone = (): React.ComponentProps<typeof Tag>['tone'] => {
        const end = getSpec(['End Date', 'end_date']);
        const days = getDaysRemaining(end);
        if (days === null) return 'neutral';
        if (days < 0) return 'red';
        if (days <= 90) return 'orange';
        return 'green';
    };

    const getServiceStatusLabel = (): string => {
        const raw = device?.service_status || getSpec(['Service Status', 'service_status']);
        if (!raw) return '';
        switch (raw) {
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

    const getServiceStatusTone = (status: string): React.ComponentProps<typeof Tag>['tone'] => {
        switch (status) {
            case 'active': return 'green';
            case 'replaced': return 'blue';
            case 'exchanged': return 'purple';
            case 'repaired': return 'orange';
            default: return 'neutral';
        }
    };

    const exportToExcel = async () => {
        if (!device) return;

        confirm({
            title: t('common.confirm', 'Confirm'),
            content: t('client.device_detail.export_confirm', 'Export this device to Excel?'),
            onConfirm: async () => {
                try {
                    const XLSX = await loadXlsx();
                    const headers = [
                        'Contract ID', 'Deal Name', 'End User', 'SI', 'SI PIC', 'SI Email', 'SI Phone',
                        'Distributor', 'Product Model', 'Brand', 'Category', 'Serial Number', 'Quantity',
                        'Service Level Agreement', 'Maintenance Year', 'SLA', 'Start Date', 'End Date',
                        'Status', 'Service Status', 'Note'
                    ];

                    const row = [
                        getSpec(['Contract ID', 'contract_id']),
                        getSpec(['Deal Name', 'deal_name']),
                        getSpec(['End User', 'end_user', 'ENDUSER']),
                        getSpec(['SI', 'si']),
                        getSpec(['SI PIC', 'si_pic']),
                        getSpec(['SI Email', 'si_email']),
                        getSpec(['SI Phone', 'si_phone']),
                        getSpec(['Distributor', 'distributor']),
                        getSpec(['Product Model', 'product_model']) || device.name,
                        device.brand || getSpec(['Brand', 'brand']),
                        device.category || getSpec(['Category', 'category']),
                        getSpec(['Serial Number', 'serial_number']),
                        getSpec(['Quantity', 'quantity']),
                        getSpec(['Service Level Agreement', 'service_level_agreement']),
                        getSpec(['Maintenance Year', 'maintenance_year', 'Year']),
                        getSpec(['SLA', 'sla']),
                        formatDateValue(getSpec(['Start Date', 'start_date'])),
                        formatDateValue(getSpec(['End Date', 'end_date'])),
                        getStatusLabel(),
                        getServiceStatusLabel() || 'active',
                        getSpec(['Note', 'note'])
                    ];

                    const overviewSheet = XLSX.utils.aoa_to_sheet([headers, row]);
                    const workbook = XLSX.utils.book_new();
                    XLSX.utils.book_append_sheet(workbook, overviewSheet, 'Overview');
                    const fileSafeName = (getSpec('contract_id') || device.name || 'device').replace(/[^a-zA-Z0-9\s]/g, '_');
                    XLSX.writeFile(workbook, `${fileSafeName}_contract.xlsx`);
                    notify('success', t('common.success'), t('client.device_detail.export_success'));
                } catch (error) {
                    console.error('Export failed:', error);
                    notify('error', t('common.error'), t('client.device_detail.export_failed'));
                }
            },
        });
    };

    const renderSpecs = () => {
        if (!device) return null;

        const specs = device.specs || {};
        const statusLabel = getStatusLabel();
        const serviceStatusLabel = getServiceStatusLabel();

        const buildRows = (entries: Array<{ key: string; value: string }>) => (
            <div className="device-detail-spec-list">
                {entries.map((item, idx) => (
                    <div key={`${item.key}-${idx}`} className="device-detail-spec-row">
                        <div className="device-detail-spec-label">{item.key}</div>
                        <div className="device-detail-spec-value">{item.value}</div>
                    </div>
                ))}
            </div>
        );

        if (device.raw_data?.specifications) {
            return device.raw_data.specifications.map((cat, index) => {
                const entries = cat.attributes.map((attr) => {
                    const keyText = String(attr.key || '');
                    const normalizedKey = keyText.trim().toLowerCase();
                    if (normalizedKey === 'status') {
                        return { key: keyText, value: statusLabel };
                    }
                    if (normalizedKey === 'service status' || normalizedKey === 'service_status') {
                        return { key: keyText, value: serviceStatusLabel || String(attr.value) };
                    }
                    return { key: keyText, value: String(attr.value) };
                });

                if (index === 0 && serviceStatusLabel && !cat.attributes.some((attr) => {
                    const normalizedKey = String(attr.key || '').trim().toLowerCase();
                    return normalizedKey === 'service status' || normalizedKey === 'service_status';
                })) {
                    entries.push({ key: 'Service Status', value: serviceStatusLabel });
                }

                return (
                    <Card
                        key={index}
                        title={cat.category}
                        className="device-detail-card"
                    >
                        {buildRows(entries)}
                    </Card>
                );
            });
        }

        const entries = Object.entries(specs).map(([key, value]) => {
            const normalizedKey = key.trim().toLowerCase();
            if (normalizedKey === 'status') {
                return { key, value: statusLabel };
            }
            if (normalizedKey === 'service status' || normalizedKey === 'service_status') {
                return { key, value: serviceStatusLabel || String(value) };
            }
            return { key, value: String(value) };
        });

        if (serviceStatusLabel && !Object.keys(specs).some((key) => {
            const normalizedKey = key.trim().toLowerCase();
            return normalizedKey === 'service status' || normalizedKey === 'service_status';
        })) {
            entries.push({ key: 'Service Status', value: serviceStatusLabel });
        }

        return (
            <Card
                title={t('client.device_detail.specifications')}
                className="device-detail-card"
            >
                {buildRows(entries)}
            </Card>
        );
    };

    const images = useMemo(() => {
        if (!device) return [];
        const list: string[] = [];
        if (device.raw_data?.images && Array.isArray(device.raw_data.images)) {
            device.raw_data.images.forEach((img: string) => {
                if (img) list.push(getImageUrl(img));
            });
        } else if (device.raw_data?.image) {
            list.push(getImageUrl(device.raw_data.image));
        } else if (device.image) {
            list.push(getImageUrl(device.image));
        }
        return Array.from(new Set(list));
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
                <Empty description={t('client.shared.device_not_found')} />
            </div>
        );
    }

    return (
        <div className={`device-detail-container ${isMobile ? 'mobile' : ''} ${isMobile ? 'is-mobile' : ''}`}>
            {contextHolder}

            {/* Breadcrumb section reused with minimal styling or inherited */}
            <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: '#64748b' }}>
                <span style={{ cursor: 'pointer', fontWeight: 500 }} onClick={() => navigate('/client/dashboard')}>
                    {t('client.layout.home')}
                </span>
                <span>/</span>
                <span style={{ cursor: 'pointer', fontWeight: 500 }} onClick={() => navigate('/client/products')}>
                    {t('client.layout.menu_products')}
                </span>
                <span>/</span>
                <span style={{ color: '#0f172a', fontWeight: 600 }}>
                    {device?.name || 'Product Details'}
                </span>
            </div>

            <div className={`device-detail-header ${isMobile ? 'mobile' : ''}`}>
                <div className={`device-detail-header-content ${isMobile ? 'mobile' : ''}`}>
                    <div className="device-detail-title-wrapper">
                        <h2 className="device-detail-title">{device.name}</h2>
                    </div>
                    <div className={`device-detail-header-actions ${isMobile ? 'mobile' : ''}`}>


                        <Button
                            variant="primary"
                            icon={<Download size={16} />}
                            onClick={exportToExcel}
                        >
                            {screens.sm ? t('client.device_detail.export_excel') : t('client.device_detail.export')}
                        </Button>
                    </div>
                </div>
            </div>

            <div className="device-detail-grid">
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
                                onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    target.src = '/images/customer-logo.png';
                                }}
                            />
                        </div>

                        {images.length > 1 && (
                            <div className={`device-detail-images-grid ${isMobile ? 'mobile' : 'desktop'}`}>
                                {images.map((img, idx) => (
                                    <div
                                        key={idx}
                                        className={`device-detail-image-item ${primaryImageIndex === idx ? 'is-active' : ''}`}
                                        onClick={() => setPrimaryImageIndex(idx)}
                                    >
                                        <img src={img} alt="Thumbnail" />
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="device-detail-tags">
                            {device.brand && <Tag tone="blue">{device.brand}</Tag>}
                            {device.category && <Tag tone="green">{device.category}</Tag>}
                            <Tag tone={getStatusTone()}>{getStatusLabel()}</Tag>
                        </div>
                    </Card>
                </div>

                <div className="device-detail-right">
                    <Card title={t('client.device_detail.product_overview')} className="device-detail-card">
                        <div className={`device-detail-info-grid ${isMobile ? 'single' : 'double'}`}>
                            <div className="device-detail-info-item">
                                <div className="device-detail-info-label">{t('client.device_detail.name')}</div>
                                <div className="device-detail-info-value">{device.name}</div>
                            </div>
                            {device.brand && (
                                <div className="device-detail-info-item">
                                    <div className="device-detail-info-label">{t('client.device_detail.brand')}</div>
                                    <div className="device-detail-info-value">{device.brand}</div>
                                </div>
                            )}
                            {device.category && (
                                <div className="device-detail-info-item">
                                    <div className="device-detail-info-label">{t('client.device_detail.category')}</div>
                                    <div className="device-detail-info-value">{device.category}</div>
                                </div>
                            )}
                            <div className="device-detail-info-item">
                                <div className="device-detail-info-label">{t('client.device_detail.created_at')}</div>
                                <div className="device-detail-info-value">
                                    {device.created_at
                                        ? new Date(device.created_at).toISOString().slice(0, 10)
                                        : t('common.na')}
                                </div>
                            </div>
                            <div className="device-detail-info-item">
                                <div className="device-detail-info-label">{t('client.device_detail.updated_at')}</div>
                                <div className="device-detail-info-value">
                                    {device.updated_at
                                        ? new Date(device.updated_at).toISOString().slice(0, 10)
                                        : t('common.na')}
                                </div>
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

export default ClientDeviceDetail;
