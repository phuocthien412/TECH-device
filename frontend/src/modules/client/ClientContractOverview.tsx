import React, { useEffect, useState, useMemo } from 'react';
import { Card, Table, Typography, Tag, Space, Spin, Empty, Grid } from 'antd';
import type { TableColumnsType } from 'antd';
import { FileTextOutlined, ReloadOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import type { ApiResponse, ClientDevice } from '../../types/client';

const { Title, Text } = Typography;

const ClientContractOverview: React.FC = () => {
    const { t } = useTranslation();
    const [devices, setDevices] = useState<ClientDevice[]>([]);
    const [loading, setLoading] = useState(false);
    const screens = Grid.useBreakpoint();

    const fetchDevices = async () => {
        setLoading(true);
        try {
            const resp = await axiosClient.get<ApiResponse<ClientDevice[]>>('/cmp/devices', {
                params: { limit: 1000 }
            });
            const data = (resp as unknown as ApiResponse<ClientDevice[]>).data;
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

    const getSpecValue = (record: ClientDevice, key: string): string => {
        const raw = record.specs?.[key];
        if (raw === null || raw === undefined) return '';
        if (typeof raw === 'string') return raw;
        if (typeof raw === 'number') return String(raw);
        if (Array.isArray(raw)) return raw.join(', ');
        return String(raw);
    };

    const columns: TableColumnsType<ClientDevice> = useMemo(
        () => [
            { title: t('client.overview.contract_id'), key: 'contract_id', dataIndex: 'specs', width: 140, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Contract ID') || getSpecValue(r, 'contract_id') || '-' },
            { title: t('client.overview.deal_name'), key: 'deal_name', width: 180, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Deal Name') || '-' },
            { title: t('client.overview.end_user'), key: 'end_user', width: 140, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'End User') || '-' },
            { title: t('client.overview.si'), key: 'si', width: 140, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'SI') || '-' },
            { title: t('client.overview.si_pic'), key: 'si_pic', width: 180, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'SI PIC') || '-' },
            { title: t('client.overview.si_email'), key: 'si_email', width: 200, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'SI Email') || '-' },
            { title: t('client.overview.si_phone'), key: 'si_phone', width: 150, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'SI Phone') || '-' },
            { title: t('client.overview.distributor'), key: 'distributor', width: 200, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Distributor') || '-' },
            { title: t('client.overview.product_model'), key: 'product_model', width: 220, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Product Model') || r.name || '-' },
            { title: t('client.overview.serial'), key: 'serial', width: 160, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Serial Number') || '-' },
            { title: t('client.overview.quantity'), key: 'quantity', width: 100, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Quantity') || '-' },
            { title: t('client.overview.sla_detail'), key: 'sla_detail', width: 260, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Service Level Agreement') || '-' },
            { title: t('client.overview.maintenance_year'), key: 'maintenance_year', width: 120, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Maintenance Year') || '-' },
            { title: t('client.overview.sla'), key: 'sla', width: 150, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'SLA') || '-' },
            { title: t('client.overview.start_date'), key: 'start_date', width: 140, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Start Date') || '-' },
            { title: t('client.overview.end_date'), key: 'end_date', width: 140, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'End Date') || '-' },
            { title: t('client.overview.note'), key: 'note', width: 200, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Note') || '-' }
        ],
        [t]
    );

    return (
        <div style={{ padding: screens.xs ? 12 : 24 }}>
            <Card
                style={{ borderRadius: 12 }}
                title={
                    <Space align="center" size="middle">
                        <FileTextOutlined />
                        <Title level={4} style={{ margin: 0 }}>
                            {t('client.overview.title')}
                        </Title>
                        <Tag color="blue">{devices.length}</Tag>
                    </Space>
                }
                extra={
                    <Space>
                        <ReloadOutlined onClick={fetchDevices} style={{ cursor: 'pointer' }} />
                    </Space>
                }
            >
                <Text type="secondary">{t('client.overview.subtitle')}</Text>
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
                            emptyText: <Empty description={t('client.product_list.empty_state')} />
                        }}
                    />
                </Spin>
            </Card>
        </div>
    );
};

export default ClientContractOverview;
