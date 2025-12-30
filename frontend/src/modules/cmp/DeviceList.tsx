// src/modules/cmp/DeviceList.tsx
// Version: 1.3 - Optimized with extracted styles
import React, { useEffect, useState } from 'react';
import { Table, Card, Space, Button, Typography, Tooltip, Grid, Tag, message } from 'antd';
import { ReloadOutlined, EditOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import SmartImport from './SmartImport';
import { formatDate, truncateText } from '../../utils/commonHelpers';

const { Text } = Typography;

interface ApiResponse<T> {
    success: boolean;
    message: string;
    data: T;
    error_code?: string;
}

interface Device {
    _id: string;
    name: string;
    brand?: string;
    category?: string;
    specs: Record<string, unknown>;
    created_at?: string;
    updated_at?: string;
    raw_data?: {
        image?: string;
        images?: string[];
        [key: string]: unknown;
    };
}

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string): string => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const styles = {
    imagePreview: (size: number) => ({
        width: size,
        height: size,
        objectFit: 'cover',
        borderRadius: 8,
        border: '1px solid #f0f0f0'
    }),
    codeText: () => ({
        fontFamily: 'monospace',
        background: '#f7f7f7',
        padding: '2px 6px',
        borderRadius: 4,
        display: 'inline-block'
    }),
    dateText: {
        fontSize: 12
    },
    specPreviewContainer: {
        display: 'flex',
        flexDirection: 'column',
        gap: 4
    },
    container: (isMobile: boolean) => ({
        padding: isMobile ? 0 : 8
    }),
    cardRounded: {
        borderRadius: 12
    },
    buttonRounded: {
        borderRadius: 8
    }
};

