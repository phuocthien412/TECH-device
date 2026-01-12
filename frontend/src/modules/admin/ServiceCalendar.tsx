import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge, Button, Calendar, Card, Col, DatePicker, Empty, Modal, Row, Select, Space, Tag, Typography, message, Grid } from 'antd';
import type { CalendarProps } from 'antd';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import type { ApiResponse } from '../../types/admin';
import type { DeviceRecord, ServiceActionRecord, ServiceStatus } from '../../types/device';

const { Text } = Typography;
const { useBreakpoint } = Grid;

type ActionFormState = {
    deviceId?: string;
    status?: ServiceStatus;
    startDate: Dayjs | null;
    endDate: Dayjs | null;
};

const ServiceCalendar: React.FC = () => {
    const { t } = useTranslation();
    const screens = useBreakpoint();
    const [devices, setDevices] = useState<DeviceRecord[]>([]);
    const [actions, setActions] = useState<ServiceActionRecord[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedDeviceId] = useState<string | undefined>(undefined);
    const [selectedStatus] = useState<ServiceStatus | undefined>(undefined);
    const [range] = useState<[Dayjs | null, Dayjs | null] | null>(null);
    const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
    const [modalOpen, setModalOpen] = useState(false);
    const [formState, setFormState] = useState<ActionFormState>({
        startDate: null,
        endDate: null
    });

    const statusOptions = useMemo(() => ([
        { value: 'active', label: t('cmp.device_list.service_status_active') },
        { value: 'replaced', label: t('cmp.device_list.service_status_replaced') },
        { value: 'exchanged', label: t('cmp.device_list.service_status_exchanged') },
        { value: 'repaired', label: t('cmp.device_list.service_status_repaired') }
    ]), [t]);

    const getStatusMeta = useCallback((status?: ServiceStatus) => {
        if (!status) return { color: 'default', label: '-' };
        const option = statusOptions.find((item) => item.value === status);
        const label = option?.label || status;
        let color: string = 'default';
        if (status === 'active') color = 'green';
        if (status === 'replaced') color = 'blue';
        if (status === 'exchanged') color = 'purple';
        if (status === 'repaired') color = 'gold';
        return { color, label };
    }, [statusOptions]);

    const fetchDevices = useCallback(async () => {
        try {
            const res = await axiosClient.get<ApiResponse<DeviceRecord[]>>('/cmp/devices', {
                params: { limit: 500 }
            });
            const api = res as unknown as ApiResponse<DeviceRecord[]>;
            setDevices(Array.isArray(api.data) ? api.data : []);
        } catch (error) {
            console.error('Failed to load devices', error);
            setDevices([]);
        }
    }, []);

    const fetchActions = useCallback(async () => {
        setLoading(true);
        try {
            const params: Record<string, string> = {};
            if (selectedDeviceId) params.device_id = selectedDeviceId;
            if (range?.[0]) params.start_date = range[0].format('YYYY-MM-DD');
            if (range?.[1]) params.end_date = range[1].format('YYYY-MM-DD');

            const res = await axiosClient.get<ApiResponse<ServiceActionRecord[]>>('/cmp/service-actions', { params });
            const api = res as unknown as ApiResponse<ServiceActionRecord[]>;
            setActions(Array.isArray(api.data) ? api.data : []);
        } catch (error) {
            console.error('Failed to load service actions', error);
            setActions([]);
        } finally {
            setLoading(false);
        }
    }, [selectedDeviceId, range]);

    useEffect(() => {
        fetchDevices();
    }, [fetchDevices]);

    useEffect(() => {
        fetchActions();
    }, [fetchActions]);

    const filteredActions = useMemo(() => {
        if (!selectedStatus) return actions;
        return actions.filter((item) => item.status === selectedStatus);
    }, [actions, selectedStatus]);

    const actionsByDate = useMemo(() => {
        const map = new Map<string, ServiceActionRecord[]>();
        filteredActions.forEach((action) => {
            const startKey = action.start_date?.slice(0, 10);
            const endKey = action.end_date?.slice(0, 10);
            if (startKey) {
                const list = map.get(startKey) || [];
                list.push(action);
                map.set(startKey, list);
            }
            if (endKey && endKey !== startKey) {
                const list = map.get(endKey) || [];
                list.push(action);
                map.set(endKey, list);
            }
        });
        return map;
    }, [filteredActions]);

    const actionsForSelectedDate = useMemo(() => {
        const key = selectedDate.format('YYYY-MM-DD');
        return actionsByDate.get(key) || [];
    }, [actionsByDate, selectedDate]);

    const openCreateModal = () => {
        setFormState({
            startDate: dayjs().startOf('day'),
            endDate: null,
            deviceId: selectedDeviceId
        });
        setModalOpen(true);
    };

    const handleSave = async () => {
        if (!formState.deviceId || !formState.status || !formState.startDate) {
            message.error('Please select device, status, and start date.');
            return;
        }

        if (formState.startDate.isBefore(dayjs().startOf('day'), 'day')) {
            message.error('Start date cannot be earlier than today.');
            return;
        }

        if (formState.endDate && formState.endDate.isBefore(formState.startDate, 'day')) {
            message.error('End date must be on or after start date.');
            return;
        }

        try {
            await axiosClient.post('/cmp/service-actions', {
                device_id: formState.deviceId,
                status: formState.status,
                start_date: formState.startDate.format('YYYY-MM-DD'),
                end_date: formState.endDate?.format('YYYY-MM-DD')
            });
            message.success('Saved service action.');
            setModalOpen(false);
            fetchActions();
        } catch (error) {
            console.error('Save service action failed', error);
            message.error('Failed to save service action.');
        }
    };

    const calendarCellRender: CalendarProps<Dayjs>['cellRender'] = (value, info) => {
        if (info.type !== 'date') return info.originNode;
        const key = value.format('YYYY-MM-DD');
        const items = actionsByDate.get(key);

        // If there are no items, return null so we don't duplicate the date number
        // (Ant Design Calendar `cellRender` appends content to the cell body, but the date is in the header)
        if (!items || items.length === 0) return null;

        if (!screens.md) {
            return (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    {/* info.originNode is removed to avoid duplicate date rendering on mobile (mini calendar) where it might be appended */}
                    <Space size={2} wrap style={{ justifyContent: 'center', marginTop: 2, maxWidth: '100%' }}>
                        {items.slice(0, 4).map((action) => {
                            const meta = getStatusMeta(action.status);
                            return (
                                <div
                                    key={action._id}
                                    style={{
                                        width: 4,
                                        height: 4,
                                        borderRadius: '50%',
                                        backgroundColor: getBadgeColor(meta.color)
                                    }}
                                />
                            );
                        })}
                        {items.length > 4 && (
                            <div style={{ width: 4, height: 4, borderRadius: '50%', backgroundColor: '#d9d9d9' }} />
                        )}
                    </Space>
                </div>
            );
        }

        return (
            <div>
                {/* Removed info.originNode to avoid duplicate date number */}
                <div style={{ marginTop: 6 }}>
                    {items.slice(0, 3).map((action) => {
                        const meta = getStatusMeta(action.status);
                        return (
                            <Badge
                                key={action._id}
                                color={meta.color}
                                text={action.device_name || 'Device'}
                                style={{ display: 'block' }}
                            />
                        );
                    })}
                    {items.length > 3 && (
                        <Text type="secondary">+{items.length - 3} more</Text>
                    )}
                </div>
            </div>
        );
    };

    // Helper to map status color name to hex for custom div dots if Badge doesn't suit mini-cells perfectly
    const getBadgeColor = (color: string) => {
        switch (color) {
            case 'green': return '#52c41a';
            case 'blue': return '#1890ff';
            case 'purple': return '#722ed1';
            case 'gold': return '#faad14';
            default: return '#d9d9d9';
        }
    };

    return (
        <div style={{ padding: screens.xs ? 12 : 24 }}>


            <Row gutter={[24, 24]}>
                <Col xs={24} lg={16}>
                    <Button type="primary" onClick={openCreateModal} block={!screens.md} style={{ marginBottom: !screens.md ? 16 : 0 }}>
                        Create
                    </Button>
                </Col>
                <Col xs={24} lg={16}>
                    <Card loading={loading} bodyStyle={{ padding: screens.xs ? 8 : 24 }}>
                        <Calendar
                            fullscreen={screens.md}
                            value={selectedDate}
                            onSelect={(date) => setSelectedDate(date)}
                            cellRender={calendarCellRender}
                        />
                    </Card>
                </Col>
                <Col xs={24} lg={8}>
                    <Card title={`Actions on ${selectedDate.format('YYYY-MM-DD')}`}>
                        {actionsForSelectedDate.length === 0 ? (
                            <Empty description="No actions" />
                        ) : (
                            <Space direction="vertical" style={{ width: '100%' }}>
                                {actionsForSelectedDate.map((action) => {
                                    const meta = getStatusMeta(action.status);
                                    return (
                                        <Card key={action._id} size="small">
                                            <Space direction="vertical" style={{ width: '100%' }}>
                                                <Space wrap>
                                                    <Tag color={meta.color}>{meta.label}</Tag>
                                                    <Text strong>{action.device_name || action.device_id}</Text>
                                                </Space>
                                                <Text type="secondary">Start: {action.start_date?.slice(0, 10)}</Text>
                                                <Text type="secondary">End: {action.end_date?.slice(0, 10) || '-'}</Text>
                                            </Space>
                                        </Card>
                                    );
                                })}
                            </Space>
                        )}
                    </Card>
                </Col>
            </Row>

            <Modal
                title="Create service action"
                open={modalOpen}
                onCancel={() => setModalOpen(false)}
                onOk={handleSave}
                okText="Create"
            >
                <Space direction="vertical" style={{ width: '100%' }} size="middle">
                    <div>
                        <Text strong>Device</Text>
                        <Select
                            showSearch
                            placeholder="Select device"
                            optionFilterProp="label"
                            value={formState.deviceId}
                            onChange={(value) => setFormState((prev) => ({ ...prev, deviceId: value }))}
                            options={devices.map((device) => ({
                                value: device._id,
                                label: device.name
                            }))}
                            style={{ width: '100%' }}
                        />
                    </div>
                    <div>
                        <Text strong>Service status</Text>
                        <Select
                            placeholder="Select status"
                            value={formState.status}
                            onChange={(value) => setFormState((prev) => ({ ...prev, status: value as ServiceStatus }))}
                            options={statusOptions}
                            style={{ width: '100%' }}
                        />
                    </div>
                    <div>
                        <Text strong>Start date</Text>
                        <DatePicker
                            value={formState.startDate}
                            onChange={(value) => setFormState((prev) => ({ ...prev, startDate: value }))}
                            disabledDate={(current) => !!current && current.isBefore(dayjs().startOf('day'), 'day')}
                            style={{ width: '100%' }}
                        />
                    </div>
                    <div>
                        <Text strong>Completion date</Text>
                        <DatePicker
                            value={formState.endDate}
                            onChange={(value) => setFormState((prev) => ({ ...prev, endDate: value }))}
                            disabledDate={(current) => {
                                if (!current) return false;
                                const min = formState.startDate || dayjs().startOf('day');
                                return current.isBefore(min, 'day');
                            }}
                            style={{ width: '100%' }}
                        />
                    </div>
                </Space>
            </Modal>
        </div>
    );
};

export default ServiceCalendar;
