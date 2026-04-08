import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import dayjs, { Dayjs } from 'dayjs';
import 'dayjs/locale/vi';
import 'dayjs/locale/en';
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
import { usePermissions } from '../../hooks/usePermissions';
import { useAppStore } from '../../store/useAppStore';
import '../../styles/admin/service-calendar/admin-service-calendar.css';
import '../../styles/ui.css';

type ActionFormState = {
    deviceId?: string;
    status?: ServiceStatus;
    startDate: string | null;
    endDate: string | null;
};

const ServiceCalendar: React.FC = () => {
    const { t, i18n } = useTranslation();
    const { addToast } = useToastStore();
    const { user } = useAppStore();
    const { hasPermission } = usePermissions(user?.role || null);
    const confirmPopup = useConfirmPopup();

    const canCreate = hasPermission('service.calendar.create');
    const canDelete = hasPermission('service.calendar.delete');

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
    const devicesFetchingRef = React.useRef(false);
    const actionsFetchingRef = React.useRef(false);

    const weeks = t('admin.calendar.weeks', { returnObjects: true }) as string[];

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

    useEffect(() => {
        (async () => {
            if (devicesFetchingRef.current) return;
            devicesFetchingRef.current = true;
            try {
                const res = await axiosClient.get('/srl/devices', { params: { limit: 10000 } }) as ApiResponse<DeviceRecord[]>;
                setDevices(Array.isArray(res.data) ? res.data : []);
            } catch (error) {
                console.error('Failed to load devices', error);
                setDevices([]);
            } finally {
                devicesFetchingRef.current = false;
            }
        })();
    }, []);

    const fetchActions = useCallback(async () => {
        if (actionsFetchingRef.current) return;
        actionsFetchingRef.current = true;
        try {
            const params: Record<string, string> = {};
            if (selectedDeviceId) params.device_id = selectedDeviceId;

            const startOfMonth = currentDate.startOf('month').subtract(7, 'day');
            const endOfMonth = currentDate.endOf('month').add(7, 'day');
            params.start_date = startOfMonth.format('YYYY-MM-DD');
            params.end_date = endOfMonth.format('YYYY-MM-DD');

            const res = await axiosClient.get('/srl/service-actions', { params }) as ApiResponse<ServiceActionRecord[]>;
            setActions(Array.isArray(res.data) ? res.data : []);
        } catch (error) {
            console.error('Failed to load service actions', error);
            setActions([]);
        } finally {
            actionsFetchingRef.current = false;
        }
    }, [selectedDeviceId, currentDate]);

    useEffect(() => {
        (async () => { await fetchActions(); })();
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
            addToast({ type: 'warning', title: t('admin.calendar.toast.validation_title'), description: t('admin.calendar.toast.validation_desc') });
            return;
        }

        if (formState.status === 'normal') {
            addToast({ type: 'warning', title: t('admin.calendar.toast.invalid_status_title'), description: t('admin.calendar.toast.invalid_status_desc') });
            return;
        }

        const start = dayjs(formState.startDate);
        const end = formState.endDate ? dayjs(formState.endDate) : null;

        if (end && end.isBefore(start, 'day')) {
            addToast({ type: 'warning', title: t('admin.calendar.toast.invalid_date_title'), description: t('admin.calendar.toast.invalid_date_desc') });
            return;
        }

        try {
            await axiosClient.post('/srl/service-actions', {
                device_id: formState.deviceId,
                status: formState.status,
                start_date: start.format('YYYY-MM-DD'),
                end_date: end?.format('YYYY-MM-DD')
            });
            addToast({ type: 'success', title: t('common.success'), description: t('admin.calendar.toast.create_success') });
            setModalOpen(false);
            fetchActions();
        } catch (error) {
            console.error('Save service action failed', error);
            addToast({ type: 'error', title: t('common.error'), description: t('admin.calendar.toast.create_error') });
        }
    };

    const handleDelete = (actionId: string) => {
        confirmPopup.confirmDelete({
            title: t('admin.calendar.toast.delete_title'),
            content: t('common.confirm_delete_content_generic'),
            onConfirm: async () => {
                try {
                    await axiosClient.delete(`/srl/service-actions/${actionId}`);
                    addToast({ type: 'success', title: t('common.success'), description: t('admin.calendar.toast.delete_success') });
                    fetchActions();
                } catch (error) {
                    console.error('Delete failed', error);
                    addToast({ type: 'error', title: t('common.error'), description: t('admin.calendar.toast.delete_error') });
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
                        placeholder={t('admin.calendar.filter_device')}
                        options={devices.map(d => ({ label: d.name, value: d._id }))}
                        value={selectedDeviceId}
                        onChange={setSelectedDeviceId}
                        showSearch
                        allowClear
                        className="service-filter-select service-filter-device"
                    />
                    <Select
                        placeholder={t('admin.calendar.filter_status')}
                        options={statusOptions}
                        value={selectedStatus}
                        onChange={(val) => setSelectedStatus(val as ServiceStatus)}
                        allowClear
                        className="service-filter-select service-filter-status"
                    />
                </div>
                {canCreate && (
                    <Button variant="primary" onClick={openCreateModal} className="service-create-btn">
                        <Plus size={16} />
                    </Button>
                )}
            </div>

            <div className="service-content-wrapper">
                {/* Calendar View */}
                <div className="service-calendar-main">
                    <Card className="service-calendar-card">
                        <div className="calendar-header">
                            <div className="calendar-month-nav">
                                <Button variant="outline" onClick={handlePrevMonth} className="calendar-nav-btn">
                                    <ChevronLeft size={16} />
                                </Button>
                                <div className="calendar-month-title">
                                    {currentDate.locale(i18n.language).format('MMMM YYYY')}
                                </div>
                                <Button variant="outline" onClick={handleNextMonth} className="calendar-nav-btn">
                                    <ChevronRight size={16} />
                                </Button>
                                <Button variant="ghost" size="small" onClick={handleToday} className="calendar-today-btn">{t('admin.calendar.today')}</Button>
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
                                                        <div key={action._id} className={`calendar-event-badge status-${meta.color}`}>
                                                            {action.device_name || 'Device'}
                                                        </div>
                                                    );
                                                })}
                                                {dayActions.length > 3 && (
                                                    <div className="service-more-label">{t('admin.calendar.more_events', { count: dayActions.length - 3 })}</div>
                                                )}
                                            </div>

                                            {/* Mobile: Dots */}
                                            <div className="calendar-event-dots">
                                                {dayActions.map((action, i) => {
                                                    if (i > 5) return null;
                                                    const meta = getStatusMeta(action.status);
                                                    return <div key={action._id} className={`calendar-event-dot status-${meta.color}`} />;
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
                    <Card title={t('admin.calendar.actions_for', { date: i18n.language === 'vi' ? selectedDate.format('DD/MM/YYYY') : selectedDate.locale('en').format('MMM D, YYYY') })} className="service-sidebar-card">
                        {actionsForSelectedDate.length === 0 ? (
                            <div className="ui-empty">
                                <div className="ui-empty-illustration service-sidebar-empty-icon">
                                    <CalendarIcon size={20} color="#94a3b8" />
                                </div>
                                <div className="ui-empty-text">{t('admin.calendar.no_actions')}</div>
                                {canCreate && (
                                    <Button variant="outline" size="small" onClick={openCreateModal} className="service-sidebar-schedule-btn">
                                        <Plus size={14} /> {t('admin.calendar.schedule_action')}
                                    </Button>
                                )}
                            </div>
                        ) : (
                            <div className="service-action-list">
                                {actionsForSelectedDate.map((action) => {
                                    const meta = getStatusMeta(action.status);
                                    return (
                                        <div key={action._id} className="service-action-card">
                                            <div className="service-action-card-header">
                                                <div className="service-action-card-name">{action.device_name}</div>
                                                <Tag className={`ui-tag-${meta.color}`}>{meta.label}</Tag>
                                            </div>
                                            <div className="service-action-card-dates">
                                                <div className="service-action-date-row">
                                                    <span>{t('admin.calendar.start_label')}:</span>
                                                    <span className="service-action-date-value">{action.start_date?.slice(0, 10)}</span>
                                                </div>
                                                {action.end_date && (
                                                    <div className="service-action-date-row">
                                                        <span>{t('admin.calendar.end_label')}:</span>
                                                        <span className="service-action-date-value">{action.end_date.slice(0, 10)}</span>
                                                    </div>
                                                )}
                                            </div>
                                            {canDelete && (
                                                <div className="service-action-card-footer">
                                                    <Button
                                                        variant="ghost"
                                                        onClick={() => handleDelete(action._id)}
                                                        className="service-action-delete-btn"
                                                    >
                                                        <Trash2 size={14} />
                                                    </Button>
                                                </div>
                                            )}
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
                title={t('admin.calendar.create_action')}
                confirmText={t('admin.calendar.create')}
                onConfirm={handleSave}
            >
                <div className="service-modal-form">
                    <div>
                        <label className="service-form-label">{t('admin.calendar.form.device')}</label>
                        <Select
                            showSearch
                            placeholder={t('admin.calendar.form.device_placeholder')}
                            value={formState.deviceId}
                            onChange={(value) => setFormState(prev => ({ ...prev, deviceId: value }))}
                            options={devices.map(d => ({ value: d._id, label: d.name }))}
                            className="service-form-select"
                        />
                    </div>
                    <div>
                        <label className="service-form-label">{t('admin.calendar.form.status')}</label>
                        <Select
                            placeholder={t('admin.calendar.form.status_placeholder')}
                            value={formState.status}
                            onChange={(value) => setFormState(prev => ({ ...prev, status: value as ServiceStatus }))}
                            options={statusOptions}
                            className="service-form-select"
                        />
                    </div>
                    <div>
                        <label className="service-form-label">{t('admin.calendar.form.start_date')}</label>
                        <Input
                            type="date"
                            value={formState.startDate || ''}
                            onChange={(e) => setFormState(prev => ({ ...prev, startDate: e.target.value }))}
                            className="service-form-input"
                        />
                    </div>
                    <div>
                        <label className="service-form-label">{t('admin.calendar.form.end_date')}</label>
                        <Input
                            type="date"
                            value={formState.endDate || ''}
                            onChange={(e) => setFormState(prev => ({ ...prev, endDate: e.target.value }))}
                            className="service-form-input"
                            min={formState.startDate || ''}
                        />
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default ServiceCalendar;
