import React, { useState, useEffect, useCallback } from 'react';
import {
    Table,
    Space,
    Tag,
    Button,
    Typography,
    message,
    Card,
    Spin,
    Empty,
    Tooltip,
    Row,
    Col,
    Grid
} from 'antd';
import {
    EyeOutlined,
    LaptopOutlined,
    SearchOutlined
} from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import '../../styles/client-product-list.css';
import type { ApiResponse, ClientDevice } from '../../types/client';
const { Title, Text } = Typography;

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const ClientProductList: React.FC = () => {
    const [loading, setLoading] = useState(false);
    const [devices, setDevices] = useState<ClientDevice[]>([]);
    const navigate = useNavigate();
    const { t } = useTranslation();
    const screens = Grid.useBreakpoint();

    const fetchDevices = useCallback(async () => {
        try {
            setLoading(true);
            const response = await axiosClient.get<ApiResponse<ClientDevice[]>>('/cmp/devices');
            const apiResponse = response as unknown as ApiResponse<ClientDevice[]>;
            setDevices((apiResponse.success && Array.isArray(apiResponse.data)) ? apiResponse.data : []);
        } catch {
            message.error(t('client.product_list.fetch_error'));
        } finally {
            setLoading(false);
        }
    }, [t]);

    useEffect(() => {
        fetchDevices();
    }, [fetchDevices]);



    const getSpecValue = (record: ClientDevice, key: string): string => {
        const rawValue = record.specs?.[key];
        if (rawValue === null || rawValue === undefined) return '';
        if (typeof rawValue === 'string') return rawValue;
        if (typeof rawValue === 'number') return String(rawValue);
        if (Array.isArray(rawValue)) return rawValue.join(', ');
        return String(rawValue);
    };

    const columns = [
        {
            title: t('client.shared.product'),
            key: 'product',
            width: screens.xs ? 250 : 300,
            render: (_: unknown, record: ClientDevice) => {
                // Get image URL similar to detail page
                const images: string[] = [];
                if (record.raw_data?.images && Array.isArray(record.raw_data.images)) {
                    record.raw_data.images.forEach((img: string) => {
                        if (img) images.push(getImageUrl(img));
                    });
                } else if (record.raw_data?.image) {
                    images.push(getImageUrl(record.raw_data.image));
                } else if (record.image) {
                    images.push(getImageUrl(record.image));
                }
                const primaryImage = images.length > 0 ? images[0] : '/images/customer-logo.png';

                return (
                    <div className={screens.xs ? 'client-product-list-product-cell client-product-list-product-cell-mobile' : 'client-product-list-product-cell'}>
                        <div className={screens.xs ? 'client-product-list-product-image-wrapper client-product-list-product-image-wrapper-mobile' : 'client-product-list-product-image-wrapper'}>
                            <img
                                src={primaryImage}
                                alt={record.name}
                                className="client-product-list-product-image"
                                style={{ objectFit: 'contain' }}
                                onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    if (target.src !== window.location.origin + '/images/customer-logo.png') {
                                        target.src = '/images/customer-logo.png';
                                    }
                                }}
                            />
                        </div>
                        <div className={screens.xs ? 'client-product-list-product-content client-product-list-product-content-mobile' : 'client-product-list-product-content'}>
                            <div className={screens.xs ? 'client-product-list-product-name client-product-list-product-name-mobile' : 'client-product-list-product-name'}>
                                {record.name}
                            </div>
                            <div className={screens.xs ? 'client-product-list-product-tags client-product-list-product-tags-mobile' : 'client-product-list-product-tags'}>
                                {record.brand && (
                                    <Tag color="blue" className="client-product-list-product-tag">
                                        {record.brand}
                                    </Tag>
                                )}
                                {record.category && (
                                    <Tag color="green" className="client-product-list-product-tag">
                                        {record.category}
                                    </Tag>
                                )}
                            </div>
                        </div>
                    </div>
                );
            }
        },
        {
            title: t('cmp.device_list.contract'),
            key: 'contract',
            dataIndex: 'specs',
            width: screens.xs ? 120 : 150,
            render: (_: unknown, record: ClientDevice) => {
                const value = getSpecValue(record, 'Contract ID') || getSpecValue(record, 'contract_id');
                return value || '-';
            }
        },
        {
            title: t('cmp.device_list.serial'),
            key: 'serial',
            width: screens.xs ? 120 : 150,
            render: (_: unknown, record: ClientDevice) => {
                const value = getSpecValue(record, 'Serial Number') || getSpecValue(record, 'serial_number');
                return value || '-';
            }
        },
        {
            title: t('cmp.device_list.sla'),
            key: 'sla',
            width: screens.xs ? 120 : 160,
            render: (_: unknown, record: ClientDevice) => {
                const value =
                    getSpecValue(record, 'Service Level Agreement') ||
                    getSpecValue(record, 'SLA') ||
                    getSpecValue(record, 'service_level_agreement') ||
                    getSpecValue(record, 'sla');
                return value || '-';
            }
        },
        {
            title: t('cmp.device_list.timeline'),
            key: 'timeline',
            width: screens.xs ? 140 : 180,
            render: (_: unknown, record: ClientDevice) => {
                const start = getSpecValue(record, 'Start Date') || getSpecValue(record, 'start_date');
                const end = getSpecValue(record, 'End Date') || getSpecValue(record, 'end_date');
                if (!start && !end) return '-';
                if (start && end) return `${start} → ${end}`;
                return start || end || '-';
            }
        },
        {
            title: t('client.shared.actions'),
            key: 'action',
            width: screens.xs ? 120 : 160,
            fixed: screens.xs ? undefined : ('right' as const),
            render: (_: unknown, record: ClientDevice) => (
                <Space size="small" className={screens.xs ? 'client-product-list-action-cell client-product-list-action-cell-mobile' : 'client-product-list-action-cell'}>
                    <Tooltip title={t('client.product_list.view_details_tooltip')}>
                        <Button
                            type="default"
                            size="small"
                            icon={<EyeOutlined />}
                            onClick={() => navigate(`/client/products/${record._id}`)}
                            className={screens.xs ? 'client-product-list-view-button client-product-list-view-button-mobile' : 'client-product-list-view-button'}
                        >
                            {t('client.product_list.view_button')}
                        </Button>
                    </Tooltip>
                </Space>
            )
        }
    ];

    return (
        <div className={screens.xs ? 'client-product-list-container client-product-list-container-mobile' : 'client-product-list-container'}>
            <Card className="client-product-list-card">
                <div className={screens.xs ? 'client-product-list-header client-product-list-header-mobile' : 'client-product-list-header'}>
                    <Row justify="space-between" align="middle" className="client-product-list-title-row">
                        <Col xs={24} sm={24} md={12} lg={8}>
                            <Title level={2} className="client-product-list-title">
                                <LaptopOutlined className="client-product-list-title-icon" />
                                {t('client.product_list.title')}
                            </Title>
                            <Text type="secondary" className="client-product-list-subtitle">
                                {t('client.product_list.subtitle')}
                            </Text>
                        </Col>
                        <Col xs={24} sm={24} md={12} lg={16}>
                            <Space size="middle" wrap className="client-product-list-actions">
                                <Button
                                    icon={<SearchOutlined />}
                                    onClick={() => navigate('/client/search')}
                                    style={{ borderRadius: '8px' }}
                                >
                                    {t('client.product_list.advanced_search')}
                                </Button>
                            </Space>
                        </Col>
                    </Row>

                </div>

                <Spin spinning={loading} size="large">
                    <Table
                        columns={columns}
                        dataSource={devices}
                        rowKey="_id"
                        loading={loading}
                        scroll={{
                            x: screens.xs ? 400 : 'max-content',
                            y: screens.xs ? 400 : undefined
                        }}
                        pagination={{
                            pageSize: 10,
                            showTotal: (total) => `${total} ${t('client.product_list.items') || 'items'}`,
                            style: { marginTop: '16px' }
                        }}
                        locale={{
                            emptyText: (
                                <Empty
                                    description={t('client.product_list.empty_state')}
                                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                                    style={{ padding: screens.xs ? '20px 0' : '40px 0' }}
                                />
                            )
                        }}
                        style={{
                            borderRadius: '8px',
                            overflow: 'hidden'
                        }}
                        size={screens.xs ? 'small' : 'middle'}
                    />
                </Spin>
            </Card>
        </div>
    );
};

export default ClientProductList;
