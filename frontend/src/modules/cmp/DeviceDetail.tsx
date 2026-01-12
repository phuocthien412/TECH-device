import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button, Card, Spin, Typography, Descriptions, Tag, Row, Col, Empty, Image, Space, Grid } from 'antd';
import { EditOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import type { ApiResponse, DeviceRecord } from '../../types/device';
import '../../styles/admin-device-detail.css';

const { Title, Text } = Typography;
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

    // Helper to extract specs safely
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
    const startDate = getSpec(['Start Date', 'start_date']);
    const daysRemaining = getDaysRemaining(endDate);

    const renderStatusTag = () => {
        if (!endDate) return <Tag>{t('cmp.device_list.status_unknown')}</Tag>;
        if (daysRemaining === null) return <Tag>{t('cmp.device_list.status_unknown')}</Tag>;
        if (daysRemaining < 0) return <Tag color="red">{t('cmp.device_list.expired')}</Tag>;
        if (daysRemaining <= 90) return <Tag color="orange">{t('cmp.device_list.expiring_label')}</Tag>;
        return <Tag color="green">{t('cmp.device_list.active_short')}</Tag>;
    };

    const getServiceStatusMeta = (status?: string) => {
        if (!status) return null;
        let color = 'default';
        let label = status;

        switch (status) {
            case 'active': color = 'green'; label = t('cmp.device_list.service_status_active'); break;
            case 'replaced': color = 'blue'; label = t('cmp.device_list.service_status_replaced'); break;
            case 'exchanged': color = 'purple'; label = t('cmp.device_list.service_status_exchanged'); break;
            case 'repaired': color = 'gold'; label = t('cmp.device_list.service_status_repaired'); break;
        }

        return { color, label };
    };

    const renderServiceStatusTag = () => {
        const status = device.service_status || getSpec(['Service Status', 'service_status']);
        const meta = getServiceStatusMeta(status);
        if (!meta) return null;
        return <Tag color={meta.color}>{meta.label}</Tag>;
    };

    const getStatusLabel = (): string => {
        if (!endDate) return t('cmp.device_list.status_unknown');
        if (daysRemaining === null) return t('cmp.device_list.status_unknown');
        if (daysRemaining < 0) return t('cmp.device_list.expired');
        if (daysRemaining <= 90) return t('cmp.device_list.expiring_label');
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


    const renderSpecs = () => {
        if (!device) return null;

        const specs = device.specs || {};
        const statusLabel = getStatusLabel();
        const serviceStatusLabel = getServiceStatusLabel();

        if (device.raw_data?.specifications) {
            return device.raw_data.specifications.map((cat: any, idx: number) => (
                <Card key={idx} title={cat.category} style={{ marginBottom: 24 }} size="small">
                    <Descriptions column={1} bordered styles={{ label: { width: screens.xs ? '40%' : 200 } }}>
                        {cat.attributes?.map((attr: any, aIdx: number) => {
                            const keyText = String(attr.key || '');
                            const normalizedKey = keyText.trim().toLowerCase();
                            if (normalizedKey === 'status') {
                                return (
                                    <Descriptions.Item key={aIdx} label={keyText}>
                                        {statusLabel}
                                    </Descriptions.Item>
                                );
                            }
                            if (normalizedKey === 'service status' || normalizedKey === 'service_status') {
                                return (
                                    <Descriptions.Item key={aIdx} label={keyText}>
                                        {serviceStatusLabel || String(attr.value)}
                                    </Descriptions.Item>
                                );
                            }
                            return (
                                <Descriptions.Item key={aIdx} label={keyText}>
                                    {String(attr.value)}
                                </Descriptions.Item>
                            );
                        })}
                        {idx === 0 && serviceStatusLabel && !cat.attributes?.some((attr: any) => {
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

        if (!device.specs) return null;

        return (
            <Card title={t('client.device_detail.specifications')} style={{ marginBottom: 24 }}>
                <Descriptions column={1} bordered styles={{ label: { width: screens.xs ? '40%' : 200 } }}>
                    {Object.entries(specs).map(([key, val]) => {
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
                                    {serviceStatusLabel || String(val)}
                                </Descriptions.Item>
                            );
                        }
                        return (
                            <Descriptions.Item key={key} label={key}>
                                {String(val)}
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

    if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;
    if (!device) return <Empty description={t('cmp.device_detail.not_found')} />;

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

                </Col>

                {/* Right Column: Detailed Specs */}
                <Col xs={24} lg={16}>
                    <Card title={t('client.device_detail.general_information')} style={{ marginBottom: 24 }}>
                        <Descriptions column={screens.xs ? 1 : 2} bordered>
                            <Descriptions.Item label={t('common.brand')}>{device.brand}</Descriptions.Item>
                            <Descriptions.Item label={t('common.category')}>{device.category}</Descriptions.Item>
                            <Descriptions.Item label="Serial Number">{getSpec(['Serial Number', 'serial_number'])}</Descriptions.Item>
                            <Descriptions.Item label="SLA">{getSpec(['SLA', 'sla', 'Service Level Agreement', 'service_level_agreement'])}</Descriptions.Item>
                            <Descriptions.Item label="Start Date">{formatDateValue(getSpec(['Start Date', 'start_date'])) || '-'}</Descriptions.Item>
                            <Descriptions.Item label="End Date">{formatDateValue(getSpec(['End Date', 'end_date'])) || '-'}</Descriptions.Item>
                            <Descriptions.Item label="Note" span={2}>{getSpec(['Note', 'note']) || '-'}</Descriptions.Item>
                        </Descriptions>
                    </Card>

                    {renderSpecs()}
                </Col>
            </Row>
        </div>
    );
};

export default DeviceDetail;
