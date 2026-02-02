import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Edit3, Plus, RefreshCw, Search, Trash2, Upload, X, Monitor, Settings } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import SmartImport from './SmartImport';
import { formatDate, truncateText } from '../../utils/commonHelpers';
import AppPagination from '../../components/common/AppPagination';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { useNotify } from '../../hooks/useNotify';
import Card from '../../components/ui/Card';
import Tag from '../../components/ui/Tag';
import { SimpleTable, type ColumnType } from '../../components/common/SimpleTable';
import '../../styles/simple-table.css';
import '../../styles/device-list.css';
import '../../styles/admin-contract-overview.css';
import type { Device, ApiResponse } from '../../types/device';
import ImagePreviewModal from '../../components/common/ImagePreviewModal';
import DeviceFilter from '../../components/common/DeviceFilter';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;
const STORAGE_KEY_VISIBLE_COLUMNS = 'device_list_visible_columns';

type Breakpoints = {
    sm: boolean;
    md: boolean;
};

const useBreakpoints = (): Breakpoints => {
    const [state, setState] = useState<Breakpoints>({
        sm: false,
        md: false,
    });

    useEffect(() => {
        const smQuery = window.matchMedia('(min-width: 576px)');
        const mdQuery = window.matchMedia('(min-width: 768px)');

        const update = () => {
            setState({
                sm: smQuery.matches,
                md: mdQuery.matches,
            });
        };

        update();

        smQuery.addEventListener?.('change', update);
        mdQuery.addEventListener?.('change', update);

        return () => {
            smQuery.removeEventListener?.('change', update);
            mdQuery.removeEventListener?.('change', update);
        };
    }, []);

    return state;
};

const getImageUrl = (path?: string): string => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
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

const getDaysRemaining = (endDateValue: string): number | null => {
    if (!endDateValue) return null;
    const end = parseDateSafe(endDateValue);
    if (!end) return null;
    const today = new Date();
    const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    const diffMs = end.getTime() - todayUTC;
    return Math.floor(diffMs / (1000 * 60 * 60 * 24));
};

