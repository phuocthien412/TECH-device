import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button, Card, Spin, Typography, Descriptions, Tag, Row, Col, Empty, Image, Space, message, Grid } from 'antd';
import { ArrowLeftOutlined, LaptopOutlined, DownloadOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { areCategoriesCompatible } from '../../utils/categoryHelper';
import { useTranslation } from 'react-i18next';
import * as XLSX from 'xlsx';
import "../../styles/client-device-detail.css";

const { Title } = Typography;

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

interface Device {
    _id: string;
    name: string;
    brand?: string;
    category?: string;
    brand_id?: string;
    category_id?: string;
    image?: string;
    specs?: Record<string, string | number | boolean>;
    raw_data?: {
        image?: string;
        images?: string[];
        general_info?: {
            Product?: string;
            'Part Number'?: string;
            'Switch Type'?: string;
            'Network OS'?: string;
            'Routing / Switching'?: string;
            Description?: string;
            'Product Type'?: string;
            Brand?: string;
            Price?: string;
            [key: string]: unknown;
        };
        specifications?: {
            category: string;
            attributes: { key: string; value: string | number | boolean }[];
        }[];
    };
    updated_at?: string;
    created_at?: string;
}

const ClientDeviceDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [device, setDevice] = useState<Device | null>(null);
    const [primaryImageIndex, setPrimaryImageIndex] = useState(0);
    const { t } = useTranslation();
    const screens = Grid.useBreakpoint();

    useEffect(() => {
        const fetchDevice = async () => {
            try {
                setLoading(true);
                const response = await axiosClient.get(`/cmp/devices/${id}`);
                setDevice((response as { data: Device }).data);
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

    const exportToExcel = () => {
        if (!device) return;

        try {
            // Generate data in the same format as excelSampleGenerator.ts
            const data: string[][] = [];
            
            // Header row with device name
            data.push(['Field', device.name]);
            
            // GENERAL INFO Section
            data.push(['GENERAL INFO', '']);
            data.push(['Product', device.name]);
            data.push(['Brand', device.brand || 'N/A']);
            data.push(['Category', device.category || 'N/A']);
            data.push(['Product ID', device._id]);
            data.push(['Created At', device.created_at ? new Date(device.created_at).toLocaleDateString() : 'N/A']);
            data.push(['Updated At', device.updated_at ? new Date(device.updated_at).toLocaleDateString() : 'N/A']);
            
            // Add general_info fields if available
            if (device.raw_data?.general_info) {
                const importantFields = [
                    'Part Number', 'Switch Type', 'Network OS',
                    'Routing / Switching', 'Description', 'Product Type', 'Price'
                ];
                
                // Add important fields first
                importantFields.forEach(field => {
                    const value = device.raw_data?.general_info?.[field];
                    if (value) {
                        let displayValue = String(value);
                        if (field === 'Price' && typeof value === 'string' && !value.startsWith('$')) {
                            displayValue = `$${value}`;
                        }
                        data.push([field, displayValue]);
                    }
                });
                
                // Add other fields not in important list
                Object.entries(device.raw_data.general_info)
                    .filter(([key]) => !['Product', 'Brand', ...importantFields].includes(key) && device.raw_data?.general_info?.[key])
                    .forEach(([key, value]) => {
                        data.push([key, String(value)]);
                    });
            }
            
            // Add specification sections (following same format as generator)
            if (device.raw_data?.specifications && device.raw_data.specifications.length > 0) {
                device.raw_data.specifications.forEach(category => {
                    // Empty separator row
                    data.push(['', '']);
                    
                    // Category header
                    data.push([category.category, '']);
                    
                    // Category fields (with 2 spaces prefix to indicate specifications)
                    category.attributes.forEach(attr => {
                        data.push([`  ${attr.key}`, String(attr.value)]);
                    });
                });
            } else if (device.specs && Object.keys(device.specs).length > 0) {
                // Fallback to flat specs
                data.push(['', '']);
                data.push(['SPECIFICATIONS', '']);
                Object.entries(device.specs).forEach(([key, value]) => {
                    data.push([`  ${key}`, String(value)]);
                });
            }

            // Create workbook and worksheet (same as excelSampleGenerator.ts)
            const workbook = XLSX.utils.book_new();
            const worksheet = XLSX.utils.aoa_to_sheet(data);
            
            // Set column widths for better readability (same format)
            const columnWidths = [
                { wch: 35 }, // Field column (wider for device details)
                { wch: 60 }, // Value column (wider for longer content)
            ];
            worksheet['!cols'] = columnWidths;
            
            // Style the header row and category headers (same styling as generator)
            const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');
            
            for (let R = range.s.r; R <= range.e.r; ++R) {
                for (let C = range.s.c; C <= range.e.c; ++C) {
                    const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
                    const cell = worksheet[cellAddress];
                    
                    if (cell && cell.v) {
                        // Style header row (first row)
                        if (R === 0) {
                            cell.s = {
                                font: { bold: true, color: { rgb: "FFFFFF" } },
                                fill: { fgColor: { rgb: "366092" } },
                                alignment: { horizontal: "center" }
                            };
                        }
                        // Style category headers (cells in column A that are all caps or contain no spaces at start)
                        else if (C === 0 && typeof cell.v === 'string') {
                            const cellValue = cell.v as string;
                            // Category headers: all caps or no leading spaces (excluding empty cells)
                            if (cellValue === cellValue.toUpperCase() || !cellValue.startsWith('  ')) {
                                if (cellValue !== '' && !cellValue.startsWith('  ')) {
                                    cell.s = {
                                        font: { bold: true, color: { rgb: "000000" } },
                                        fill: { fgColor: { rgb: "E8F4FD" } },
                                        alignment: { horizontal: "left" }
                                    };
                                }
                            }
                        }
                    }
                }
            }
            
            // Add worksheet to workbook
            XLSX.utils.book_append_sheet(workbook, worksheet, 'Device Details');
            
            // Write and download the file (clean filename same as generator)
            const fileName = `${device.name.replace(/[^a-zA-Z0-9\s]/g, '_')}_details.xlsx`;
            XLSX.writeFile(workbook, fileName);
            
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
                                {primaryImage ? (
                                    <Image.PreviewGroup>
                                        <Image
                                            src={primaryImage}
                                            alt={device?.name || 'Product image'}
                                        className="client-device-detail-primary-image"
                                            preview={{
                                                src: primaryImage,
                                                mask: t('client.shared.click_to_preview')
                                            }}
                                        />
                                    </Image.PreviewGroup>
                                ) : (
                                <div className="client-device-detail-image-placeholder">
                                    <LaptopOutlined className="client-device-detail-placeholder-icon" />
                                    </div>
                                )}
                            </div>

                            {/* Thumbnails */}
                            {uniqueImages.length > 1 && (
                                <div className="client-device-detail-thumbnails">
                                    <Space size={8} wrap className="client-device-detail-thumbnail-list">
                                        {uniqueImages.map((img, idx) => (
                                            <div
                                                key={idx}
                                                className={`client-device-detail-thumbnail ${
                                                    primaryImageIndex === idx ? 'is-active' : ''
                                                }`}
                                                onClick={() => handleThumbnailClick(idx)}
                                            >
                                                <img
                                                    src={img}
                                                    alt={`${device?.name} view ${idx + 1}`}
                                                    className="client-device-detail-thumbnail-image"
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
                            <Descriptions.Item label={t('client.device_detail.product_id')}>{device._id}</Descriptions.Item>
                            <Descriptions.Item label={t('client.device_detail.name')}>{device.name}</Descriptions.Item>
                            {device.brand && (
                                <Descriptions.Item label={t('client.device_detail.brand')}>{device.brand}</Descriptions.Item>
                            )}
                            {device.category && (
                                <Descriptions.Item label={t('client.device_detail.category')}>{device.category}</Descriptions.Item>
                            )}
                            <Descriptions.Item label={t('client.device_detail.created_at')}>
                                {device.created_at
                                    ? new Date(device.created_at).toLocaleDateString('en-US', {
                                        year: 'numeric',
                                        month: 'long',
                                        day: 'numeric'
                                    })
                                    : t('common.na')
                                }
                            </Descriptions.Item>
                            <Descriptions.Item label={t('client.device_detail.updated_at')}>
                                {device.updated_at
                                    ? new Date(device.updated_at).toLocaleDateString('en-US', {
                                        year: 'numeric',
                                        month: 'long',
                                        day: 'numeric'
                                    })
                                    : t('common.na')
                                }
                            </Descriptions.Item>
                        </Descriptions>

                        {renderGeneralInfo()}
                        {renderSpecs()}
                    </Col>
                </Row>
            </Card>
        </div>
    );
};

export default ClientDeviceDetail;
