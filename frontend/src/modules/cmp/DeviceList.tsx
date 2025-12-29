// src/modules/cmp/DeviceList.tsx
// Version: 1.3 - Optimized with extracted styles
import React, { useEffect, useState } from 'react';
import { Table, Card, Tag, Space, Button, Typography, Tooltip, Grid } from 'antd';
import { ReloadOutlined, EditOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import SmartImport from './SmartImport';
import { getDisplayId, formatDate, TAG_COLORS } from '../../utils/commonHelpers';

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

    const columns: ColumnsType<Device> = [
        {
            title: t('cmp.device_list.image'),
            dataIndex: 'raw_data',
            key: 'image',
            width: isMobile ? 60 : 80,
            responsive: ['sm'],
            render: (_, record) => {
                const primaryImage = getPrimaryImage(record);
                if (!primaryImage) {
                    return <Text type="secondary">{t('cmp.device_list.no_image')}</Text>;
                }
                return (
                    <img
                        src={getImageUrl(primaryImage)}
                        alt={record.name}
                        style={styles.imagePreview(isMobile ? 40 : 64) as React.CSSProperties}
                    />
                );
            }
        },
        {
            title: t('cmp.device_list.id'),
            dataIndex: '_id',
            key: '_id',
            width: 80,
            responsive: ['lg'],
            sorter: (a, b) => a._id.localeCompare(b._id),
            render: (text) => (
                <Tooltip title={text}>
                    <Text code style={styles.codeText() as React.CSSProperties}>{getDisplayId(text)}</Text>
                </Tooltip>
            )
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
            title: t('cmp.device_list.brand'),
            dataIndex: 'brand',
            key: 'brand',
            width: 100,
            responsive: ['md'],
            sorter: (a, b) => (a.brand || '').localeCompare(b.brand || ''),
            render: (brand) => brand ? <Tag color={TAG_COLORS.blue}>{brand}</Tag> : <Text type="secondary">-</Text>
        },
        {
            title: t('cmp.device_list.category'),
            dataIndex: 'category',
            key: 'category',
            width: 120,
            responsive: ['md'],
            sorter: (a, b) => (a.category || '').localeCompare(b.category || ''),
            render: (cat) => cat ? <Tag color={TAG_COLORS.cyan}>{cat}</Tag> : <Text type="secondary">-</Text>
        },
        {
            title: t('cmp.device_list.created_at'),
            dataIndex: 'created_at',
            key: 'created_at',
            width: 150,
            sorter: (a, b) => (a.created_at || '').localeCompare(b.created_at || ''),
            render: (date) => date ? <Text type="secondary" style={styles.dateText as React.CSSProperties}>{formatDate(date)}</Text> : '-',
            responsive: ['md']
        },
        {
            title: t('cmp.device_list.updated_at'),
            dataIndex: 'updated_at',
            key: 'updated_at',
            width: 150,
            sorter: (a, b) => (a.updated_at || '').localeCompare(b.updated_at || ''),
            render: (date) => date ? <Text type="secondary" style={styles.dateText as React.CSSProperties}>{formatDate(date)}</Text> : '-',
            responsive: ['lg']
        },
        {
            title: t('cmp.device_list.specs_preview'),
            dataIndex: 'specs',
            key: 'specs',
            width: 200,
            responsive: ['lg'],
            render: (specs) => (
                <div style={styles.specPreviewContainer as React.CSSProperties}>
                    {Object.keys(specs || {}).slice(0, 2).map((key) => {
                        const value = typeof specs[key] === 'object' ? '...' : String(specs[key]);
                        const truncatedKey = key.length > 15 ? key.substring(0, 15) + '...' : key;
                        const truncatedValue = value.length > 20 ? value.substring(0, 20) + '...' : value;

                        return (
                            <Text
                                key={key}
                                type="secondary"
                                style={styles.codeText() as React.CSSProperties}
                                title={`${key}: ${value}`}
                            >
                                {truncatedKey}: {truncatedValue}
                            </Text>
                        );
                    })}
                </div>
            )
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
