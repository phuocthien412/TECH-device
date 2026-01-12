import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Edit3, Plus, RefreshCw, Search, Trash2, Upload, X } from 'lucide-react';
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
import '../../styles/simple-table.css';
import '../../styles/device-list.css';
import type { Device, ApiResponse } from '../../types/device';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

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
    const screens = useBreakpoints();
    const isMobile = !screens.md;
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { confirm, confirmDelete } = useConfirmPopup();
    const { notify, contextHolder } = useNotify();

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
            const response = await axiosClient.get<ApiResponse<Device[]>>('/cmp/devices', {
                params: {
                    skip,
                    limit: fetchLimit,
                    ...(searchText ? { search: searchText } : {}),
                },
            });
            const apiResponse = response as unknown as ApiResponse<Device[]>;

            if (apiResponse.success && Array.isArray(apiResponse.data)) {
                setDevices(apiResponse.data);

                const countResponse = await axiosClient.get<ApiResponse<{ count: number }>>('/cmp/devices/count', {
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
            await axiosClient.delete(`/cmp/devices/${id}`);
            notify('success', t('common.success'), t('common.success'));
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

    const sortedDevices = useMemo(() => {
        if (!useClientPagination) return devices;
        if (sortState.columnKey !== 'days_remaining' || !sortState.order) return devices;
        const copy = [...devices];
        copy.sort((a, b) => {
            const endA = getSpecValue(a, 'End Date') || getSpecValue(a, 'end_date');
            const endB = getSpecValue(b, 'End Date') || getSpecValue(b, 'end_date');
            const daysA = getDaysRemaining(endA);
            const daysB = getDaysRemaining(endB);
            const normalizedA = daysA === null ? Number.POSITIVE_INFINITY : daysA;
            const normalizedB = daysB === null ? Number.POSITIVE_INFINITY : daysB;
            return sortState.order === 'descend' ? normalizedB - normalizedA : normalizedA - normalizedB;
        });
        return copy;
    }, [devices, sortState, useClientPagination]);

    const pagedDevices = useMemo(() => {
        if (!useClientPagination) return devices;
        const start = (pagination.current - 1) * pagination.pageSize;
        return sortedDevices.slice(start, start + pagination.pageSize);
    }, [devices, pagination.current, pagination.pageSize, sortedDevices, useClientPagination]);

    const columnCount = useMemo(() => {
        if (isMobile) return showActions ? 3 : 2;
        return showActions ? 11 : 10;
    }, [isMobile, showActions]);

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

    return (
        <div className={`device-list-container ${isMobile ? 'is-mobile' : ''}`}>
            {contextHolder}
            <Card
                title={<span className="device-list-title">{t('common.cmp')}</span>}
                className="device-list-card"
                extra={
                    <div className="device-list-toolbar">
                        {showActions && (
                            <div className="device-list-toolbar-group">
                                <button
                                    type="button"
                                    className="ui-button ui-button-primary"
                                    onClick={() => navigate('/admin/cmp/devices/manual')}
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
                <div className="device-list-table">
                    <table className="simple-table">
                        <thead>
                            <tr>
                                <th>{t('cmp.device_list.image')}</th>
                                <th>{t('cmp.device_list.device_name')}</th>
                                {!isMobile && <th>{t('cmp.device_list.contract')}</th>}
                                {!isMobile && <th>{t('cmp.device_list.serial')}</th>}
                                {!isMobile && <th>SLA</th>}
                                {!isMobile && <th>{t('cmp.device_list.timeline')}</th>}
                                {!isMobile && (
                                    <th>
                                        <button type="button" className="device-list-sort" onClick={handleSortDays}>
                                            {t('cmp.device_list.days_remaining')}
                                            {sortState.order === 'ascend' && <ChevronUp size={14} />}
                                            {sortState.order === 'descend' && <ChevronDown size={14} />}
                                        </button>
                                    </th>
                                )}
                                {!isMobile && <th>{t('cmp.device_list.status')}</th>}
                                {!isMobile && <th>{t('cmp.device_list.service_status')}</th>}
                                {!isMobile && <th>{t('cmp.device_list.note')}</th>}
                                {showActions && <th>{t('cmp.device_list.actions')}</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={columnCount} className="simple-table-loading">
                                        {t('common.loading', 'Loading')}
                                    </td>
                                </tr>
                            ) : pagedDevices.length === 0 ? (
                                <tr>
                                    <td colSpan={columnCount} className="simple-table-empty">
                                        {t('common.no_data', 'No data')}
                                    </td>
                                </tr>
                            ) : (
                                pagedDevices.map((record) => {
                                    const primaryImage = getPrimaryImage(record);
                                    const imgSrc = primaryImage ? getImageUrl(primaryImage) : '/images/customer-logo.png';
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
                                    const serviceMeta = getServiceStatusMeta(record.service_status);
                                    const contractId = getSpecValue(record, 'Contract ID') || getSpecValue(record, 'contract_id');
                                    const dealName = getSpecValue(record, 'Deal Name') || getSpecValue(record, 'deal_name');
                                    const serial = getSpecValue(record, 'Serial Number') || getSpecValue(record, 'serial_number');
                                    const slaDetail = getSpecValue(record, 'Service Level Agreement') || getSpecValue(record, 'SLA') || getSpecValue(record, 'service_level_agreement') || getSpecValue(record, 'sla');
                                    const year = getSpecValue(record, 'Maintenance Year') || getSpecValue(record, 'year') || getSpecValue(record, 'maintenance_year');
                                    const start = getSpecValue(record, 'Start Date') || getSpecValue(record, 'start_date');
                                    const startText = start ? formatDate(start) : '-';
                                    const endText = end ? formatDate(end) : '-';
                                    const note = getSpecValue(record, 'Note') || getSpecValue(record, 'note');
                                    const preview = note ? truncateText(note, 60) : '-';

                                    return (
                                        <tr key={record._id}>
                                            <td>
                                                <img
                                                    src={imgSrc}
                                                    alt={record.name}
                                                    className={`device-list-image-preview ${isMobile ? 'mobile' : 'desktop'}`}
                                                    onError={(e) => {
                                                        const target = e.target as HTMLImageElement;
                                                        if (target.src !== window.location.origin + '/images/customer-logo.png') {
                                                            target.src = '/images/customer-logo.png';
                                                        }
                                                    }}
                                                />
                                            </td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className={`device-list-name-link ${isMobile ? 'mobile' : 'desktop'}`}
                                                    onClick={() => navigate(`/admin/cmp/devices/${record._id}`)}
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
                                                    <div className="device-list-tags" style={{ marginTop: 8 }}>
                                                        <Tag tone={daysTone}>{daysLabel}</Tag>
                                                        <Tag tone={statusTone}>{statusLabel}</Tag>
                                                    </div>
                                                )}
                                            </td>
                                            {!isMobile && (
                                                <td>
                                                    <div className="device-list-spec-container">
                                                        <span className="device-list-code-text">{contractId || '-'}</span>
                                                        <span className="device-list-muted">{dealName || '-'}</span>
                                                    </div>
                                                </td>
                                            )}
                                            {!isMobile && (
                                                <td>
                                                    <span className="device-list-muted">{serial || '-'}</span>
                                                </td>
                                            )}
                                            {!isMobile && (
                                                <td>
                                                    <div className="device-list-spec-container">
                                                        <span>{slaDetail || '-'}</span>
                                                        {year && <span className="device-list-muted">{year}</span>}
                                                    </div>
                                                </td>
                                            )}
                                            {!isMobile && (
                                                <td>
                                                    <div className="device-list-timeline-container">
                                                        <span className="device-list-muted">Start: {startText}</span>
                                                        <span className="device-list-muted">End: {endText}</span>
                                                    </div>
                                                </td>
                                            )}
                                            {!isMobile && (
                                                <td>
                                                    <Tag tone={daysTone}>{daysLabel}</Tag>
                                                </td>
                                            )}
                                            {!isMobile && (
                                                <td>
                                                    <Tag tone={statusTone}>{statusLabel}</Tag>
                                                </td>
                                            )}
                                            {!isMobile && (
                                                <td>
                                                    {serviceMeta ? <Tag tone={serviceMeta.tone}>{serviceMeta.label}</Tag> : <span className="device-list-muted">-</span>}
                                                </td>
                                            )}
                                            {!isMobile && (
                                                <td>
                                                    <span className="device-list-muted" title={note || '-'}>
                                                        {preview}
                                                    </span>
                                                </td>
                                            )}
                                            {showActions && (
                                                <td>
                                                    <div className="device-list-actions">
                                                        <button
                                                            type="button"
                                                            className="ui-button ui-button-ghost"
                                                            onClick={() => navigate(`/admin/cmp/devices/${record._id}/edit`)}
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
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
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
        </div>
    );
};

export default DeviceList;
