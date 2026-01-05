import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button, Card, Spin, Typography, Descriptions, Tag, Row, Col, Empty, Image, Space, message, Grid } from 'antd';
import { ArrowLeftOutlined, DownloadOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import * as XLSX from 'xlsx';
import "../../styles/client-device-detail.css";
import type { ApiResponse, ClientDevice } from '../../types/client';

const { Title } = Typography;

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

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

    const exportToExcel = () => {
        if (!device) return;

        try {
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
                getSpec(['status']) || 'active',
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

    // Helper to render general info
    const renderGeneralInfo = () => {
        if (!device?.raw_data?.general_info) return null;

        const generalInfo = device.raw_data.general_info;
        const importantFields = [
            'Product', 'Part Number', 'Switch Type', 'Network OS',
            'Routing / Switching', 'Description', 'Product Type',
            'Brand', 'Price'
        ];

        return (
            <Card
                title={t('client.device_detail.general_information')}
                className="client-device-detail-info-card"
                size={screens.xs ? 'small' : 'default'}
            >
                <Descriptions
                    column={screens.xs ? 1 : 2}
                    bordered
                    size={screens.xs ? 'small' : 'middle'}
                >
                    {importantFields.map(field => {
                        const value = generalInfo[field];
                        if (value) {
                            return (
                                <Descriptions.Item key={field} label={field}>
                                    {field === 'Price' && typeof value === 'string' && !value.startsWith('$') ?
                                        `$${value}` : String(value)
                                    }
                                </Descriptions.Item>
                            );
                        }
                        return null;
                    }).filter(Boolean)}

                    {/* Show other fields that are not in importantFields */}
                    {Object.entries(generalInfo)
                        .filter(([key]) => !importantFields.includes(key) && generalInfo[key])
                        .map(([key, value]) => (
                            <Descriptions.Item key={key} label={key}>
                                {String(value)}
                            </Descriptions.Item>
                        ))
                    }
                </Descriptions>
            </Card>
        );
    };

    // Helper to render specs
    const renderSpecs = () => {
        if (!device) return null;

        const specs = device.specs || {};

        // If we have raw_data with specifications array, use that for better grouping
        if (device.raw_data?.specifications) {
            return device.raw_data.specifications.map((cat, index) => (
                <Card
                    key={index}
                    title={cat.category}
                    className="client-device-detail-info-card"
                    size={screens.xs ? 'small' : 'default'}
                >
                    <Descriptions
                        column={screens.xs ? 1 : 2}
                        bordered
                        size={screens.xs ? 'small' : 'middle'}
                    >
                        {cat.attributes.map((attr, idx) => (
                            <Descriptions.Item key={idx} label={attr.key}>
                                {String(attr.value)}
                            </Descriptions.Item>
                        ))}
                    </Descriptions>
                </Card>
            ));
        }

        // Fallback to flat specs
        return (
            <Card
                title={t('client.device_detail.specifications')}
                size={screens.xs ? 'small' : 'default'}
            >
                <Descriptions
                    column={screens.xs ? 1 : 2}
                    bordered
                    size={screens.xs ? 'small' : 'middle'}
                >
                    {Object.entries(specs).map(([key, value]) => (
                        <Descriptions.Item key={key} label={key}>
                            {String(value)}
                        </Descriptions.Item>
                    ))}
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

            <Card>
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
                    <Col xs={24} lg={16}>
                        <Title level={4}>{t('client.device_detail.product_overview')}</Title>
                        <Descriptions
                            column={screens.xs ? 1 : 2}
                            bordered
                            size={screens.xs ? 'small' : 'middle'}
                            className="client-device-detail-overview"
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

                        {renderGeneralInfo()}
                        {renderSpecs()}
                    </Col>
                </Row>
            </Card >
        </div >
    );
};

export default ClientDeviceDetail;
