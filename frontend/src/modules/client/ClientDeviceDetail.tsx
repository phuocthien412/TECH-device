import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button, Card, Spin, Typography, Descriptions, Tag, Row, Col, Empty, Image, Space, message, Grid } from 'antd';
import { ArrowLeftOutlined, DownloadOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import "../../styles/client-device-detail.css";
import type { ApiResponse, ClientDevice } from '../../types/client';

const { Title } = Typography;

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

type XlsxModule = typeof import('xlsx');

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
    const { t } = useTranslation();
    const screens = Grid.useBreakpoint();

    useEffect(() => {
        const fetchDevice = async () => {
            try {
                setLoading(true);
                const response = await axiosClient.get<ApiResponse<ClientDevice>>(`/cmp/devices/${id}`);
                setDevice((response as unknown as ApiResponse<ClientDevice>).data);
                setPrimaryImageIndex(0); // Reset to first image when loading new device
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
        // If value is Excel serial number (e.g., 45992), convert to yyyy-mm-dd
        if (!Number.isNaN(Number(value))) {
            const serial = Number(value);
            const excelEpoch = Date.UTC(1899, 11, 30); // Excel day 1 = 1899-12-31, adjust with -1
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

    const exportToExcel = async () => {
        if (!device) return;

        try {
            const XLSX = await loadXlsx();
            const headers = [
                'Contract ID',
                'Deal Name',
                'End User',
                'SI',
                'SI PIC',
                'SI Email',
                'SI Phone',
                'Distributor',
                'Product Model',
                'Brand',
                'Category',
                'Serial Number',
                'Quantity',
                'Service Level Agreement',
                'Maintenance Year',
                'SLA',
                'Start Date',
                'End Date',
                'Status',
                'Service Status',
                'Note'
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
            message.success(t('client.device_detail.export_success'));
        } catch (error) {
            console.error('Export failed:', error);
            message.error(t('client.device_detail.export_failed'));
        }
    };
    if (loading) return <Spin size="large" className="client-device-detail-spinner" />;
    if (!device) return <Empty description={t('client.shared.device_not_found')} />;

    // Helper to render specs
    const renderSpecs = () => {
        if (!device) return null;

        const specs = device.specs || {};
        const statusLabel = getStatusLabel();
        const serviceStatusLabel = getServiceStatusLabel();

        // If we have raw_data with specifications array, use that for better grouping
        if (device.raw_data?.specifications) {
            return device.raw_data.specifications.map((cat, index) => (
                <Card
                    key={index}
                    title={cat.category}
                    className="client-device-detail-info-card"
                    size="default"
                >
                    <Descriptions
                        column={1}
                        bordered
                        size={screens.xs ? 'small' : 'middle'}
                        labelStyle={{ width: screens.xs ? '40%' : '250px', backgroundColor: '#fafafa' }}
                    >
                        {cat.attributes.map((attr, idx) => {
                            const keyText = String(attr.key || '');
                            const normalizedKey = keyText.trim().toLowerCase();
                            if (normalizedKey === 'status') {
                                return (
                                    <Descriptions.Item key={idx} label={keyText}>
                                        {statusLabel}
                                    </Descriptions.Item>
                                );
                            }
                            if (normalizedKey === 'service status' || normalizedKey === 'service_status') {
                                return (
                                    <Descriptions.Item key={idx} label={keyText}>
                                        {serviceStatusLabel || String(attr.value)}
                                    </Descriptions.Item>
                                );
                            }
                            return (
                                <Descriptions.Item key={idx} label={keyText}>
                                    {String(attr.value)}
                                </Descriptions.Item>
                            );
                        })}
                        {index === 0 && serviceStatusLabel && !cat.attributes.some((attr) => {
                            const normalizedKey = String(attr.key || '').trim().toLowerCase();
                            return normalizedKey === 'service status' || normalizedKey === 'service_status';
                        }) && (
                            <Descriptions.Item label="Service Status">
                                {serviceStatusLabel}
                            </Descriptions.Item>
                        )}
                    </Descriptions>
                </Card>
            ));
        }

        // Fallback to flat specs
        return (
            <Card
                title={t('client.device_detail.specifications')}
                className="client-device-detail-info-card"
                size="default"
            >
                <Descriptions
                    column={1}
                    bordered
                    size={screens.xs ? 'small' : 'middle'}
                    labelStyle={{ width: screens.xs ? '40%' : '250px', backgroundColor: '#fafafa' }}
                >
                    {Object.entries(specs).map(([key, value]) => {
                        const normalizedKey = key.trim().toLowerCase();
                        if (normalizedKey === 'status') {
                            return (
                                <Descriptions.Item key={key} label={key}>
                                    {statusLabel}
                                </Descriptions.Item>
                            );
                        }
                        if (normalizedKey === 'service status' || normalizedKey === 'service_status') {
                            return (
                                <Descriptions.Item key={key} label={key}>
                                    {serviceStatusLabel || String(value)}
                                </Descriptions.Item>
                            );
                        }
                        return (
                            <Descriptions.Item key={key} label={key}>
                                {String(value)}
                            </Descriptions.Item>
                        );
                    })}
                    {serviceStatusLabel && !Object.keys(specs).some((key) => {
                        const normalizedKey = key.trim().toLowerCase();
                        return normalizedKey === 'service status' || normalizedKey === 'service_status';
                    }) && (
                        <Descriptions.Item label="Service Status">
                            {serviceStatusLabel}
                        </Descriptions.Item>
                    )}
                </Descriptions>
            </Card>
        );
    };

    // Prepare images for gallery
    const images: string[] = [];
    if (device?.raw_data?.images && Array.isArray(device.raw_data.images)) {
        device.raw_data.images.forEach((img: string) => {
            if (img) images.push(getImageUrl(img));
        });
    } else if (device?.raw_data?.image) {
        images.push(getImageUrl(device.raw_data.image));
    } else if (device?.image) {
        images.push(getImageUrl(device.image));
    }

    // Ensure unique images
    const uniqueImages = Array.from(new Set(images));
    const primaryImage = uniqueImages.length > 0 ? uniqueImages[primaryImageIndex] : null;

    // Handle thumbnail click
    const handleThumbnailClick = (index: number) => {
        setPrimaryImageIndex(index);
    };

    return (
        <div
            className={`client-device-detail-root ${screens.xs ? 'is-mobile' : ''}`}
        >
            {/* Custom Breadcrumb */}
            <div className={`client-device-detail-breadcrumb ${screens.xs ? 'is-mobile' : ''}`}>
                <span
                    className="client-device-detail-breadcrumb-link"
                    onClick={() => navigate('/client/dashboard')}
                >
                    {t('client.layout.home')}
                </span>
                <span className="client-device-detail-breadcrumb-separator">/</span>
                <span
                    className="client-device-detail-breadcrumb-link"
                    onClick={() => navigate('/client/products')}
                >
                    {t('client.layout.menu_products')}
                </span>
                <span className="client-device-detail-breadcrumb-separator">/</span>
                <span className="client-device-detail-breadcrumb-current">
                    {device?.name || 'Product Details'}
                </span>
            </div>

            <div
                className={`client-device-detail-header ${screens.xs ? 'is-mobile' : ''}`}
            >
                <Button
                    icon={<ArrowLeftOutlined />}
                    onClick={() => navigate('/client/products')}
                    size={screens.xs ? 'small' : 'middle'}
                >
                    {screens.xs ? t('client.shared.back') : t('client.shared.back_to_catalog')}
                </Button>

                <Space size={screens.xs ? 'small' : 'middle'} wrap>
                    <Button
                        icon={<DownloadOutlined />}
                        onClick={exportToExcel}
                        size={screens.xs ? 'small' : 'middle'}
                        type="default"
                    >
                        {screens.xs ? t('client.device_detail.export') : t('client.device_detail.export_excel')}
                    </Button>
                </Space>
            </div>

            <div className="client-device-detail-content">
                <Row gutter={[24, 24]}>
                    <Col xs={24} lg={8}>
                        <div
                            className={`client-device-detail-media ${screens.xs ? 'is-mobile' : ''}`}
                        >
                            {/* Primary Image */}
                            <div className="client-device-detail-primary">
                                <Image.PreviewGroup>
                                    <Image
                                        src={primaryImage || '/images/customer-logo.png'}
                                        alt={device?.name || 'Product image'}
                                        className="client-device-detail-primary-image"
                                        style={{ objectFit: 'contain' }}
                                        preview={{
                                            src: primaryImage || '/images/customer-logo.png',
                                            mask: t('client.shared.click_to_preview')
                                        }}
                                        onError={(e) => {
                                            const target = e.target as HTMLImageElement;
                                            if (target.src !== window.location.origin + '/images/customer-logo.png') {
                                                target.src = '/images/customer-logo.png';
                                            }
                                        }}
                                    />
                                </Image.PreviewGroup>
                            </div>

                            {/* Thumbnails */}
                            {uniqueImages.length > 1 && (
                                <div className="client-device-detail-thumbnails">
                                    <Space size={8} wrap className="client-device-detail-thumbnail-list">
                                        {uniqueImages.map((img, idx) => (
                                            <div
                                                key={idx}
                                                className={`client-device-detail-thumbnail ${primaryImageIndex === idx ? 'is-active' : ''
                                                    }`}
                                                onClick={() => handleThumbnailClick(idx)}
                                            >
                                                <img
                                                    src={img}
                                                    alt={`${device?.name} view ${idx + 1}`}
                                                    className="client-device-detail-thumbnail-image"
                                                    style={{ objectFit: 'contain' }}
                                                    onError={(e) => {
                                                        const target = e.target as HTMLImageElement;
                                                        if (target.src !== window.location.origin + '/images/customer-logo.png') {
                                                            target.src = '/images/customer-logo.png';
                                                        }
                                                    }}
                                                />
                                            </div>
                                        ))}
                                    </Space>
                                </div>
                            )}

                            <Title level={3} className="client-device-detail-title">{device.name}</Title>
                            {device.brand && <Tag color="blue">{t('client.device_detail.brand_tag', { brand: device.brand })}</Tag>}
                            {device.category && <Tag color="green">{t('client.device_detail.category_tag', { category: device.category })}</Tag>}
                        </div>
                    </Col>
                    <Col xs={24} lg={16} className="client-device-detail-right-col client-device-detail-container">
                        <Card className="client-device-detail-info-card" title={t('client.device_detail.product_overview')}>
                            <Descriptions
                                column={1}
                                bordered
                                size={screens.xs ? 'small' : 'middle'}
                                className="client-device-detail-overview"
                                labelStyle={{ width: screens.xs ? '40%' : '250px', backgroundColor: '#fafafa' }}
                            >
                                <Descriptions.Item label={t('client.device_detail.name')}>{device.name}</Descriptions.Item>
                                {device.brand && (
                                    <Descriptions.Item label={t('client.device_detail.brand')}>{device.brand}</Descriptions.Item>
                                )}
                                {device.category && (
                                    <Descriptions.Item label={t('client.device_detail.category')}>{device.category}</Descriptions.Item>
                                )}
                                <Descriptions.Item label={t('client.device_detail.created_at')}>
                                    {device.created_at
                                        ? new Date(device.created_at).toISOString().slice(0, 10)
                                        : t('common.na')}
                                </Descriptions.Item>
                                <Descriptions.Item label={t('client.device_detail.updated_at')}>
                                    {device.updated_at
                                        ? new Date(device.updated_at).toISOString().slice(0, 10)
                                        : t('common.na')}
                                </Descriptions.Item>
                            </Descriptions>
                        </Card>

                        {renderSpecs()}
                    </Col>
                </Row>
            </div>
        </div>
    );
};

export default ClientDeviceDetail;
