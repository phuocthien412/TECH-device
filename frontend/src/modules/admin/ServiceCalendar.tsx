import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import dayjs, { Dayjs } from 'dayjs';
import { ChevronLeft, ChevronRight, Plus, Trash2, Calendar as CalendarIcon } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import type { ApiResponse } from '../../types/admin';
import type { DeviceRecord, ServiceActionRecord, ServiceStatus } from '../../types/device';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Modal from '../../components/ui/Modal';
import Select from '../../components/ui/Select';
import Input from '../../components/ui/Input';
import Tag from '../../components/ui/Tag';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { useToastStore } from '../../components/common/Toast';
import '../../styles/admin-service-calendar.css';
import '../../styles/ui.css';

type ActionFormState = {
    deviceId?: string;
    status?: ServiceStatus;
    startDate: string | null;
    endDate: string | null;
};

const ServiceCalendar: React.FC = () => {
    const { t } = useTranslation();
    const { addToast } = useToastStore();
    const confirmPopup = useConfirmPopup();

    const [devices, setDevices] = useState<DeviceRecord[]>([]);
    const [actions, setActions] = useState<ServiceActionRecord[]>([]);

    // Calendar state
    const [currentDate, setCurrentDate] = useState<Dayjs>(dayjs());
    const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());

    // Filter state
    const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
    const [selectedStatus, setSelectedStatus] = useState<ServiceStatus | ''>('');

    // Modal state
    const [modalOpen, setModalOpen] = useState(false);
    const [formState, setFormState] = useState<ActionFormState>({
        startDate: null,
        endDate: null
    });

    const statusOptions = useMemo(() => ([
        { value: 'active', label: t('cmp.device_list.service_status_active', 'Active') },
        { value: 'replaced', label: t('cmp.device_list.service_status_replaced', 'Replaced') },
        { value: 'exchanged', label: t('cmp.device_list.service_status_exchanged', 'Exchanged') },
        { value: 'repaired', label: t('cmp.device_list.service_status_repaired', 'Repaired') }
    ]), [t]);

    const getStatusMeta = useCallback((status?: ServiceStatus) => {
        if (!status) return { color: 'neutral', label: '-' };
        const option = statusOptions.find((item) => item.value === status);
        const label = option?.label || status;
        let color = 'neutral';
        if (status === 'normal') {
            return { color: 'green', label: t('cmp.device_list.service_status_normal', 'Normal') };
        }
        if (status === 'active') color = 'green';
        if (status === 'replaced') color = 'blue';
        if (status === 'exchanged') color = 'purple';
        if (status === 'repaired') color = 'yellow';
        return { color, label };
    }, [statusOptions, t]);

    const fetchDevices = useCallback(async () => {
        try {
            const res = await axiosClient.get<ApiResponse<DeviceRecord[]>>('/srl/devices', {
                params: { limit: 10000 }
            });
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const api = res as unknown as ApiResponse<DeviceRecord[]>;
            setDevices(Array.isArray(api.data) ? api.data : []);
        } catch (error) {
            console.error('Failed to load devices', error);
            setDevices([]);
        }
    }, []);

    const fetchActions = useCallback(async () => {
        try {
            const params: Record<string, string> = {};
            if (selectedDeviceId) params.device_id = selectedDeviceId;

            // Load actions for the visible month (plus buffer)
            const startOfMonth = currentDate.startOf('month').subtract(7, 'day');
            const endOfMonth = currentDate.endOf('month').add(7, 'day');
            params.start_date = startOfMonth.format('YYYY-MM-DD');
            params.end_date = endOfMonth.format('YYYY-MM-DD');

            const res = await axiosClient.get<ApiResponse<ServiceActionRecord[]>>('/srl/service-actions', { params });
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const api = res as unknown as ApiResponse<ServiceActionRecord[]>;
            setActions(Array.isArray(api.data) ? api.data : []);
        } catch (error) {
            console.error('Failed to load service actions', error);
            setActions([]);
        }
    }, [selectedDeviceId, currentDate]);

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
                if (!list.find(a => a._id === action._id)) {
                    list.push(action);
                    map.set(endKey, list);
                }
            }
        });
        return map;
    }, [filteredActions]);

    const actionsForSelectedDate = useMemo(() => {
        const key = selectedDate.format('YYYY-MM-DD');
        return actionsByDate.get(key) || [];
    }, [actionsByDate, selectedDate]);

    // --- Calendar Generation ---
    const calendarDays = useMemo(() => {
        const startOfMonth = currentDate.startOf('month');
        const endOfMonth = currentDate.endOf('month');
        const startDate = startOfMonth.startOf('week');
        const endDate = endOfMonth.endOf('week');

        const days: Dayjs[] = [];
        let d = startDate;
        while (d.isBefore(endDate) || d.isSame(endDate, 'day')) {
            days.push(d);
            d = d.add(1, 'day');
        }
        return days;
    }, [currentDate]);

    const weeks = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    const handlePrevMonth = () => setCurrentDate(prev => prev.subtract(1, 'month'));
    const handleNextMonth = () => setCurrentDate(prev => prev.add(1, 'month'));
    const handleToday = () => {
        const now = dayjs();
        setCurrentDate(now);
        setSelectedDate(now);
    };

    // --- Actions ---
    const openCreateModal = () => {
        setFormState({
            startDate: dayjs().format('YYYY-MM-DD'),
            endDate: null,
            deviceId: selectedDeviceId || undefined,
            status: selectedStatus || undefined
        });
        setModalOpen(true);
    };

    const handleSave = async () => {
        if (!formState.deviceId || !formState.status || !formState.startDate) {
            addToast({ type: 'warning', title: 'Validation Error', description: 'Please select device, status, and start date.' });
            return;
        }

        if (formState.status === 'normal') {
            addToast({ type: 'warning', title: 'Invalid Status', description: 'Service actions cannot be created for Normal status.' });
            return;
        }

        const start = dayjs(formState.startDate);
        const end = formState.endDate ? dayjs(formState.endDate) : null;

        if (end && end.isBefore(start, 'day')) {
            addToast({ type: 'warning', title: 'Invalid Date', description: 'End date must be on or after start date.' });
            return;
        }

        try {
            await axiosClient.post('/srl/service-actions', {
                device_id: formState.deviceId,
                status: formState.status,
                start_date: start.format('YYYY-MM-DD'),
                end_date: end?.format('YYYY-MM-DD')
            });
            addToast({ type: 'success', title: 'Success', description: 'Service action created.' });
            setModalOpen(false);
            fetchActions();
        } catch (error) {
            console.error('Save service action failed', error);
            addToast({ type: 'error', title: 'Error', description: 'Failed to save service action.' });
        }
    };

    const handleDelete = (actionId: string) => {
        confirmPopup.confirmDelete({
            title: 'Delete Service Action',
            content: 'Are you sure you want to delete this service action? This cannot be undone.',
            onConfirm: async () => {
                try {
                    await axiosClient.delete(`/srl/service-actions/${actionId}`);
                    addToast({ type: 'success', title: 'Deleted', description: 'Service action deleted successfully.' });
                    fetchActions();
                } catch (error) {
                    console.error('Delete failed', error);
                    addToast({ type: 'error', title: 'Error', description: 'Failed to delete service action.' });
                }
            }
        });
    };

    return (
        <div className="service-calendar-container">
            {/* Toolbar: Filters & Actions */}
            <div className="service-calendar-toolbar">
                <div className="service-calendar-filters">
                    <Select
                        placeholder="Filter Device"
                        options={devices.map(d => ({ label: d.name, value: d._id }))}
                        value={selectedDeviceId}
                        onChange={setSelectedDeviceId}
                        showSearch
                        allowClear
                        className="service-filter-select"
                        style={{ width: 180 }}
                    />
                    <Select
                        placeholder="Filter Status"
                        options={statusOptions}
                        value={selectedStatus}
                        onChange={(val) => setSelectedStatus(val as ServiceStatus)}
                        allowClear
                        className="service-filter-select"
                        style={{ width: 150 }}
                    />
                </div>
                <Button variant="primary" onClick={openCreateModal} className="service-create-btn">
                    <Plus size={16} />
                    <span>Create Action</span>
                </Button>
            </div>

            <div className="service-content-wrapper">
                {/* Calendar View */}
                <div className="service-calendar-main">
                    <Card className="service-calendar-card">
                        <div className="calendar-header">
                            <div className="calendar-month-nav">
                                <Button variant="outline" onClick={handlePrevMonth} style={{ padding: 6, height: 32, width: 32, display: 'inline-flex', justifyContent: 'center' }}>
                                    <ChevronLeft size={16} />
                                </Button>
                                <div className="calendar-month-title">
                                    {currentDate.format('MMMM YYYY')}
                                </div>
                                <Button variant="outline" onClick={handleNextMonth} style={{ padding: 6, height: 32, width: 32, display: 'inline-flex', justifyContent: 'center' }}>
                                    <ChevronRight size={16} />
                                </Button>
                                <Button variant="ghost" size="small" onClick={handleToday} style={{ marginLeft: 8, fontSize: 13 }}>Today</Button>
                            </div>
                        </div>

                        <div className="calendar-grid-header">
                            {weeks.map(day => (
                                <div key={day} className="calendar-day-label">{day}</div>
                            ))}
                        </div>

                        <div className="calendar-grid">
                            {calendarDays.map((day) => {
                                const key = day.format('YYYY-MM-DD');
                                const isCurrentMonth = day.isSame(currentDate, 'month');
                                const isToday = day.isSame(dayjs(), 'day');
                                const isSelected = day.isSame(selectedDate, 'day');
                                const dayActions = actionsByDate.get(key) || [];

                                return (
                                    <div
                                        key={key}
                                        className={`calendar-cell ${!isCurrentMonth ? 'is-other-month' : ''} ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}`}
                                        onClick={() => setSelectedDate(day)}
                                    >
                                        <div className="calendar-date-number">
                                            {day.date()}
                                        </div>
                                        <div className="calendar-events-container">
                                            {/* Desktop: Badges */}
                                            <div className="calendar-event-badge-list">
                                                {dayActions.slice(0, 3).map((action) => {
                                                    const meta = getStatusMeta(action.status);
                                                    return (
                                                        <div key={action._id} className="calendar-event-badge" style={{ backgroundColor: meta.color === 'green' ? '#10b981' : meta.color === 'blue' ? '#3b82f6' : meta.color === 'purple' ? '#8b5cf6' : '#f59e0b' }}>
                                                            {action.device_name || 'Device'}
                                                        </div>
                                                    );
                                                })}
                                                {dayActions.length > 3 && (
                                                    <div style={{ fontSize: 10, color: '#64748b', paddingLeft: 4 }}>+{dayActions.length - 3} more</div>
                                                )}
                                            </div>

                                            {/* Mobile: Dots */}
                                            <div className="calendar-event-dots">
                                                {dayActions.map((action, i) => {
                                                    if (i > 5) return null;
                                                    const meta = getStatusMeta(action.status);
                                                    const dotColor = meta.color === 'green' ? '#10b981' : meta.color === 'blue' ? '#3b82f6' : meta.color === 'purple' ? '#8b5cf6' : '#f59e0b';
                                                    return <div key={action._id} className="calendar-event-dot" style={{ backgroundColor: dotColor }} />;
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </Card>
                </div>

                {/* Selected Date Actions */}
                <div className="service-calendar-sidebar">
                    <Card title={`Actions: ${selectedDate.format('MMM D, YYYY')}`} style={{ height: '100%' }}>
                        {actionsForSelectedDate.length === 0 ? (
                            <div className="ui-empty">
                                <div className="ui-empty-illustration" style={{ background: '#f1f5f9' }}>
                                    <CalendarIcon size={20} color="#94a3b8" style={{ margin: 12 }} />
                                </div>
                                <div className="ui-empty-text">No actions scheduled</div>
                                <Button variant="outline" size="small" onClick={openCreateModal} style={{ marginTop: 8 }}>
                                    <Plus size={14} /> Schedule Action
                                </Button>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                {actionsForSelectedDate.map((action) => {
                                    const meta = getStatusMeta(action.status);
                                    return (
                                        <div key={action._id} style={{
                                            padding: 12,
                                            border: '1px solid #e2e8f0',
                                            borderRadius: 10,
                                            background: '#ffffff',
                                            boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: 8
                                        }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                                <div style={{ fontWeight: 600, color: '#0f172a', fontSize: 14 }}>
                                                    {action.device_name}
                                                </div>
                                                <Tag className={`ui-tag-${meta.color}`} style={{ fontSize: 11, padding: '2px 8px' }}>
                                                    {meta.label}
                                                </Tag>
                                            </div>
                                            <div style={{ fontSize: 12, color: '#64748b' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                    <span>Start:</span>
                                                    <span style={{ fontWeight: 500 }}>{action.start_date?.slice(0, 10)}</span>
                                                </div>
                                                {action.end_date && (
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2 }}>
                                                        <span>End:</span>
                                                        <span style={{ fontWeight: 500 }}>{action.end_date.slice(0, 10)}</span>
                                                    </div>
                                                )}
                                            </div>
                                            <div style={{ alignSelf: 'flex-end', marginTop: 4 }}>
                                                <Button
                                                    variant="ghost"
                                                    onClick={() => handleDelete(action._id)}
                                                    className="action-delete-btn"
                                                    style={{ padding: 6, height: 'auto', color: '#ef4444' }}
                                                >
                                                    <Trash2 size={14} />
                                                </Button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </Card>
                </div>
            </div>

            <Modal
                isOpen={modalOpen}
                onClose={() => setModalOpen(false)}
                title="Create Service Action"
                confirmText="Create"
                onConfirm={handleSave}
            >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div>
                        <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>Device</label>
                        <Select
                            showSearch
                            placeholder="Select device"
                            value={formState.deviceId}
                            onChange={(value) => setFormState(prev => ({ ...prev, deviceId: value }))}
                            options={devices.map(d => ({ value: d._id, label: d.name }))}
                            style={{ width: '100%' }}
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>Status</label>
                        <Select
                            placeholder="Select status"
                            value={formState.status}
                            onChange={(value) => setFormState(prev => ({ ...prev, status: value as ServiceStatus }))}
                            options={statusOptions}
                            style={{ width: '100%' }}
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>Start Date</label>
                        <Input
                            type="date"
                            value={formState.startDate || ''}
                            onChange={(e) => setFormState(prev => ({ ...prev, startDate: e.target.value }))}
                            style={{ width: '100%' }}
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>End Date</label>
                        <Input
                            type="date"
                            value={formState.endDate || ''}
                            onChange={(e) => setFormState(prev => ({ ...prev, endDate: e.target.value }))}
                            style={{ width: '100%' }}
                            min={formState.startDate || ''}
                        />
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default ServiceCalendar;
