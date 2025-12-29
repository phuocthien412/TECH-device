// src/modules/cmp/DeviceList.tsx
// Version: 1.2 - Device List with Comparison & Details (Fixed)
import React, { useEffect, useState } from 'react';
import { Table, Card, Tag, Space, Button, Typography, Tooltip } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import SmartImport from './SmartImport';

const { Text } = Typography;

interface Device {
    _id: string;
    name: string;
    brand?: string;
    category?: string;
    specs: Record<string, any>;
    created_at?: string;
    updated_at?: string;
}

const DeviceList: React.FC = () => {
    const [devices, setDevices] = useState<Device[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
    const { t } = useTranslation();
    const navigate = useNavigate();

    const fetchDevices = async () => {
        setLoading(true);
        try {
            const response = await axiosClient.get<any, Device[]>('/cmp/devices');
            // @ts-ignore
            if (response.data) {
                // @ts-ignore
                setDevices(response.data);
            }
        } catch (error) {
            console.error('Failed to fetch devices', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDevices();
    }, []);

    const handleCompare = () => {
        if (selectedRowKeys.length < 2) return;
        navigate(`/cmp/compare?ids=${selectedRowKeys.join(',')}`);
    };

    const columns: ColumnsType<Device> = [
        {
            title: 'ID',
            dataIndex: '_id',
            key: '_id',
            width: 100,
            sorter: (a, b) => a._id.localeCompare(b._id),
            render: (text) => (
                <Tooltip title={text}>
                    <Text code style={{ fontSize: 12 }}>{text.substring(text.length - 6)}</Text>
                </Tooltip>
            )
        },
        {
            title: 'Device Name',
            dataIndex: 'name',
            key: 'name',
            sorter: (a, b) => a.name.localeCompare(b.name),
            render: (text, record) => <a onClick={() => navigate(`/admin/cmp/devices/${record._id}`)} style={{ fontWeight: 500 }}>{text}</a>,
        },
        {
            title: 'Brand',
            dataIndex: 'brand',
            key: 'brand',
            width: 120,
            sorter: (a, b) => (a.brand || '').localeCompare(b.brand || ''),
            render: (brand) => brand ? <Tag color="blue">{brand}</Tag> : <Text type="secondary">-</Text>
        },
        {
            title: 'Category',
            dataIndex: 'category',
            key: 'category',
            width: 150,
            sorter: (a, b) => (a.category || '').localeCompare(b.category || ''),
            render: (cat) => cat ? <Tag color="cyan">{cat}</Tag> : <Text type="secondary">-</Text>
        },
        {
            title: 'Created At',
            dataIndex: 'created_at',
            key: 'created_at',
            width: 150,
            sorter: (a, b) => (a.created_at || '').localeCompare(b.created_at || ''),
            render: (date) => date ? <Text type="secondary" style={{ fontSize: 12 }}>{new Date(date).toLocaleDateString()}</Text> : '-',
            responsive: ['md']
        },
        {
            title: 'Updated At',
            dataIndex: 'updated_at',
            key: 'updated_at',
            width: 150,
            sorter: (a, b) => (a.updated_at || '').localeCompare(b.updated_at || ''),
            render: (date) => date ? <Text type="secondary" style={{ fontSize: 12 }}>{new Date(date).toLocaleDateString()}</Text> : '-',
            responsive: ['lg']
        },
        {
            title: 'Specs Preview',
            dataIndex: 'specs',
            key: 'specs',
            render: (specs) => (
                <Space direction="vertical" size={0}>
                    {Object.keys(specs || {}).slice(0, 2).map((key) => (
                        <Text key={key} type="secondary" style={{ fontSize: 12 }}>
                            {key}: {typeof specs[key] === 'object' ? '...' : specs[key]}
                        </Text>
                    ))}
                </Space>
            )
        },
        {
            title: 'Actions',
            key: 'actions',
            width: 100,
            render: (_, record) => <Button type="link" size="small" onClick={() => navigate(`/admin/cmp/devices/${record._id}`)}>Edit</Button>
        }
    ];

    const rowSelection = {
        selectedRowKeys,
        onChange: (newSelectedRowKeys: React.Key[]) => setSelectedRowKeys(newSelectedRowKeys),
    };

    return (
        <div style={{ padding: 24 }}>
            <Card
                title={t('common.cmp')}
                extra={
                    <Space>
                        <Button
                            type="primary"
                            onClick={handleCompare}
                            disabled={selectedRowKeys.length < 2}
                            title={selectedRowKeys.length < 2 ? "Select at least 2 devices to compare" : ""}
                        >
                            Compare ({selectedRowKeys.length})
                        </Button>
                        <Button icon={<ReloadOutlined />} onClick={fetchDevices}>
                            {t('common.refresh')}
                        </Button>
                        <SmartImport onSuccess={fetchDevices} />
                    </Space>
                }
            >
                <Table
                    rowSelection={rowSelection}
                    columns={columns}
                    dataSource={devices}
                    rowKey="_id"
                    loading={loading}
                    scroll={{ x: 'max-content' }}
                />
            </Card>
        </div>
    );
};

export default DeviceList;