const DeviceList: React.FC = () => {
    const [devices, setDevices] = useState<Device[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchValue, setSearchValue] = useState('');
    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 20,
        total: 0,
    });
    const [useClientPagination, setUseClientPagination] = useState(false);
    const [sortState, setSortState] = useState<{ columnKey?: string; order?: 'ascend' | 'descend' }>({});
    const [showActions, setShowActions] = useState(false);
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [filterState, setFilterState] = useState<Record<string, string[]>>({});
    const [showColumnMenu, setShowColumnMenu] = useState(false);
    const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => {
        const saved = localStorage.getItem(STORAGE_KEY_VISIBLE_COLUMNS);
        if (saved) {
            try {
                return new Set(JSON.parse(saved));
            } catch {
                return new Set();
            }
        }
        return new Set();
    });

    const screens = useBreakpoints();
    const isMobile = !screens.md;
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { confirm, confirmDelete } = useConfirmPopup();
    const { notify, contextHolder } = useNotify();

    const handleColumnVisibilityChange = (columnKey: string, checked: boolean) => {
        const newVisibleColumns = new Set(visibleColumns);
        if (checked) {
            newVisibleColumns.add(columnKey);
        } else {
            newVisibleColumns.delete(columnKey);
        }
        setVisibleColumns(newVisibleColumns);
        localStorage.setItem(STORAGE_KEY_VISIBLE_COLUMNS, JSON.stringify(Array.from(newVisibleColumns)));
    };

    const handleSelectAll = (allKeys: string[]) => {
        const newSet = new Set(allKeys);
        setVisibleColumns(newSet);
        localStorage.setItem(STORAGE_KEY_VISIBLE_COLUMNS, JSON.stringify(Array.from(newSet)));
    };

    const handleDeselectAll = () => {
        setVisibleColumns(new Set());
        localStorage.setItem(STORAGE_KEY_VISIBLE_COLUMNS, JSON.stringify([]));
    };

    // Close menu when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as HTMLElement;
            if (!target.closest('.column-menu-container') && !target.closest('.column-menu-trigger')) {
                setShowColumnMenu(false);
            }
        };

        if (showColumnMenu) {
            document.addEventListener('click', handleClickOutside);
        }
        return () => {
            document.removeEventListener('click', handleClickOutside);
        };
    }, [showColumnMenu]);

    const fetchDevices = async (
        page = 1,
        pageSize = 20,
        searchText = searchValue,
        fetchAll = false,
        viewPageSize?: number,
    ) => {
        setLoading(true);
        try {
            const fetchLimit = fetchAll ? pageSize : pageSize;
            const skip = fetchAll ? 0 : (page - 1) * pageSize;
            const response = await axiosClient.get<ApiResponse<Device[]>>('/srl/devices', {
                params: {
                    skip,
                    limit: fetchLimit,
                    ...(searchText ? { search: searchText } : {}),
                },
            });
            const apiResponse = response as unknown as ApiResponse<Device[]>;

            if (apiResponse.success && Array.isArray(apiResponse.data)) {
                setDevices(apiResponse.data);

                const countResponse = await axiosClient.get<ApiResponse<{ count: number }>>('/srl/devices/count', {
                    params: searchText ? { search: searchText } : undefined,
                });
                const countApiResponse = countResponse as unknown as ApiResponse<{ count: number }>;
                const total = countApiResponse.success ? countApiResponse.data.count : apiResponse.data.length;

                setPagination((prev) => ({
                    ...prev,
                    current: page,
                    pageSize: fetchAll ? (viewPageSize ?? prev.pageSize) : pageSize,
                    total,
                }));
                setUseClientPagination(fetchAll);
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

    const handleDelete = async (id: string) => {
        setLoading(true);
        try {
            await axiosClient.delete(`/srl/devices/${id}`);
            notify('success', t('common.delete', 'Delete'), t('cmp.device_list.delete_success', 'Deleted successfully'));
            const page = useClientPagination ? 1 : pagination.current;
            fetchDevices(page, pagination.pageSize, searchValue);
        } catch (error) {
            console.error('Delete device failed', error);
            notify('error', t('common.error'), t('common.error'));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDevices(pagination.current, pagination.pageSize);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleSearch = (value: string) => {
        const trimmed = value.trim();
        setSearchValue(trimmed);
        fetchDevices(1, pagination.pageSize, trimmed);
        setUseClientPagination(false);
    };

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

    const getServiceStatusMeta = (value?: string): { tone?: React.ComponentProps<typeof Tag>['tone']; label: string } | null => {
        if (!value) return null;
        switch (value) {
            case 'normal':
                return { tone: 'green', label: t('cmp.device_list.service_status_normal') };
            case 'active':
                return { tone: 'green', label: t('cmp.device_list.service_status_active') };
            case 'replaced':
                return { tone: 'blue', label: t('cmp.device_list.service_status_replaced') };
            case 'exchanged':
                return { tone: 'purple', label: t('cmp.device_list.service_status_exchanged') };
            case 'repaired':
                return { tone: 'orange', label: t('cmp.device_list.service_status_repaired') };
            default:
                return { label: value };
        }
    };

    const filteredDevices = useMemo(() => {
        let result = devices;
        // Filter by Brand
        if (filterState['brand'] && filterState['brand'].length > 0) {
            result = result.filter(d => filterState['brand'].includes(d.brand || ''));
        }
        // Filter by Category (if available in attributes or root)
        // Note: SRL devices might not have 'category' at root, check types.
        // Assuming 'category' exists or is mapped.
        if (filterState['category'] && filterState['category'].length > 0) {
            result = result.filter(d => filterState['category'].includes(d.category || ''));
        }
        return result;
    }, [devices, filterState]);

    const sortedDevices = useMemo(() => {
        if (!useClientPagination) return filteredDevices;
        if (sortState.columnKey !== 'days_remaining' || !sortState.order) return filteredDevices;
        const copy = [...filteredDevices];
        copy.sort((a, b) => {
            const endA = getSpecValue(a, 'End Date') || getSpecValue(a, 'end_date');
            const endB = getSpecValue(b, 'End Date') || getSpecValue(b, 'end_date');
            const daysA = getDaysRemaining(endA);
            const daysB = getDaysRemaining(endB);
            const daysAVal = daysA === null ? Number.POSITIVE_INFINITY : daysA;
            const daysBVal = daysB === null ? Number.POSITIVE_INFINITY : daysB;
            return sortState.order === 'descend' ? daysBVal - daysAVal : daysAVal - daysBVal;
        });
        return copy;
    }, [filteredDevices, sortState, useClientPagination]);

    const pagedDevices = useMemo(() => {
        if (!useClientPagination) return filteredDevices;
        const start = (pagination.current - 1) * pagination.pageSize;
        return sortedDevices.slice(start, start + pagination.pageSize);
    }, [filteredDevices, pagination.current, pagination.pageSize, sortedDevices, useClientPagination]);



    const handleSortDays = () => {
        const nextOrder = sortState.order === 'ascend' ? 'descend' : sortState.order === 'descend' ? undefined : 'ascend';
        setSortState({ columnKey: 'days_remaining', order: nextOrder });

        if (!nextOrder) {
            setUseClientPagination(false);
            fetchDevices(pagination.current, pagination.pageSize, searchValue);
            return;
        }

        const totalToFetch = pagination.total || pagination.pageSize;
        fetchDevices(1, totalToFetch, searchValue, true, pagination.pageSize);
    };

    const totalLabel = t('client.product_list.items') || 'items';

    const generatedColumns = useMemo<ColumnType<Device>[]>(() => {
        const baseColumns: ColumnType<Device>[] = [
            {
                title: t('cmp.device_list.image'),
                key: 'image',
                width: 80,
                render: (_value, record) => {
                    const primaryImage = getPrimaryImage(record);
                    const imgSrc = primaryImage ? getImageUrl(primaryImage) : '/images/customer-logo.png';
                    return (
                        <img
                            src={imgSrc}
                            alt={record.name}
                            className={`device-list-image-preview ${isMobile ? 'mobile' : 'desktop'}`}
                            style={{ cursor: 'pointer' }}
                            onClick={() => setPreviewImage(imgSrc)}
                            onError={(e) => {
                                const target = e.target as HTMLImageElement;
                                if (target.src !== window.location.origin + '/images/customer-logo.png') {
                                    target.src = '/images/customer-logo.png';
                                }
                            }}
                        />
                    );
                },
            },
            {
                title: t('cmp.device_list.device_name'),
                key: 'name',
                render: (_value, record) => {
                    const end = getSpecValue(record, 'End Date') || getSpecValue(record, 'end_date');
                    const days = getDaysRemaining(end);
                    let daysTone: React.ComponentProps<typeof Tag>['tone'] = 'green';
                    let daysLabel = t('cmp.device_list.active', { days });
                    if (days === null) {
                        daysTone = 'neutral';
                        daysLabel = '-';
                    } else if (days < 0) {
                        daysTone = 'red';
                        daysLabel = t('cmp.device_list.expired');
                    } else if (days <= 90) {
                        daysTone = 'orange';
                        daysLabel = t('cmp.device_list.expiring_soon', { days });
                    }
                    const statusLabel = days === null
                        ? t('cmp.device_list.status_unknown')
                        : days < 0
                            ? t('cmp.device_list.expired')
                            : days <= 90
                                ? t('cmp.device_list.expiring_label')
                                : t('cmp.device_list.active_short');
                    const statusTone: React.ComponentProps<typeof Tag>['tone'] =
                        days === null ? 'neutral' : days < 0 ? 'red' : days <= 90 ? 'orange' : 'green';

                    // Extract additional info for mobile view
                    const contractId = isMobile ? (getSpecValue(record, 'Contract ID') || getSpecValue(record, 'contract_id')) : null;
                    const serial = isMobile ? (getSpecValue(record, 'Serial Number') || getSpecValue(record, 'serial_number')) : null;
                    const slaDetail = isMobile ? (getSpecValue(record, 'Service Level Agreement') || getSpecValue(record, 'SLA') || getSpecValue(record, 'service_level_agreement') || getSpecValue(record, 'sla')) : null;

                    return (
                        <div>
                            <button
                                type="button"
                                className={`device-list-name-link ${isMobile ? 'mobile' : 'desktop'}`}
                                onClick={() => navigate(`/admin/srl/devices/${record._id}`)}
                                title={record.name}
                            >
                                {record.name}
                            </button>
                            {(record.brand || record.category) && (
                                <div className="device-list-tags">
                                    {record.brand && <Tag tone="blue">{record.brand}</Tag>}
                                    {record.category && <Tag tone="green">{record.category}</Tag>}
                                </div>
                            )}
                            {isMobile && (
                                <div className="device-list-mobile-info">
                                    <div className="device-list-mobile-tags">
                                        <Tag tone={daysTone}>{daysLabel}</Tag>
                                        <Tag tone={statusTone}>{statusLabel}</Tag>
                                    </div>

                                    {(contractId || serial || slaDetail) && (
                                        <div className="device-list-mobile-details">
                                            {contractId && (
                                                <div className="device-list-mobile-detail-row">
                                                    <span className="device-list-mobile-label">{t('cmp.device_list.contract')}:</span>
                                                    <span className="device-list-mobile-value">{contractId}</span>
                                                </div>
                                            )}
                                            {serial && (
                                                <div className="device-list-mobile-detail-row">
                                                    <span className="device-list-mobile-label">{t('cmp.device_list.serial')}:</span>
                                                    <span className="device-list-mobile-value">{serial}</span>
                                                </div>
                                            )}
                                            {slaDetail && (
                                                <div className="device-list-mobile-detail-row">
                                                    <span className="device-list-mobile-label">SLA:</span>
                                                    <span className="device-list-mobile-value">{slaDetail}</span>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                },
            },
        ];

        if (!isMobile) {
            baseColumns.push(
                {
                    title: t('cmp.device_list.contract'),
                    key: 'contract',
                    render: (_value, record) => {
                        const contractId = getSpecValue(record, 'Contract ID') || getSpecValue(record, 'contract_id');
                        const dealName = getSpecValue(record, 'Deal Name') || getSpecValue(record, 'deal_name');
                        return (
                            <div className="device-list-spec-container">
                                <span className="device-list-code-text">{contractId || '-'}</span>
                                <span className="device-list-muted">{dealName || '-'}</span>
                            </div>
                        );
                    },
                },
                {
                    title: t('cmp.device_list.serial'),
                    key: 'serial',
                    render: (_value, record) => {
                        const serial = getSpecValue(record, 'Serial Number') || getSpecValue(record, 'serial_number');
                        return <span className="device-list-muted">{serial || '-'}</span>;
                    },
                },
                {
                    title: 'SLA',
                    key: 'sla',
                    render: (_value, record) => {
                        const slaDetail = getSpecValue(record, 'Service Level Agreement') || getSpecValue(record, 'SLA') || getSpecValue(record, 'service_level_agreement') || getSpecValue(record, 'sla');
                        const year = getSpecValue(record, 'Maintenance Year') || getSpecValue(record, 'year') || getSpecValue(record, 'maintenance_year');
                        return (
                            <div className="device-list-spec-container">
                                <span>{slaDetail || '-'}</span>
                                {year && <span className="device-list-muted">{year}</span>}
                            </div>
                        );
                    },
                },
                {
                    title: t('cmp.device_list.timeline'),
                    key: 'timeline',
                    render: (_value, record) => {
                        const start = getSpecValue(record, 'Start Date') || getSpecValue(record, 'start_date');
                        const end = getSpecValue(record, 'End Date') || getSpecValue(record, 'end_date');
                        const startText = start ? formatDate(start) : '-';
                        const endText = end ? formatDate(end) : '-';
                        return (
                            <div className="device-list-timeline-container">
                                <span className="device-list-muted">Start: {startText}</span>
                                <span className="device-list-muted">End: {endText}</span>
                            </div>
                        );
                    },
                },
                {
                    title: (
                        <div onClick={handleSortDays} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
                            {t('cmp.device_list.days_remaining')}
                            {sortState.order === 'ascend' && <ChevronUp size={14} />}
                            {sortState.order === 'descend' && <ChevronDown size={14} />}
                        </div>
                    ),
                    key: 'days_remaining',
                    render: (_value, record) => {
                        const end = getSpecValue(record, 'End Date') || getSpecValue(record, 'end_date');
                        const days = getDaysRemaining(end);
                        let daysTone: React.ComponentProps<typeof Tag>['tone'] = 'green';
                        let daysLabel = t('cmp.device_list.active', { days });
                        if (days === null) {
                            daysTone = 'neutral';
                            daysLabel = '-';
                        } else if (days < 0) {
                            daysTone = 'red';
                            daysLabel = t('cmp.device_list.expired');
                        } else if (days <= 90) {
                            daysTone = 'orange';
                            daysLabel = t('cmp.device_list.expiring_soon', { days });
                        }
                        return <Tag tone={daysTone} style={{ whiteSpace: 'nowrap' }}>{daysLabel}</Tag>;
                    },
                },
                {
                    title: t('cmp.device_list.status'),
                    key: 'status',
                    render: (_value, record) => {
                        const end = getSpecValue(record, 'End Date') || getSpecValue(record, 'end_date');
                        const days = getDaysRemaining(end);
                        const statusLabel = days === null
                            ? t('cmp.device_list.status_unknown')
                            : days < 0
                                ? t('cmp.device_list.expired')
                                : days <= 90
                                    ? t('cmp.device_list.expiring_label')
                                    : t('cmp.device_list.active_short');
                        const statusTone: React.ComponentProps<typeof Tag>['tone'] =
                            days === null ? 'neutral' : days < 0 ? 'red' : days <= 90 ? 'orange' : 'green';
                        return <Tag tone={statusTone}>{statusLabel}</Tag>;
                    },
                },
                {
                    title: t('cmp.device_list.service_status'),
                    key: 'service_status',
                    render: (_value, record) => {
                        const serviceMeta = getServiceStatusMeta(record.service_status);
                        return serviceMeta ? <Tag tone={serviceMeta.tone}>{serviceMeta.label}</Tag> : <span className="device-list-muted">-</span>;
                    },
                },
                {
                    title: t('cmp.device_list.note'),
                    key: 'note',
                    render: (_value, record) => {
                        const note = getSpecValue(record, 'Note') || getSpecValue(record, 'note');
                        const preview = note ? truncateText(note, 60) : '-';
                        return <span className="device-list-muted" title={note || '-'}>{preview}</span>;
                    },
                }
            );
        }

        if (showActions) {
            baseColumns.push({
                title: t('cmp.device_list.actions'),
                key: 'actions',
                render: (_value, record) => (
                    <div className="device-list-actions">
                        <button
                            type="button"
                            className="ui-button ui-button-ghost"
                            onClick={() => navigate(`/admin/srl/devices/${record._id}/edit`)}
                            title={t('common.edit')}
                        >
                            <Edit3 size={16} />
                        </button>
                        <button
                            type="button"
                            className="ui-button ui-button-ghost ui-button-danger"
                            onClick={() =>
                                confirmDelete({
                                    title: t('common.confirm_delete'),
                                    content: t('cmp.device_list.delete_confirm', { name: record.name, defaultValue: `Delete ${record.name}?` }),
                                    onConfirm: () => handleDelete(record._id),
                                })
                            }
                            title={t('common.delete')}
                        >
                            <Trash2 size={16} />
                        </button>
                    </div>
                ),
            });
        }

        return baseColumns;
    }, [isMobile, showActions, t, navigate, confirmDelete, sortState.order]);

    useEffect(() => {
        if (visibleColumns.size === 0 && generatedColumns.length > 0) {
            // Filter out 'actions' from default persistence if desired, or include all
            const allKeys = generatedColumns
                .filter(c => c.key !== 'actions') // Exclude actions from storage/generic visibility
                .map(c => c.key as string);

            setVisibleColumns(new Set(allKeys));
        }
    }, [generatedColumns, visibleColumns.size]);

    const columns = useMemo(() => {
        if (isMobile) return generatedColumns;
        return generatedColumns.filter(col => {
            if (col.key === 'actions') return true; // Always show actions if generated
            return visibleColumns.has(col.key as string);
        });
    }, [generatedColumns, visibleColumns, isMobile]);

    return (
        <div className={`device-list-container ${isMobile ? 'is-mobile' : ''}`}>
            {contextHolder}
            <Card
                title={
                    <div className="device-list-title-wrapper">
                        <div className="device-list-title-icon">
                            <Monitor size={18} />
                        </div>
                        <div>
                            <h2>{t('common.cmp')}</h2>
                            <p>{t('cmp.device_list.subtitle', 'Manage your device inventory')}</p>
                        </div>
                    </div>
                }
                className="device-list-card"
                extra={
                    <div className="device-list-toolbar">
                        {showActions && (
                            <div className="device-list-toolbar-group">
                                <button
                                    type="button"
                                    className="ui-button ui-button-primary"
                                    onClick={() => navigate('/admin/srl/devices/manual')}
                                    title={t('cmp.device_list.add_manual')}
                                >
                                    <Plus size={16} />
                                </button>
                                <button
                                    type="button"
                                    className="ui-button ui-button-outline"
                                    onClick={() =>
                                        confirm({
                                            title: t('common.confirm', 'Confirm'),
                                            content: t('common.refresh', 'Refresh list?'),
                                            onConfirm: () => fetchDevices(pagination.current, pagination.pageSize, searchValue),
                                        })
                                    }
                                    title={t('common.refresh')}
                                >
                                    <RefreshCw size={16} />
                                </button>
                                <SmartImport
                                    onSuccess={() => fetchDevices(1, pagination.pageSize, searchValue)}
                                    trigger={
                                        <button
                                            type="button"
                                            className="ui-button ui-button-outline"
                                        >
                                            <Upload size={16} />
                                        </button>
                                    }
                                />
                            </div>
                        )}
                        {!isMobile && (
                            <div className="admin-contract-overview-settings-wrapper" style={{ marginRight: 8 }}>
                                <button
                                    type="button"
                                    className={`ui-button ui-button-outline column-menu-trigger`}
                                    onClick={() => setShowColumnMenu(!showColumnMenu)}
                                    title={t('common.column_settings', 'Column Settings')}
                                >
                                    <Settings size={16} />
                                </button>

                                {showColumnMenu && (
                                    <div className="admin-contract-dropdown">
                                        <div className="admin-contract-dropdown-header">
                                            <span className="admin-contract-dropdown-title">{t('common.columns', 'Columns')}</span>
                                            <div className="admin-contract-dropdown-actions">
                                                <button
                                                    type="button"
                                                    onClick={() => handleSelectAll(generatedColumns.filter(c => c.key !== 'actions').map(c => c.key as string))}
                                                    className="admin-contract-dropdown-action-btn is-select"
                                                >
                                                    {t('common.select_all', 'Select All')}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={handleDeselectAll}
                                                    className="admin-contract-dropdown-action-btn is-deselect"
                                                >
                                                    {t('common.deselect_all', 'Deselect All')}
                                                </button>
                                            </div>
                                        </div>
                                        <div className="admin-contract-dropdown-list">
                                            {generatedColumns
                                                .filter(col => col.key !== 'actions')
                                                .map(col => (
                                                    <label
                                                        key={col.key}
                                                        className="admin-contract-dropdown-item"
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={visibleColumns.has(col.key as string)}
                                                            onChange={(e) => handleColumnVisibilityChange(col.key as string, e.target.checked)}
                                                            style={{ cursor: 'pointer', accentColor: 'var(--accent)' }}
                                                        />
                                                        {col.title}
                                                    </label>
                                                ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                        <div className="device-list-search">
                            <input
                                className="device-list-search-input"
                                value={searchValue}
                                placeholder={t('cmp.device_list.search_placeholder')}
                                onChange={(event) => {
                                    const nextValue = event.target.value;
                                    setSearchValue(nextValue);
                                    if (!nextValue.trim()) {
                                        fetchDevices(1, pagination.pageSize, '');
                                    }
                                }}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter') {
                                        handleSearch(searchValue);
                                    }
                                }}
                            />
                            {searchValue && (
                                <button
                                    type="button"
                                    className="device-list-search-clear"
                                    onClick={() => {
                                        setSearchValue('');
                                        fetchDevices(1, pagination.pageSize, '');
                                    }}
                                >
                                    <X size={14} />
                                </button>
                            )}
                            <button
                                type="button"
                                className="device-list-search-btn"
                                onClick={() => handleSearch(searchValue)}
                            >
                                <Search size={16} />
                            </button>
                        </div>
                        <button
                            type="button"
                            className="device-list-toggle"
                            onClick={() => setShowActions(!showActions)}
                            title={showActions ? t('common.hide_actions') : t('common.show_actions')}
                        >
                            {showActions ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
                        </button>
                    </div>
                }
            >
                <div className="px-5 pb-2">
                    <DeviceFilter
                        filterGroups={[
                            {
                                key: 'brand',
                                label: t('common.brand', 'Thương hiệu'),
                                type: 'select',
                                options: Array.from(new Set(devices.map(d => d.brand).filter(Boolean))).map(b => ({
                                    label: b || 'Unknown',
                                    value: b || ''
                                }))
                            },
                            {
                                key: 'category',
                                label: t('common.category', 'Danh mục'),
                                type: 'select',
                                options: Array.from(new Set(devices.map(d => d.category).filter(Boolean))).map(c => ({
                                    label: c || 'Unknown',
                                    value: c || ''
                                }))
                            }
                        ]}
                        selectedFilters={filterState}
                        onFilterChange={(key, values) => {
                            setFilterState(prev => ({ ...prev, [key]: values }));
                        }}
                        onClearFilters={() => {
                            setFilterState({});
                        }}
                    />
                </div>

                <SimpleTable
                    columns={columns}
                    dataSource={pagedDevices}
                    loading={loading}
                    rowKey="_id"
                    pagination={false}
                    emptyText={t('common.no_data', 'No data')}
                />
                <AppPagination
                    current={pagination.current}
                    pageSize={pagination.pageSize}
                    total={useClientPagination ? devices.length : pagination.total}
                    showSizeChanger={!isMobile}
                    showQuickJumper={!isMobile}
                    showTotal={(total, range) =>
                        isMobile ? `${total} ${totalLabel}` : `${range[0]}-${range[1]} of ${total} ${totalLabel}`}
                    onChange={(page, pageSize) => {
                        if (useClientPagination) {
                            setPagination((prev) => ({
                                ...prev,
                                current: page,
                                pageSize: pageSize || prev.pageSize,
                            }));
                        } else {
                            fetchDevices(page, pageSize || pagination.pageSize, searchValue);
                        }
                    }}
                    size={isMobile ? 'small' : 'default'}
                    align={isMobile ? 'center' : 'right'}
                />
            </Card>

            <ImagePreviewModal
                visible={!!previewImage}
                src={previewImage}
                onClose={() => setPreviewImage(null)}
            />
        </div >
    );
};

export default DeviceList;