const DeviceList: React.FC = () => {
    const [devices, setDevices] = useState<Device[]>([]);
    const [loading, setLoading] = useState(false);
    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 20,
        total: 0
    });
    const screens = Grid.useBreakpoint();
    const isMobile = !screens.md;
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [expiringNotified, setExpiringNotified] = useState(false);

    const fetchDevices = async (page = 1, pageSize = 20) => {
        setLoading(true);
        try {
            const skip = (page - 1) * pageSize;
            const response = await axiosClient.get<ApiResponse<Device[]>>('/cmp/devices', {
                params: {
                    skip,
                    limit: pageSize
                }
            });
            // Type assertion since interceptor unwraps response.data
            const apiResponse = response as unknown as ApiResponse<Device[]>;

            if (apiResponse.success && Array.isArray(apiResponse.data)) {
                setDevices(apiResponse.data);

                // Fetch total count for pagination
                const countResponse = await axiosClient.get<ApiResponse<{ count: number }>>('/cmp/devices/count');
                const countApiResponse = countResponse as unknown as ApiResponse<{ count: number }>;
                const total = countApiResponse.success ? countApiResponse.data.count : apiResponse.data.length;

                setPagination(prev => ({
                    ...prev,
                    current: page,
                    pageSize,
                    total
                }));
            } else {
                console.error('Invalid response format:', response);
                setDevices([]);
            }
        } catch (error) {
            console.error('Failed to fetch devices', error);
            setDevices([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDevices(pagination.current, pagination.pageSize);
    }, []);

    const extractImages = (record: Device): string[] => {
        if (!record.raw_data) return [];
        if (Array.isArray(record.raw_data.images)) {
            return record.raw_data.images.filter((img): img is string => Boolean(img));
        }
        if (record.raw_data.image) {
            return [record.raw_data.image].filter(Boolean);
        }
        return [];
    };

    const getPrimaryImage = (record: Device): string | undefined => {
        const images = extractImages(record);
        return images.length > 0 ? images[0] : undefined;
    };

    const getSpecValue = (record: Device, key: string): string => {
        const rawValue = record.specs?.[key];
        if (rawValue === null || rawValue === undefined) return '';
        if (typeof rawValue === 'string') return rawValue;
        if (typeof rawValue === 'number') return String(rawValue);
        if (Array.isArray(rawValue)) return rawValue.join(', ');
        return String(rawValue);
    };

    const parseDateSafe = (value: string): Date | null => {
        if (!value) return null;
        // ISO-like
        const iso = new Date(value);
        if (!Number.isNaN(iso.getTime())) return iso;

        // dd/MM/yyyy or MM/dd/yyyy
        const parts = value.split(/[/-]/).map((p) => Number(p));
        if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
            const [a, b, c] = parts;
            // Heuristic: if first part > 12 -> dd/MM/yyyy, else assume MM/dd/yyyy
            const day = a > 12 ? a : b;
            const month = a > 12 ? b : a;
            const year = c;
            const parsed = new Date(Date.UTC(year, month - 1, day));
            if (!Number.isNaN(parsed.getTime())) return parsed;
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

    useEffect(() => {
        if (!devices.length) return;
        const soonCount = devices.reduce((count, d) => {
            const days = getDaysRemaining(getSpecValue(d, 'end_date'));
            return days !== null && days <= 90 ? count + 1 : count;
        }, 0);
        if (soonCount > 0 && !expiringNotified) {
            message.warning(
                t('cmp.device_list.expiring_notification', { count: soonCount }),
                4
            );
            setExpiringNotified(true);
        }
    }, [devices, expiringNotified, t]);

    const columns: ColumnsType<Device> = [
        {
            title: t('cmp.device_list.image'),
            dataIndex: 'raw_data',
            key: 'image',
            width: isMobile ? 60 : 80,
            responsive: ['sm'],
            render: (_, record) => {
                const primaryImage = getPrimaryImage(record);
                const imgSrc = primaryImage ? getImageUrl(primaryImage) : '/images/customer-logo.png';

                return (
                    <img
                        src={imgSrc}
                        alt={record.name}
                        style={{
                            ...styles.imagePreview(isMobile ? 40 : 64) as React.CSSProperties,
                            objectFit: 'contain'
                        }}
                        onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            if (target.src !== window.location.origin + '/images/customer-logo.png') {
                                target.src = '/images/customer-logo.png';
                            }
                        }}
                    />
                );
            }
        },
        {
            title: t('cmp.device_list.device_name'),
            dataIndex: 'name',
            key: 'name',
            sorter: (a, b) => a.name.localeCompare(b.name),
            render: (text, record) => (
                <a
                    onClick={() => navigate(`/admin/cmp/devices/${record._id}`)}
                    style={{
                        fontWeight: 500,
                        display: 'block',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: isMobile ? 'nowrap' : 'normal',
                        maxWidth: isMobile ? '120px' : 'none'
                    }}
                    title={text}
                >
                    {text}
                </a>
            ),
        },
        {
            title: t('cmp.device_list.contract'),
            key: 'contract',
            width: 200,
            render: (_, record) => {
                const contractId = getSpecValue(record, 'contract_id');
                const dealName = getSpecValue(record, 'deal_name');
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <Text code style={styles.codeText() as React.CSSProperties}>{contractId || '-'}</Text>
                        {dealName ? <Text>{dealName}</Text> : <Text type="secondary">-</Text>}
                    </div>
                );
            }
        },
        {
            title: t('cmp.device_list.serial'),
            key: 'serial',
            width: 160,
            render: (_, record) => {
                const serial = getSpecValue(record, 'serial_number');
                return serial ? <Text>{serial}</Text> : <Text type="secondary">-</Text>;
            }
        },
        {
            title: 'SLA',
            key: 'sla',
            width: 200,
            render: (_, record) => {
                const slaDetail = getSpecValue(record, 'service_level_agreement') || getSpecValue(record, 'sla');
                const year = getSpecValue(record, 'maintenance_year') || getSpecValue(record, 'year');
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        {slaDetail ? <Text>{slaDetail}</Text> : <Text type="secondary">-</Text>}
                        {year && <Text type="secondary">{year}</Text>}
                    </div>
                );
            }
        },
        {
            title: t('cmp.device_list.timeline'),
            key: 'timeline',
            width: 200,
            render: (_, record) => {
                const start = getSpecValue(record, 'start_date');
                const end = getSpecValue(record, 'end_date');
                const startText = start ? formatDate(start) : '-';
                const endText = end ? formatDate(end) : '-';
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <Text type="secondary">Start: {startText}</Text>
                        <Text type="secondary">End: {endText}</Text>
                    </div>
                );
            },
            responsive: ['md']
        },
        {
            title: t('cmp.device_list.days_remaining'),
            key: 'days_remaining',
            width: 140,
            render: (_, record) => {
                const end = getSpecValue(record, 'end_date');
                const days = getDaysRemaining(end);
                if (days === null) return <Text type="secondary">-</Text>;
                let color: string = 'green';
                let label = t('cmp.device_list.active', { days });
                if (days < 0) {
                    color = 'red';
                    label = t('cmp.device_list.expired');
                } else if (days <= 90) {
                    color = 'orange';
                    label = t('cmp.device_list.expiring_soon', { days });
                }
                return <Tag color={color}>{label}</Tag>;
            }
        },
        {
            title: t('cmp.device_list.note'),
            key: 'note',
            width: 200,
            render: (_, record) => {
                const note = getSpecValue(record, 'note');
                if (!note) {
                    return <Text type="secondary">-</Text>;
                }
                const preview = truncateText(note, 60);
                return (
                    <Tooltip title={note}>
                        <Text>{preview}</Text>
                    </Tooltip>
                );
            }
        },

        {
            title: t('cmp.device_list.actions'),
            key: 'actions',
            width: 100,
            fixed: 'right',
            render: (_, record) => (
                <Space size="small">
                    <Tooltip title={t('common.edit')}>
                        <Button
                            type="link"
                            size={isMobile ? 'small' : 'middle'}
                            icon={<EditOutlined />}
                            onClick={() => navigate(`/admin/cmp/devices/${record._id}`)}
                            style={{
                                padding: isMobile ? '2px 6px' : '4px 10px',
                                ...styles.buttonRounded,
                                color: '#1890ff',
                                border: 'none'
                            }}
                        />
                    </Tooltip>
                </Space>
            )
        }
    ];

    return (
        <div style={styles.container(isMobile) as React.CSSProperties}>
            <Card
                title={t('common.cmp')}
                style={styles.cardRounded as React.CSSProperties}
                extra={
                    <Space wrap size={[8, 8]} style={{ flexWrap: 'wrap' }}>
                        <Button
                            icon={<ReloadOutlined />}
                            onClick={() => fetchDevices(pagination.current, pagination.pageSize)}
                            size={isMobile ? 'small' : 'middle'}
                            style={{
                                ...styles.buttonRounded,
                                minWidth: isMobile ? '40px' : '80px',
                                height: isMobile ? '32px' : '36px'
                            }}
                        >
                            <span style={{ display: isMobile ? 'none' : 'inline' }}>
                                {t('common.refresh')}
                            </span>
                        </Button>
                        <SmartImport onSuccess={() => fetchDevices(1, pagination.pageSize)} />
                    </Space>
                }
            >
                <Table
                    columns={columns}
                    dataSource={devices}
                    rowKey="_id"
                    loading={loading}
                    scroll={{
                        x: 'max-content',
                        y: isMobile ? 'calc(100vh - 200px)' : 'calc(100vh - 250px)'
                    }}
                    pagination={{
                        current: pagination.current,
                        pageSize: pagination.pageSize,
                        total: pagination.total,
                        showSizeChanger: !isMobile,
                        showQuickJumper: !isMobile,
                        showTotal: (total, range) =>
                            isMobile
                                ? `${total} items`
                                : `${range[0]}-${range[1]} of ${total} items`,
                        responsive: true,
                        onChange: (page, pageSize) => {
                            fetchDevices(page, pageSize);
                        }
                    }}
                    size={isMobile ? 'small' : 'middle'}
                />
            </Card>
        </div>
    );
};

export default DeviceList;
