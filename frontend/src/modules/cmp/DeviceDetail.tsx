import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button, Card, Spin, Typography, Descriptions, Tag, Row, Col, Empty, Image, Space, Grid } from 'antd';
import { EditOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import type { ApiResponse, DeviceRecord } from '../../types/adminDevice';
import '../../styles/admin-device-detail.css'; // Reuse existing css file or update it if needed

const { Title } = Typography;
const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const DeviceDetail: React.FC = () => {
    const { t } = useTranslation();
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [device, setDevice] = useState<DeviceRecord | null>(null);
    const screens = Grid.useBreakpoint();

    const fetchDevice = async () => {
        try {
            setLoading(true);
            const response = await axiosClient.get<ApiResponse<DeviceRecord>>(`/cmp/devices/${id}`);
            setDevice(response.data.data);
        } catch (error) {
            console.error('Failed to fetch device:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (id) fetchDevice();
    }, [id]);

    const getDaysRemaining = (endDateValue?: string): number | null => {
        if (!endDateValue) return null;
        const parsed = new Date(endDateValue);
        if (Number.isNaN(parsed.getTime())) return null;
        const today = new Date();
        const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
        const diffMs = parsed.getTime() - todayUTC;
        return Math.floor(diffMs / (1000 * 60 * 60 * 24));
    };

    if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;
    if (!device) return <Empty description={t('cmp.device_detail.not_found')} />;

    // Helper to extract specs safely
    const getSpec = (key: string) => {
        if (!device.specs) return null;
        const found = Object.entries(device.specs).find(([k]) => k.toLowerCase() === key.toLowerCase());
        return found ? (found[1] as any) : null;
    };

    const endDate = String(getSpec('End Date') || getSpec('end_date') || '');
    const daysRemaining = getDaysRemaining(endDate);

    const renderStatusTag = () => {
        if (!endDate) return <Tag>{t('cmp.device_list.status_unknown')}</Tag>;
        if (daysRemaining === null) return <Tag>{t('cmp.device_list.status_unknown')}</Tag>;
        if (daysRemaining < 0) return <Tag color="red">{t('cmp.device_list.expired')}</Tag>;
        if (daysRemaining <= 90) return <Tag color="orange">{t('cmp.device_list.expiring_label')}</Tag>;
        return <Tag color="green">{t('cmp.device_list.active_short')}</Tag>;
    };

    const renderServiceStatusTag = () => {
        const status = device.service_status;
        if (!status) return null;
        let color = 'default';
        let label = status;

        switch (status) {
            case 'active': color = 'green'; label = t('cmp.device_list.service_status_active'); break;
            case 'replaced': color = 'blue'; label = t('cmp.device_list.service_status_replaced'); break;
            case 'exchanged': color = 'purple'; label = t('cmp.device_list.service_status_exchanged'); break;
            case 'repaired': color = 'gold'; label = t('cmp.device_list.service_status_repaired'); break;
        }

        return <Tag color={color}>{label}</Tag>;
    };

    // Prepare images
    const images: string[] = [];
    if (device.raw_data?.images && Array.isArray(device.raw_data.images)) {
        device.raw_data.images.forEach(img => img && images.push(getImageUrl(img)));
    } else if (device.raw_data?.image) {
        images.push(getImageUrl(device.raw_data.image));
    }
    const uniqueImages = Array.from(new Set(images));
    const primaryImage = uniqueImages[0] || '/images/customer-logo.png';

    return (
        <div style={{ padding: screens.xs ? 16 : 24, paddingBottom: 60, maxWidth: 1400, margin: '0 auto' }}>
            {/* Header */}
            <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
                <Space>
                    <Title level={4} style={{ margin: 0 }}>{device.name}</Title>
                </Space>
                <Button type="primary" icon={<EditOutlined />} onClick={() => navigate(`/admin/cmp/devices/${id}/edit`)} />
            </div>

            <Row gutter={[24, 24]}>
                {/* Left Column: Image & Key Info */}
                <Col xs={24} lg={8}>
                    <Card style={{ textAlign: 'center', marginBottom: 24 }} styles={{ body: { padding: 24 } }}>
                        <Image
                            src={primaryImage}
                            alt={device.name}
                            style={{ maxHeight: 300, objectFit: 'contain', width: '100%' }}
                            onError={(e) => {
                                const target = e.target as HTMLImageElement;
                                target.src = '/images/customer-logo.png';
                            }}
                        />
                        {uniqueImages.length > 1 && (
                            <div style={{ marginTop: 16, display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                                {uniqueImages.map((img, idx) => (
                                    <Image
                                        key={idx}
                                        src={img}
                                        width={60}
                                        height={60}
                                        style={{ objectFit: 'contain', border: '1px solid #f0f0f0', padding: 4, cursor: 'pointer' }}
                                        preview={{ src: img }}
                                    />
                                ))}
                            </div>
                        )}
                        <div style={{ marginTop: 24 }}>
                            {renderStatusTag()}
                            {renderServiceStatusTag()}
                        </div>
                    </Card>

                    <Card title={t('cmp.device_list.contract')} size="small" style={{ marginBottom: 24 }}>
                        <Descriptions column={1} size="small" bordered>
                            <Descriptions.Item label="Contract ID">{getSpec('Contract ID') || getSpec('contract_id')}</Descriptions.Item>
                            <Descriptions.Item label="Deal Name">{getSpec('Deal Name') || getSpec('deal_name')}</Descriptions.Item>
                            <Descriptions.Item label="End User">{getSpec('End User') || getSpec('end_user')}</Descriptions.Item>
                            <Descriptions.Item label="SI">{getSpec('SI') || getSpec('si')}</Descriptions.Item>
                            <Descriptions.Item label="Distributor">{getSpec('Distributor') || getSpec('distributor')}</Descriptions.Item>
                        </Descriptions>
                    </Card>
                </Col>

                {/* Right Column: Detailed Specs */}
                <Col xs={24} lg={16}>
                    <Card title={t('client.device_detail.general_information')} style={{ marginBottom: 24 }}>
                        <Descriptions column={screens.xs ? 1 : 2} bordered>
                            <Descriptions.Item label={t('common.brand')}>{device.brand}</Descriptions.Item>
                            <Descriptions.Item label={t('common.category')}>{device.category}</Descriptions.Item>
                            <Descriptions.Item label="Serial Number">{getSpec('Serial Number') || getSpec('serial_number')}</Descriptions.Item>
                            <Descriptions.Item label="SLA">{getSpec('SLA') || getSpec('sla') || getSpec('Service Level Agreement')}</Descriptions.Item>
                            <Descriptions.Item label="Start Date">{String(getSpec('Start Date') || getSpec('start_date') || '-')}</Descriptions.Item>
                            <Descriptions.Item label="End Date">{String(getSpec('End Date') || getSpec('end_date') || '-')}</Descriptions.Item>
                            <Descriptions.Item label="Note" span={2}>{String(getSpec('Note') || getSpec('note') || '-')}</Descriptions.Item>
                        </Descriptions>
                    </Card>

                    {device.raw_data?.specifications?.map((cat: any, idx: number) => (
                        <Card key={idx} title={cat.category} style={{ marginBottom: 24 }} size="small">
                            <Descriptions column={1} bordered labelStyle={{ width: screens.xs ? '40%' : 200 }}>
                                {cat.attributes?.map((attr: any, aIdx: number) => (
                                    <Descriptions.Item key={aIdx} label={attr.key}>
                                        {String(attr.value)}
                                    </Descriptions.Item>
                                ))}
                            </Descriptions>
                        </Card>
                    ))}

                    {(!device.raw_data?.specifications || device.raw_data.specifications.length === 0) && device.specs && (
                        <Card title={t('client.device_detail.specifications')} style={{ marginBottom: 24 }}>
                            <Descriptions column={1} bordered labelStyle={{ width: screens.xs ? '40%' : 200 }}>
                                {Object.entries(device.specs).map(([key, val]) => (
                                    <Descriptions.Item key={key} label={key}>
                                        {String(val)}
                                    </Descriptions.Item>
                                ))}
                            </Descriptions>
                        </Card>
                    )}
                </Col>
            </Row>
        </div>
    );
};

export default DeviceDetail;
