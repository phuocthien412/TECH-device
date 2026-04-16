import React, { useEffect, useMemo, useState, useRef } from 'react';
import { ArrowUpDown, ChevronDown, ChevronUp, Laptop, Search } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import '../../styles/client/product-list/client-product-list.css';
import '../../styles/common/table/simple-table.css';
import type { ApiResponse, ClientDevice } from '../../types/client';
import Card from '../../components/ui/Card';
import Tag from '../../components/ui/Tag';
import Button from '../../components/ui/Button';
import Spinner from '../../components/ui/Spinner';
import Empty from '../../components/ui/Empty';
import AppPagination from '../../components/common/AppPagination';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { getSpecValue } from '../../utils/commonHelpers';
import ColumnSettingsDropdown from '../../components/common/ColumnSettingsDropdown';
import DeviceFilter, { type FilterGroup } from '../../components/common/DeviceFilter';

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

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const ClientProductList: React.FC = () => {
    const [loading, setLoading] = useState(false);
    const [devices, setDevices] = useState<ClientDevice[]>([]);
    const [pagination, setPagination] = useState({ current: 1, pageSize: 10 });
    const [sortState, setSortState] = useState<{ columnKey?: 'days_remaining'; order?: 'ascend' | 'descend' }>({});
    const navigate = useNavigate();
    const { t } = useTranslation();
    const screens = useBreakpoints();
    const isMobile = !screens.md;
    const { confirm } = useConfirmPopup();

    const STORAGE_KEY_VISIBLE_COLUMNS = 'client_product_list_visible_columns';

    type ColKey =
        | 'brand'
        | 'category'
        | 'contract'
        | 'serial'
        | 'sla'
        | 'timeline'
        | 'days_remaining'
        | 'status'
        | 'service_status'
        | 'note';

    const defaultVisibleColumns = (): Set<string> =>
        new Set<ColKey>(['brand', 'category', 'contract', 'serial', 'sla', 'timeline', 'days_remaining', 'status', 'service_status', 'note']);

    const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => {
        const saved = localStorage.getItem(STORAGE_KEY_VISIBLE_COLUMNS);
        const defaults = defaultVisibleColumns();
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) {
                    const allowed = new Set(Array.from(defaults));
                    return new Set(parsed.map(String).filter((key) => allowed.has(key)));
                }
            } catch {
                // ignore
            }
        }
        return defaults;
    });

    const persistVisibleColumns = (next: Set<string>) => {
        localStorage.setItem(STORAGE_KEY_VISIBLE_COLUMNS, JSON.stringify(Array.from(next)));
    };

    const handleColumnVisibilityChange = (columnKey: string, checked: boolean) => {
        const next = new Set(visibleColumns);
        if (checked) next.add(columnKey);
        else next.delete(columnKey);
        setVisibleColumns(next);
        persistVisibleColumns(next);
    };

    const handleSelectAllColumns = (allKeys: string[]) => {
        const next = new Set(allKeys);
        setVisibleColumns(next);
        persistVisibleColumns(next);
    };

    const handleDeselectAllColumns = () => {
        const next = new Set<string>();
        setVisibleColumns(next);
        persistVisibleColumns(next);
    };

    const [filterState, setFilterState] = useState<Record<string, string[]>>({});

    const hasInitialized = useRef(false);

    const fetchDevices = async () => {
        if (hasInitialized.current) return;
        hasInitialized.current = true;
        
        try {
            setLoading(true);
            const response = await axiosClient.get<ApiResponse<ClientDevice[]>>('/srl/devices', {
                params: { limit: 10000 }
            });
            const apiResponse = response as unknown as ApiResponse<ClientDevice[]>;
            setDevices((apiResponse.success && Array.isArray(apiResponse.data)) ? apiResponse.data : []);
        } catch {
            setDevices([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDevices();
    }, []);

    const brandOptions = useMemo(() => {
        const set = new Set<string>();
        devices.forEach((d) => {
            if (d.brand) set.add(d.brand);
        });
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [devices]);

    const categoryOptions = useMemo(() => {
        const set = new Set<string>();
        devices.forEach((d) => {
            if (d.category) set.add(d.category);
        });
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [devices]);

    const filterGroups = useMemo<FilterGroup[]>(
        () => [
            {
                key: 'brand',
                label: t('common.brand', 'Brand'),
                type: 'select',
                options: brandOptions.map((b) => ({ label: b, value: b })),
            },
            {
                key: 'category',
                label: t('common.category', 'Category'),
                type: 'select',
                options: categoryOptions.map((c) => ({ label: c, value: c })),
            },
        ],
        [t, brandOptions, categoryOptions],
    );

    const filteredDevices = useMemo(() => {
        const selectedBrands = filterState.brand || [];
        const selectedCategories = filterState.category || [];
        const brandSet = new Set(selectedBrands.map((s) => s.trim().toLowerCase()));
        const categorySet = new Set(selectedCategories.map((s) => s.trim().toLowerCase()));

        return devices.filter((d) => {
            if (brandSet.size > 0) {
                const brandVal = (d.brand ?? d.display?.Brand ?? d.display?.brand ?? '').toString().trim().toLowerCase();
                if (!brandSet.has(brandVal)) return false;
            }
            if (categorySet.size > 0) {
                const categoryVal = (d.category ?? d.display?.Category ?? d.display?.category ?? '').toString().trim().toLowerCase();
                if (!categorySet.has(categoryVal)) return false;
            }
            return true;
        });
    }, [devices, filterState]);

    const sortedDevices = useMemo(() => {
        if (sortState.columnKey !== 'days_remaining' || !sortState.order) return filteredDevices;

        const getSortValue = (record: ClientDevice) => {
            const end = getSpecValue(record, 'End Date') || getSpecValue(record, 'end_date');
            if (!end) return Number.POSITIVE_INFINITY;

            const parsed = new Date(end);
            if (Number.isNaN(parsed.getTime())) return Number.POSITIVE_INFINITY;

            const today = new Date();
            const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
            const endUtc = Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
            return Math.floor((endUtc - todayUtc) / (1000 * 60 * 60 * 24));
        };

        return [...filteredDevices].sort((a, b) => {
            const aValue = getSortValue(a);
            const bValue = getSortValue(b);
            return sortState.order === 'descend' ? bValue - aValue : aValue - bValue;
        });
    }, [filteredDevices, sortState]);

    const pagedDevices = useMemo(() => {
        const start = (pagination.current - 1) * pagination.pageSize;
        return sortedDevices.slice(start, start + pagination.pageSize);
    }, [pagination, sortedDevices]);

    const showContract = visibleColumns.has('contract');
    const showBrand = visibleColumns.has('brand');
    const showCategory = visibleColumns.has('category');
    const showSerial = visibleColumns.has('serial');
    const showSla = visibleColumns.has('sla');
    const showTimeline = visibleColumns.has('timeline');
    const showDaysRemaining = visibleColumns.has('days_remaining');
    const showStatus = visibleColumns.has('status');
    const showServiceStatus = visibleColumns.has('service_status');
    const showNote = visibleColumns.has('note');

    const showBrandDesktop = !isMobile && showBrand;
    const showCategoryDesktop = !isMobile && showCategory;
    const showContractDesktop = !isMobile && showContract;
    const showSerialDesktop = !isMobile && showSerial;
    const showSlaDesktop = !isMobile && showSla;
    const showTimelineDesktop = !isMobile && showTimeline;
    const showDaysRemainingDesktop = !isMobile && showDaysRemaining;
    const showStatusDesktop = !isMobile && showStatus;
    const showServiceStatusDesktop = !isMobile && showServiceStatus;
    const showNoteDesktop = !isMobile && showNote;

    const visibleColumnCount = isMobile
        ? 1
        : 1 +
          Number(showBrandDesktop) +
          Number(showCategoryDesktop) +
          Number(showContractDesktop) +
          Number(showSerialDesktop) +
          Number(showSlaDesktop) +
          Number(showTimelineDesktop) +
          Number(showDaysRemainingDesktop) +
          Number(showStatusDesktop) +
          Number(showServiceStatusDesktop) +
          Number(showNoteDesktop);

    const hasFilterOptions = brandOptions.length > 0 || categoryOptions.length > 0;

    const availableColumns = useMemo(
        () => [
            { key: 'brand', title: t('cmp.device_list.brand', 'Brand') },
            { key: 'category', title: t('common.category', 'Category') },
            { key: 'contract', title: t('cmp.device_list.contract', 'Contract') },
            { key: 'serial', title: t('cmp.device_list.serial', 'Serial') },
            { key: 'sla', title: t('cmp.device_list.sla', 'SLA') },
            { key: 'timeline', title: t('cmp.device_list.timeline', 'Timeline') },
            { key: 'days_remaining', title: t('cmp.device_list.days_remaining', 'Days remaining') },
            { key: 'status', title: t('cmp.device_list.status', 'Status') },
            { key: 'service_status', title: t('cmp.device_list.service_status', 'Service status') },
            { key: 'note', title: t('cmp.device_list.note', 'Note') },
        ],
        [t],
    );

    const parseDateSafe = (value?: string): Date | null => {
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

    const getDaysRemaining = (endDateValue?: string): number | null => {
        if (!endDateValue) return null;
        const end = parseDateSafe(endDateValue);
        if (!end) return null;
        const today = new Date();
        const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
        const diffMs = end.getTime() - todayUTC;
        return Math.floor(diffMs / (1000 * 60 * 60 * 24));
    };

    const getDaysRemainingMeta = (days: number | null) => {
        if (days === null) return { tone: 'neutral' as const, label: '-' };
        if (days < 0) return { tone: 'red' as const, label: t('cmp.device_list.expired') };
        if (days <= 30) return { tone: 'red' as const, label: t('cmp.device_list.expiring_soon', { days }) };
        if (days <= 90) return { tone: 'orange' as const, label: t('cmp.device_list.active', { days }) };
        if (days <= 180) return { tone: 'yellow' as const, label: t('cmp.device_list.active', { days }) };
        return { tone: 'green' as const, label: t('cmp.device_list.active', { days }) };
    };

    const getStatusMeta = (days: number | null) => {
        if (days === null) return { tone: 'neutral' as const, label: t('cmp.device_list.status_unknown') };
        if (days < 0) return { tone: 'red' as const, label: t('cmp.device_list.expired') };
        if (days <= 30) return { tone: 'red' as const, label: t('cmp.device_list.expiring_label') };
        if (days <= 90) return { tone: 'orange' as const, label: t('cmp.device_list.active_short') };
        if (days <= 180) return { tone: 'yellow' as const, label: t('cmp.device_list.active_short') };
        return { tone: 'green' as const, label: t('cmp.device_list.active_short') };
    };

    const getServiceStatusMeta = (raw?: string) => {
        if (!raw) return null;
        switch (raw) {
            case 'normal':
                return { tone: 'green' as const, label: t('cmp.device_list.service_status_normal') };
            case 'active':
                return { tone: 'green' as const, label: t('cmp.device_list.service_status_active') };
            case 'replaced':
                return { tone: 'blue' as const, label: t('cmp.device_list.service_status_replaced') };
            case 'exchanged':
                return { tone: 'purple' as const, label: t('cmp.device_list.service_status_exchanged') };
            case 'repaired':
                return { tone: 'orange' as const, label: t('cmp.device_list.service_status_repaired') };
            default:
                return null;
        }
    };

    const truncateText = (value?: string, maxLength = 40) => {
        if (!value) return '';
        const str = String(value);
        if (str.length <= maxLength) return str;
        return `${str.slice(0, maxLength - 1)}…`;
    };

    const handleSortDaysRemaining = () => {
        setSortState((prev) => ({
            columnKey: 'days_remaining',
            order: prev.order === 'ascend' ? 'descend' : prev.order === 'descend' ? undefined : 'ascend',
        }));
        setPagination((prev) => ({ ...prev, current: 1 }));
    };



    return (
        <div className={`client-product-list-container ${isMobile ? 'client-product-list-container-mobile' : ''}`}>
            <Card className="client-product-list-card">
                <div className={`client-product-list-header ${isMobile ? 'client-product-list-header-mobile' : ''}`}>
                    <div className="client-product-list-title-row">
                        <div className="client-product-list-title-block">
                            <h2 className="client-product-list-title">
                                <Laptop className="client-product-list-title-icon" />
                                {t('client.product_list.title')}
                            </h2>
                            <p className="client-product-list-subtitle">
                                {t('client.product_list.subtitle')}
                            </p>
                        </div>
                        <div className={`client-product-list-actions ${isMobile ? 'is-mobile' : ''}`}>
                            <div className={`client-product-list-column-settings ${isMobile ? 'is-mobile' : ''}`}>
                                <ColumnSettingsDropdown
                                    columns={availableColumns}
                                    visibleColumns={visibleColumns}
                                    onChange={handleColumnVisibilityChange}
                                    onSelectAll={() => handleSelectAllColumns(availableColumns.map((c) => c.key))}
                                    onDeselectAll={handleDeselectAllColumns}
                                    label={t('common.columns', 'Columns')}
                                    selectAllLabel={t('common.select_all', 'Select All')}
                                    deselectAllLabel={t('common.deselect_all', 'Deselect All')}
                                    title={t('common.column_settings', 'Column Settings')}
                                    triggerClassName={isMobile ? 'client-product-list-column-trigger-mobile' : undefined}
                                />
                            </div>
                            <Button
                                variant="secondary"
                                className={isMobile ? 'client-product-list-advanced-search-btn-mobile' : undefined}
                                icon={<Search size={16} />}
                                onClick={() =>
                                    confirm({
                                        title: t('common.confirm', 'Confirm'),
                                        content: t('client.product_list.search_confirm', 'Go to advanced search?'),
                                        onConfirm: () => navigate('/client/search'),
                                    })
                                }
                            >
                                {t('client.product_list.advanced_search')}
                            </Button>
                        </div>
                    </div>
                </div>

                {hasFilterOptions && (
                    <div className={`client-product-list-filters ${isMobile ? 'is-mobile' : ''}`}>
                        <DeviceFilter
                            filterGroups={filterGroups}
                            selectedFilters={filterState}
                            mobileMainOnly={isMobile}
                            onFilterChange={(key, values) => {
                                setFilterState((prev) => ({ ...prev, [key]: values }));
                                setPagination((prev) => ({ ...prev, current: 1 }));
                            }}
                            onClearFilters={() => {
                                setFilterState({});
                                setPagination((prev) => ({ ...prev, current: 1 }));
                            }}
                        />
                    </div>
                )}

                <div className="client-product-list-table">
                    <table className="simple-table">
                        <thead>
                            <tr>
                                <th>{t('client.shared.product')}</th>
                                {showBrandDesktop && <th>{t('common.brand', 'Brand')}</th>}
                                {showCategoryDesktop && <th>{t('common.category', 'Category')}</th>}
                                {showContractDesktop && <th>{t('cmp.device_list.contract')}</th>}
                                {showSerialDesktop && <th>{t('cmp.device_list.serial')}</th>}
                                {showSlaDesktop && <th>{t('cmp.device_list.sla')}</th>}
                                {showTimelineDesktop && <th>{t('cmp.device_list.timeline')}</th>}
                                {showDaysRemainingDesktop && (
                                    <th>
                                        <button
                                            type="button"
                                            onClick={handleSortDaysRemaining}
                                            style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap', border: 0, background: 'transparent', padding: 0, font: 'inherit', color: 'inherit' }}
                                            aria-label={t('common.sort', 'Sort')}
                                            title={t('common.sort', 'Sort')}
                                        >
                                            {t('cmp.device_list.days_remaining')}
                                            {sortState.order === 'ascend' && <ChevronUp size={14} />}
                                            {sortState.order === 'descend' && <ChevronDown size={14} />}
                                            {!sortState.order && <ArrowUpDown size={14} />}
                                        </button>
                                    </th>
                                )}
                                {showStatusDesktop && <th>{t('cmp.device_list.status')}</th>}
                                {showServiceStatusDesktop && <th>{t('cmp.device_list.service_status')}</th>}
                                {showNoteDesktop && <th>{t('cmp.device_list.note')}</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={visibleColumnCount} className="simple-table-loading">
                                        <Spinner size={28} label={t('client.shared.loading_devices')} />
                                    </td>
                                </tr>
                            ) : pagedDevices.length === 0 ? (
                                <tr>
                                    <td colSpan={visibleColumnCount} className="simple-table-empty">
                                        <Empty description={t('client.product_list.empty_state')} />
                                    </td>
                                </tr>
                            ) : (
                                pagedDevices.map((record) => {
                                    const images: string[] = [];
                                    if (record.images && Array.isArray(record.images)) {
                                        record.images.forEach((img: string) => {
                                            if (img) images.push(getImageUrl(img));
                                        });
                                    } else if (record.image) {
                                        images.push(getImageUrl(record.image));
                                    }
                                    const primaryImage = images.length > 0 ? images[0] : '/images/customer-logo.png';

                                    const contractValue = getSpecValue(record, 'Contract ID') || getSpecValue(record, 'contract_id');
                                    const serialValue = getSpecValue(record, 'Serial Number') || getSpecValue(record, 'serial_number');
                                    const slaValue =
                                        getSpecValue(record, 'Service Level Agreement') ||
                                        getSpecValue(record, 'SLA') ||
                                        getSpecValue(record, 'service_level_agreement') ||
                                        getSpecValue(record, 'sla');
                                    const start = getSpecValue(record, 'Start Date') || getSpecValue(record, 'start_date');
                                    const end = getSpecValue(record, 'End Date') || getSpecValue(record, 'end_date');
                                    const hasTimeline = !!(start || end);

                                    const daysRemaining = getDaysRemaining(end);
                                    const daysMeta = getDaysRemainingMeta(daysRemaining);
                                    const statusMeta = getStatusMeta(daysRemaining);
                                    const serviceStatusRaw =
                                        record.service_status ||
                                        getSpecValue(record, 'Service Status') ||
                                        getSpecValue(record, 'service_status');
                                    const serviceMeta = getServiceStatusMeta(serviceStatusRaw);
                                    const noteValue = getSpecValue(record, 'Note') || getSpecValue(record, 'note') || '';
                                    const displayName = (record.name || '')
                                        .replace(/\s*-\s*(SN(?:\s*Number)?\s*[:-]?\s*)?[A-Za-z0-9-_.]+$/i, '')
                                        .replace(/\s*-\s*Serial\s*Number\s*[:-]?\s*[A-Za-z0-9-_.]+$/i, '')
                                        .trim() || record.name;

                                    return (
                                        <tr key={record._id}>
                                            <td>
                                                <div className={isMobile ? 'client-product-list-product-cell client-product-list-product-cell-mobile' : 'client-product-list-product-cell'}>
                                                    <div
                                                        className={isMobile ? 'client-product-list-product-image-wrapper client-product-list-product-image-wrapper-mobile' : 'client-product-list-product-image-wrapper'}
                                                        onClick={() => navigate(`/client/products/${record._id}`)}
                                                    >
                                                        <img
                                                            src={primaryImage}
                                                            alt={record.name}
                                                            className="client-product-list-product-image"
                                                            onError={(e) => {
                                                                const target = e.target as HTMLImageElement;
                                                                if (target.src !== window.location.origin + '/images/customer-logo.png') {
                                                                    target.src = '/images/customer-logo.png';
                                                                }
                                                            }}
                                                        />
                                                    </div>
                                                    <div className={isMobile ? 'client-product-list-product-content client-product-list-product-content-mobile' : 'client-product-list-product-content'}>
                                                        <button
                                                            type="button"
                                                            className={isMobile ? 'client-product-list-product-name client-product-list-product-name-mobile' : 'client-product-list-product-name'}
                                                            onClick={() => navigate(`/client/products/${record._id}`)}
                                                        >
                                                            {displayName}
                                                        </button>
                                                        <div className={isMobile ? 'client-product-list-product-tags client-product-list-product-tags-mobile' : 'client-product-list-product-tags'}>
                                                            {showBrand && record.brand && (
                                                                <Tag tone="blue" className="client-product-list-product-tag">
                                                                    {record.brand}
                                                                </Tag>
                                                            )}
                                                            {record.category && (
                                                                <Tag tone="green" className="client-product-list-product-tag">
                                                                    {record.category}
                                                                </Tag>
                                                            )}
                                                        </div>

                                                            {isMobile && (
                                                                <>
                                                                    {(showDaysRemaining || showStatus || showServiceStatus) && (
                                                                        <div className="client-product-list-mobile-status-tags">
                                                                            {showDaysRemaining && <Tag tone={daysMeta.tone}>{daysMeta.label}</Tag>}
                                                                            {showStatus && <Tag tone={statusMeta.tone}>{statusMeta.label}</Tag>}
                                                                            {showServiceStatus && serviceMeta && <Tag tone={serviceMeta.tone}>{serviceMeta.label}</Tag>}
                                                                        </div>
                                                                    )}
                                                                    <div className="client-product-list-mobile-details">
                                                                        {(showContract || showSerial || showSla || showTimeline || showNote) && (
                                                                            <>
                                                                                {showContract && contractValue && (
                                                                                    <div className="client-product-list-mobile-detail-row">
                                                                                        <span className="client-product-list-mobile-detail-label">{t('cmp.device_list.contract')}:</span>
                                                                                        <span className="client-product-list-mobile-detail-value">{contractValue}</span>
                                                                                    </div>
                                                                                )}
                                                                                {showSerial && serialValue && (
                                                                                    <div className="client-product-list-mobile-detail-row">
                                                                                        <span className="client-product-list-mobile-detail-label">{t('cmp.device_list.serial')}:</span>
                                                                                        <span className="client-product-list-mobile-detail-value">
                                                                                            <span className="client-product-list-sn-badge">{serialValue}</span>
                                                                                        </span>
                                                                                    </div>
                                                                                )}
                                                                                {showSla && slaValue && (
                                                                                    <div className="client-product-list-mobile-detail-row">
                                                                                        <span className="client-product-list-mobile-detail-label">{t('cmp.device_list.sla')}:</span>
                                                                                        <span className="client-product-list-mobile-detail-value">{slaValue}</span>
                                                                                    </div>
                                                                                )}
                                                                                {showTimeline && hasTimeline && (
                                                                                    <div className="client-product-list-mobile-detail-row">
                                                                                        <span className="client-product-list-mobile-detail-label">{t('cmp.device_list.timeline')}:</span>
                                                                                        <span className="client-product-list-mobile-detail-value">
                                                                                            <div className="client-product-list-timeline-container">
                                                                                                {start && <span className="client-product-list-muted">Start: {start}</span>}
                                                                                                {end && <span className="client-product-list-muted">End: {end}</span>}
                                                                                            </div>
                                                                                        </span>
                                                                                    </div>
                                                                                )}
                                                                                {showNote && noteValue && (
                                                                                    <div className="client-product-list-mobile-detail-row">
                                                                                        <span className="client-product-list-mobile-detail-label">{t('cmp.device_list.note')}:</span>
                                                                                        <span className="client-product-list-mobile-detail-value">{truncateText(noteValue, 60)}</span>
                                                                                    </div>
                                                                                )}
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                </>
                                                            )}
                                                    </div>
                                                </div>
                                            </td>
                                            {showBrandDesktop && (
                                                <td className="whitespace-nowrap">
                                                    {record.brand ? (
                                                        <Tag tone="blue" style={{ fontSize: '12px' }}>
                                                            {record.brand}
                                                        </Tag>
                                                    ) : (
                                                        <span className="client-product-list-muted">-</span>
                                                    )}
                                                </td>
                                            )}
                                            {showCategoryDesktop && (
                                                <td className="whitespace-nowrap">
                                                    {record.category ? (
                                                        <Tag tone="green" style={{ fontSize: '12px' }}>
                                                            {record.category}
                                                        </Tag>
                                                    ) : (
                                                        <span className="client-product-list-muted">-</span>
                                                    )}
                                                </td>
                                            )}
                                            {showContractDesktop && <td className="whitespace-nowrap font-medium">{contractValue || '-'}</td>}
                                            {showSerialDesktop && (
                                                <td className="whitespace-nowrap">
                                                    {serialValue ? <span className="client-product-list-sn-badge">{serialValue}</span> : '-'}
                                                </td>
                                            )}
                                            {showSlaDesktop && <td>{slaValue || '-'}</td>}
                                            {showTimelineDesktop && (
                                                <td className="whitespace-nowrap font-medium">
                                                    {hasTimeline ? (
                                                        <div className="client-product-list-timeline-container">
                                                            {start && <span className="client-product-list-muted">Start: {start}</span>}
                                                            {end && <span className="client-product-list-muted">End: {end}</span>}
                                                        </div>
                                                    ) : (
                                                        <span className="client-product-list-muted">-</span>
                                                    )}
                                                </td>
                                            )}
                                            {showDaysRemainingDesktop && (
                                                <td className="whitespace-nowrap">
                                                    <Tag tone={daysMeta.tone}>{daysMeta.label}</Tag>
                                                </td>
                                            )}
                                            {showStatusDesktop && (
                                                <td className="whitespace-nowrap">
                                                    <Tag tone={statusMeta.tone}>{statusMeta.label}</Tag>
                                                </td>
                                            )}
                                            {showServiceStatusDesktop && (
                                                <td className="whitespace-nowrap">
                                                    {serviceMeta ? <Tag tone={serviceMeta.tone}>{serviceMeta.label}</Tag> : '-'}
                                                </td>
                                            )}
                                            {showNoteDesktop && (
                                                <td className="whitespace-nowrap">
                                                    {noteValue ? (
                                                        <span
                                                            className="client-product-list-note-cell"
                                                            title={noteValue}
                                                        >
                                                            {truncateText(noteValue, 60)}
                                                        </span>
                                                    ) : (
                                                        '-'
                                                    )}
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
                    total={filteredDevices.length}
                    showSizeChanger={!isMobile}
                    showQuickJumper={!isMobile}
                    showTotal={(total, range) =>
                        isMobile ? `${total} ${t('client.product_list.items') || 'items'}` : `${range[0]}-${range[1]} of ${total} ${t('client.product_list.items') || 'items'}`}
                    onChange={(page, pageSize) => {
                        setPagination({
                            current: page,
                            pageSize: pageSize || pagination.pageSize,
                        });
                    }}
                    size={isMobile ? 'small' : 'default'}
                    align={isMobile ? 'center' : 'right'}
                />
            </Card>
        </div>
    );
};

export default ClientProductList;
