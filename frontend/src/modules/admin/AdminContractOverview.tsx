import React, { useEffect, useState, useMemo } from 'react';
import { Card, Table, Typography, Space, Tag, Spin, Empty, Grid } from 'antd';
import type { TableColumnsType } from 'antd';
import { FileTextOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import type { ApiResponse, Device } from '../../types/adminDevice';

const { Title, Text } = Typography;

const AdminContractOverview: React.FC = () => {
    const { t } = useTranslation();
    const [devices, setDevices] = useState<Device[]>([]);
    const [loading, setLoading] = useState(false);
    const screens = Grid.useBreakpoint();

    const fetchDevices = async () => {
        setLoading(true);
        try {
            const resp = await axiosClient.get<ApiResponse<Device[]>>('/cmp/devices', {
                params: { limit: 1000 }
            });
            const data = (resp as unknown as ApiResponse<Device[]>).data;
            setDevices(data || []);
        } catch {
            setDevices([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDevices();
    }, []);

    const getSpecValue = (record: Device, key: string): string => {
        const raw = record.specs?.[key];
        if (raw === null || raw === undefined) return '';
        if (typeof raw === 'string') return raw;
        if (typeof raw === 'number') return String(raw);
        if (Array.isArray(raw)) return raw.join(', ');
        return String(raw);
    };

    const columns: TableColumnsType<Device> = useMemo(
        () => [
            { title: 'Contract ID', key: 'contract_id', width: 140, render: (_: unknown, r: Device) => getSpecValue(r, 'Contract ID') || getSpecValue(r, 'contract_id') || '-' },
            { title: 'Deal Name', key: 'deal_name', width: 180, render: (_: unknown, r: Device) => getSpecValue(r, 'Deal Name') || '-' },
            { title: 'End User', key: 'end_user', width: 140, render: (_: unknown, r: Device) => getSpecValue(r, 'End User') || '-' },
            { title: 'SI', key: 'si', width: 140, render: (_: unknown, r: Device) => getSpecValue(r, 'SI') || '-' },
            { title: 'SI PIC', key: 'si_pic', width: 180, render: (_: unknown, r: Device) => getSpecValue(r, 'SI PIC') || '-' },
            { title: 'SI Email', key: 'si_email', width: 200, render: (_: unknown, r: Device) => getSpecValue(r, 'SI Email') || '-' },
            { title: 'SI Phone', key: 'si_phone', width: 150, render: (_: unknown, r: Device) => getSpecValue(r, 'SI Phone') || '-' },
            { title: 'Distributor', key: 'distributor', width: 200, render: (_: unknown, r: Device) => getSpecValue(r, 'Distributor') || '-' },
            { title: 'Product Model', key: 'product_model', width: 220, render: (_: unknown, r: Device) => getSpecValue(r, 'Product Model') || r.name || '-' },
            { title: 'Brand', key: 'brand', width: 140, dataIndex: 'brand' },
            { title: 'Category', key: 'category', width: 160, dataIndex: 'category' },
            { title: 'Serial Number', key: 'serial', width: 160, render: (_: unknown, r: Device) => getSpecValue(r, 'Serial Number') || '-' },
            { title: 'Quantity', key: 'quantity', width: 100, render: (_: unknown, r: Device) => getSpecValue(r, 'Quantity') || '-' },
            { title: 'Service Level Agreement', key: 'sla_detail', width: 260, render: (_: unknown, r: Device) => getSpecValue(r, 'Service Level Agreement') || '-' },
            { title: 'Maintenance Year', key: 'maintenance_year', width: 120, render: (_: unknown, r: Device) => getSpecValue(r, 'Maintenance Year') || '-' },
            { title: 'SLA', key: 'sla', width: 150, render: (_: unknown, r: Device) => getSpecValue(r, 'SLA') || '-' },
            { title: 'Start Date', key: 'start_date', width: 140, render: (_: unknown, r: Device) => getSpecValue(r, 'Start Date') || '-' },
            { title: 'End Date', key: 'end_date', width: 140, render: (_: unknown, r: Device) => getSpecValue(r, 'End Date') || '-' },
            { title: 'Status', key: 'status', width: 140, render: (_: unknown, r: Device) => getSpecValue(r, 'status') || '-' },
            { title: 'Note', key: 'note', width: 200, render: (_: unknown, r: Device) => getSpecValue(r, 'Note') || '-' }
        ],
        []
    );

    return (
        <div style={{ padding: screens.xs ? 12 : 24 }}>
            <Card
                style={{ borderRadius: 12 }}
                title={
                    <Space align="center" size="middle">
                        <FileTextOutlined />
                        <Title level={4} style={{ margin: 0 }}>
                            {t('admin.overview.title', 'Tổng quan hợp đồng & thiết bị')}
                        </Title>
                        <Tag color="blue">{devices.length}</Tag>
                    </Space>
                }
            >
                <Text type="secondary">{t('admin.overview.subtitle', 'Bảng cột giống Excel hiển thị tất cả trường theo hợp đồng.')}</Text>
                <Spin spinning={loading}>
                    <Table
                        style={{ marginTop: 16 }}
                        dataSource={devices}
                        columns={columns}
                        rowKey="_id"
                        size={screens.xs ? 'small' : 'middle'}
                        scroll={{ x: 'max-content', y: screens.xs ? 420 : undefined }}
                        pagination={{
                            pageSize: 10,
                            showSizeChanger: !screens.xs
                        }}
                        locale={{
                            emptyText: <Empty description={t('admin.notifications.no_notifications', 'No data')} />
                        }}
                    />
                </Spin>
            </Card>
        </div>
    );
};

export default AdminContractOverview;
