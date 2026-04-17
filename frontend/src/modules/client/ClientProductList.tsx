import React, { useEffect, useMemo, useState } from 'react';
import { Laptop, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useSrlAllDevices } from '../../hooks/useSrlDevices';
import '../../styles/client/product-list/client-product-list.css';
import '../../styles/common/table/simple-table.css';
import type { ClientDevice } from '../../types/client';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import AppPagination from '../../components/common/AppPagination';
import { getSpecValue } from '../../utils/commonHelpers';
import ColumnSettingsDropdown from '../../components/common/ColumnSettingsDropdown';
import DeviceFilter, { type FilterGroup } from '../../components/common/DeviceFilter';
import ClientProductListTable from './components/ClientProductListTable';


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



const ClientProductList: React.FC = () => {
    const { data: fetchDevicesResult = [], isLoading: loading } = useSrlAllDevices();
    const [devices, setDevices] = useState<ClientDevice[]>([]);
    const [pagination, setPagination] = useState({ current: 1, pageSize: 10 });
    const [sortState, setSortState] = useState<{ columnKey?: string; order?: 'ascend' | 'descend' }>({});
    const navigate = useNavigate();
    const { t } = useTranslation();
    const screens = useBreakpoints();
    const isMobile = !screens.md;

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

    useEffect(() => {
        if (fetchDevicesResult && fetchDevicesResult.length >= 0) {
            setDevices(fetchDevicesResult as ClientDevice[]);
        }
    }, [fetchDevicesResult]);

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
        if (!sortState.columnKey || !sortState.order) return filteredDevices;

        const getDaysSortValue = (record: ClientDevice) => {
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
            if (['days_remaining', 'status', 'timeline'].includes(sortState.columnKey as string)) {
                const aValue = getDaysSortValue(a);
                const bValue = getDaysSortValue(b);
                return sortState.order === 'descend' ? bValue - aValue : aValue - bValue;
            } else if (sortState.columnKey === 'service_status') {
                const statusA = (a.service_status || getSpecValue(a, 'Service Status') || getSpecValue(a, 'service_status') || '').toLowerCase();
                const statusB = (b.service_status || getSpecValue(b, 'Service Status') || getSpecValue(b, 'service_status') || '').toLowerCase();
                return sortState.order === 'descend' ? statusB.localeCompare(statusA) : statusA.localeCompare(statusB);
            }
            return 0;
        });
    }, [filteredDevices, sortState]);

    const pagedDevices = useMemo(() => {
        const start = (pagination.current - 1) * pagination.pageSize;
        return sortedDevices.slice(start, start + pagination.pageSize);
    }, [pagination, sortedDevices]);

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

    const handleSort = (columnKey: string) => {
        setSortState((prev) => {
            if (prev.columnKey === columnKey) {
                return {
                    columnKey,
                    order: prev.order === 'ascend' ? 'descend' : prev.order === 'descend' ? undefined : 'ascend',
                };
            }
            return { columnKey, order: 'ascend' };
        });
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
                            <Button
                                variant="secondary"
                                icon={<Search size={16} />}
                                className={isMobile ? 'client-product-list-advanced-search-btn-mobile' : undefined}
                                onClick={() => navigate('/client/search')}
                            >
                                {t('client.product_list.advanced_search')}
                            </Button>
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

                <ClientProductListTable
                    devices={pagedDevices}
                    loading={loading}
                    visibleColumns={visibleColumns}
                    sortState={sortState}
                    handleSort={handleSort}
                    isMobile={isMobile}
                />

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
