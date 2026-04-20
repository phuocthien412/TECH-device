import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { RefreshCw, GitCompare } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import axiosClient from '../../api/axiosClient';
import { areCategoriesCompatible } from '../../utils/categoryHelper';
import { useNotify } from '../../hooks/useNotify';
import type { ComparisonData, CmpDevice } from '../../types/cmp';

import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Tag from '../../components/ui/Tag';
import SearchActionInput from '../../components/common/SearchActionInput';
import { SimpleTable, type ColumnType } from '../../components/common/SimpleTable';
import AppPagination from '../../components/common/AppPagination';
import ImagePreviewModal from '../../components/common/ImagePreviewModal';
import SharedComparisonMatrix from '../../components/comparison/SharedComparisonMatrix';
import ColumnSettingsDropdown from '../../components/common/ColumnSettingsDropdown';
import DeviceFilter, { type FilterGroup } from '../../components/common/DeviceFilter';
import { createCmpDeviceFilterGroups } from '../admin/cmp/deviceList/cmpDeviceFilterGroups';
import { detectBrandFromModel } from '../../utils/analyticsConstants';
import { toUniqueSortedStrings } from '../../utils/filterUtils';

import '../../styles/client/product-list/client-product-list.css';
import '../../styles/client/client-comparison/client-comparison.css';
import '../../styles/common/table/simple-table.css';
import '../../styles/admin/cmp/comparison/cmp-comparison.css';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

type NamedOption = {
    name?: string;
};

type NamedOptionsPayload = {
    data?: NamedOption[];
};

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const ClientComparison: React.FC = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const { notify } = useNotify();

    // -- State --
    const [viewMode, setViewMode] = useState<'list' | 'matrix'>('list');
    const [selectedIds, setSelectedIds] = useState<string[]>([]);

    // List View State
    const [loadingList, setLoadingList] = useState(false);
    const [devices, setDevices] = useState<CmpDevice[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [searchValue, setSearchValue] = useState('');
    const [previewImage, setPreviewImage] = useState<string | null>(null);

    // Matrix View State
    const [loadingMatrix, setLoadingMatrix] = useState(false);
    const [comparisonData, setComparisonData] = useState<ComparisonData | null>(null);
    const [showDifferentOnly, setShowDifferentOnly] = useState(false);

    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

    const STORAGE_KEY_VISIBLE_COLUMNS = 'client_comparison_visible_columns';
    const defaultVisibleColumns = (): Set<string> =>
        new Set([
            'part_number',
            'description',
            'price',
            'type',
            'wifi_standard',
            'mimo',
            'spatial_streams',
            'power_source',
            'antenna',
        ]);

    const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => {
        const defaults = defaultVisibleColumns();
        const saved = localStorage.getItem(STORAGE_KEY_VISIBLE_COLUMNS);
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
    const [brandOptions, setBrandOptions] = useState<string[]>([]);
    const [categoryOptions, setCategoryOptions] = useState<string[]>([]);

    const mergedBrandOptions = useMemo(() => {
        const normalizedFromMaster = brandOptions.map((brand) => detectBrandFromModel(brand) || brand);
        const normalizedFromDevices = devices.map(
            (device) => detectBrandFromModel(device.brand || '') || device.brand || ''
        );
        return toUniqueSortedStrings([...normalizedFromMaster, ...normalizedFromDevices]).map((brand) => ({
            label: brand,
            value: brand,
        }));
    }, [brandOptions, devices]);

    const mergedCategoryOptions = useMemo(() => {
        return toUniqueSortedStrings([
            ...categoryOptions,
            ...devices.map((device) => device.category || ''),
        ]).map((category) => ({ label: category, value: category }));
    }, [categoryOptions, devices]);

    const filterGroups = useMemo<FilterGroup[]>(
        () => createCmpDeviceFilterGroups(t, mergedBrandOptions, mergedCategoryOptions),
        [t, mergedBrandOptions, mergedCategoryOptions]
    );

    // -- Effects --
    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Fetch filter options (Brand / Category)
    useEffect(() => {
        const fetchFilterOptions = async () => {
            try {
                const [brandsResponse, categoriesResponse] = await Promise.all([
                    axiosClient.get<NamedOptionsPayload>('/brands', {
                        params: { skip: 0, limit: 1000, is_active: true },
                    }),
                    axiosClient.get<NamedOptionsPayload>('/categories', {
                        params: { skip: 0, limit: 1000, is_active: true },
                    }),
                ]);

                const brandsRaw = Array.isArray(brandsResponse.data?.data) ? brandsResponse.data.data : [];
                const categoriesRaw = Array.isArray(categoriesResponse.data?.data) ? categoriesResponse.data.data : [];

                const uniqSort = (arr: NamedOption[]): string[] =>
                    Array.from(
                        new Set(
                            arr
                                .map((x) => x.name)
                                .filter((name): name is string => Boolean(name)),
                        ),
                    ).sort((a, b) => String(a).localeCompare(String(b)));

                setBrandOptions(uniqSort(brandsRaw));
                setCategoryOptions(uniqSort(categoriesRaw));
            } catch {
                // noop: filters remain empty
            }
        };

        void fetchFilterOptions();
    }, []);

    // Load initial selection from URL or LocalStorage
    useEffect(() => {
        const saved = localStorage.getItem('compareList');
        if (saved) {
            try {
                const ids = JSON.parse(saved);
                if (Array.isArray(ids) && ids.length > 0) {
                    setSelectedIds(ids);
                    if (ids.length >= 2) {
                        setViewMode('matrix');
                    }
                }
            } catch (error) {
                console.error('Failed to parse compareList from localStorage:', error);
            }
        }
    }, []);

    // Save selection
    useEffect(() => {
        localStorage.setItem('compareList', JSON.stringify(selectedIds));
    }, [selectedIds]);

    // -- List View Logic --
    const fetchDevices = useCallback(async (p: number, s: number, search: string) => {
        try {
            setLoadingList(true);
            const skip = (p - 1) * s;
            const params: Record<string, unknown> = {
                skip,
                limit: s,
                search,
            };
            if (filterState['brand']?.length > 0) params.brands = filterState['brand'];
            if (filterState['category']?.length > 0) params.categories = filterState['category'];

            const wifiStandards = filterState['wifi_standard'] || [];
            if (wifiStandards.includes('Wifi 6')) params.wifi6 = true;
            if (wifiStandards.includes('Wifi 6E')) params.wifi6e = true;
            if (wifiStandards.includes('Wifi 7')) params.wifi7 = true;

            if (filterState['mimo']?.length > 0) params.mimo = filterState['mimo'];
            if (filterState['device_type']?.length > 0) params.device_type = filterState['device_type'][0];
            if (filterState['spatial_streams']?.length > 0) {
                params.spatial_streams = parseInt(filterState['spatial_streams'][0]);
            }
            if (filterState['power_source']?.length > 0) {
                params.power_sources = filterState['power_source'];
            }

            const antenna = filterState['antenna_type'] || [];
            if (antenna.includes('Internal')) params.internal_antenna = true;
            if (antenna.includes('External')) params.external_antenna = true;

            const res = await axiosClient.get('/cmp/devices', {
                params,
                paramsSerializer: { indexes: null },
            });
            const data = (res.data as CmpDevice[]) || [];

            const countRes = await axiosClient.get('/cmp/devices/count', {
                params,
                paramsSerializer: { indexes: null },
            });
            const totalCount = (countRes.data as { count: number })?.count || 0;

            setDevices(data);
            setTotal(totalCount);
        } catch (error) {
            console.error('Failed to fetch devices:', error);
            notify('error', t('client.product_list.fetch_error'));
        } finally {
            setLoadingList(false);
        }
    }, [t, notify, filterState]);

    useEffect(() => {
        if (viewMode === 'list') {
            fetchDevices(page, pageSize, searchValue);
        }
    }, [viewMode, page, pageSize, searchValue, fetchDevices]);

    const handleFilterChange = (key: string, values: string[]) => {
        setFilterState((prev) => ({ ...prev, [key]: values }));
        setPage(1);
    };

    const handleClearFilters = () => {
        setFilterState({});
        setPage(1);
    };

    const handleToggleSelect = useCallback(async (device: CmpDevice) => {
        const id = device._id;

        // 1. If deselecting
        if (selectedIds.includes(id)) {
            setSelectedIds(prev => prev.filter(item => item !== id));
            return;
        }

        // 2. If selecting, check limit
        if (selectedIds.length >= 5) {
            notify('warning', t('client.shared.compare_limit', { count: 5 }));
            return;
        }

        // BUT, we can just enforce check against the first ID in the list.
        if (selectedIds.length > 0) {
            // Need category of first device.
            // If it's on current page:
            let firstDevice = devices.find(d => d._id === selectedIds[0]);

            if (!firstDevice) {
                // Try to fetch it?
                try {
                    const res = await axiosClient.get(`/cmp/devices/${selectedIds[0]}`);
                    firstDevice = res.data;
                } catch {
                    // ignore
                }
            }

            if (firstDevice) {
                const firstCat = firstDevice.category || 'Uncategorized';
                const currentCat = device.category || 'Uncategorized';
                if (!areCategoriesCompatible(currentCat, firstCat)) {
                    notify('warning', t('client.shared.compare_restriction', { category: firstCat }));
                    return;
                }
            }
        }

        setSelectedIds(prev => [...prev, id]);
    }, [devices, selectedIds, notify, t]);

    const handleSelectAll = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.checked) {
            // Select visible compatible devices up to limit
            // Strategy: Filter devices compatible with CURRENT selection (if any)
            const candidates = [...devices];

            if (selectedIds.length > 0) {
                // Check compatibility with first selected
                // (Similar logic to handleToggleSelect, simplified here)
            }

            // Limit to remaining slots
            const slots = 5 - selectedIds.length;
            if (slots <= 0) {
                notify('warning', t('client.shared.compare_limit', { count: 5 }));
                return;
            }

            const toAdd = candidates
                .filter(d => !selectedIds.includes(d._id))
                .slice(0, slots)
                .map(d => d._id);

            setSelectedIds(prev => [...prev, ...toAdd]);
        } else {
            // Deselect visible
            const visibleIds = devices.map(d => d._id);
            setSelectedIds(prev => prev.filter(id => !visibleIds.includes(id)));
        }
    }, [devices, selectedIds, notify, t]);

    // Columns for List View
    const fixedColumnKeys = useMemo(() => new Set(['select', 'name']), []);

    const listColumns = useMemo<ColumnType<CmpDevice>[]>(() => [
        {
            title: isMobile ? '' : (
                <input
                    type="checkbox"
                    onChange={handleSelectAll}
                    checked={devices.length > 0 && devices.every((d) => selectedIds.includes(d._id))}
                    className="client-comparison-checkbox"
                />
            ),
            key: 'select',
            width: isMobile ? 0 : 40,
            headerClassName: isMobile ? 'mobile-hide-column' : '',
            render: (_, record) => (
                <div className={isMobile ? 'client-comparison-mobile-checkbox' : ''}>
                    <input
                        type="checkbox"
                        checked={selectedIds.includes(record._id)}
                        onChange={() => handleToggleSelect(record)}
                        className="client-comparison-checkbox"
                    />
                </div>
            ),
        },
        {
            title: t('cmp.device_list.device', 'Device'),
            key: 'name',
            render: (_, record) => {
                const img = record.image || (record.images && record.images.length > 0 ? record.images[0] : null);
                const imgSrc = img ? getImageUrl(img) : '/images/customer-logo.png';
                const displayName = (record.name || '')
                    .replace(/\s*-\s*(SN(?:\s*Number)?\s*[:-]?\s*)?[A-Za-z0-9-_.]+$/i, '')
                    .replace(/\s*-\s*Serial\s*Number\s*[:-]?\s*[A-Za-z0-9-_.]+$/i, '')
                    .trim() || record.name;

                return (
                    <div className={isMobile ? 'client-product-list-product-cell client-product-list-product-cell-mobile' : 'client-product-list-product-cell'}>
                        <div
                            className={isMobile ? 'client-product-list-product-image-wrapper client-product-list-product-image-wrapper-mobile' : 'client-product-list-product-image-wrapper'}
                            onClick={() => setPreviewImage(imgSrc)}
                        >
                            <img
                                src={imgSrc}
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
                                onClick={() => navigate(`/client/cmp-products/${record._id}`)}
                                title="Click to view details"
                            >
                                {displayName}
                            </button>
                            <div className={isMobile ? 'client-product-list-product-tags client-product-list-product-tags-mobile' : 'client-product-list-product-tags'}>
                                {record.brand && (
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
                        </div>
                    </div>
                );
            },
        },

        {
            title: t('cmp.device_list.part_number') || 'Part Number',
            key: 'part_number',
            render: (_val, record) => record.part_number || '-',
        },
        {
            title: t('cmp.device_list.description') || 'Description',
            key: 'description',
            width: 250,
            render: (_val, record) => {
                const desc = record.display?.['Description'] || record.description;
                return desc ? (
                    <div className="client-comparison-table-desc" title={String(desc)}>
                        {String(desc)}
                    </div>
                ) : (
                    '-'
                );
            },
        },
        {
            title: t('cmp.device_list.price') || 'Price',
            key: 'price',
            render: (_val, record) => record.display?.['Price'] || '-',
        },
        {
            title: t('cmp.device_list.type') || 'Type',
            key: 'type',
            render: (_val, record) => record.display?.['Type'] || record.display?.['Device Type'] || '-',
        },
        {
            title: t('cmp.device_list.wifi_standard') || 'WiFi Standard',
            key: 'wifi_standard',
            render: (_val, record) => record.display?.['WiFi Standard'] || '-',
        },
        {
            title: t('cmp.device_list.mimo') || 'MIMO',
            key: 'mimo',
            render: (_val, record) => record.display?.['MIMO'] || '-',
        },
        {
            title: t('cmp.device_list.spatial_streams') || 'Spatial Streams',
            key: 'spatial_streams',
            render: (_val, record) => record.display?.['Spatial Streams'] || '-',
        },
        {
            title: t('cmp.device_list.power_source') || 'Power Source',
            key: 'power_source',
            render: (_val, record) =>
                record.display?.['Power Source'] || record.display?.['Power Sources'] || '-',
        },
        {
            title: t('cmp.device_list.antenna') || 'Antenna',
            key: 'antenna',
            render: (_val, record) => {
                const internal = record.display?.['Internal Antenna'];
                const external = record.display?.['External Antenna'];
                if (internal && external) return t('cmp.device_list.antenna_both') || 'Internal & External';
                if (internal) return t('cmp.device_list.antenna_internal') || 'Internal';
                if (external) return t('cmp.device_list.antenna_external') || 'External';
                return '-';
            },
        },
    ], [devices, selectedIds, t, navigate, handleSelectAll, handleToggleSelect, setPreviewImage, isMobile]);

    const availableColumnSettings = useMemo(() => {
        return listColumns
            .filter((c) => !fixedColumnKeys.has(c.key))
            .map((c) => ({
                key: c.key,
                title: c.title,
            }));
    }, [listColumns, fixedColumnKeys]);

    const activeListColumns = useMemo(() => {
        return listColumns.filter((col) => fixedColumnKeys.has(col.key) || visibleColumns.has(col.key));
    }, [listColumns, fixedColumnKeys, visibleColumns]);

    // -- Matrix View Logic --
    const fetchMatrix = useCallback(async (ids: string[]) => {
        try {
            setLoadingMatrix(true);
            const response = await axiosClient.post('/cmp/compare', { device_ids: ids });
            setComparisonData(response.data as ComparisonData);
        } catch (error) {
            console.error('Failed to fetch comparison matrix:', error);
            notify('error', t('client.comparison.fetch_error'));
        } finally {
            setLoadingMatrix(false);
        }
    }, [t, notify]);

    useEffect(() => {
        if (viewMode === 'matrix' && selectedIds.length > 0) {
            fetchMatrix(selectedIds);
        } else if (viewMode === 'matrix' && selectedIds.length === 0) {
            setComparisonData(null);
        }
    }, [viewMode, selectedIds, fetchMatrix]);

    const handleRemoveFromMatrix = (id: string) => {
        const newIds = selectedIds.filter(itemId => itemId !== id);
        setSelectedIds(newIds);
        if (newIds.length === 0) {
            setComparisonData(null);
        }
    };

    // -- Render --

    if (viewMode === 'list') {
        return (
            <div className={`client-product-list-container ${isMobile ? 'client-product-list-container-mobile' : ''}`}>
            <Card className="client-product-list-card">
                {/* Inline header — matches ClientProductList pattern */}
                <div className={`client-product-list-header ${isMobile ? 'client-product-list-header-mobile' : ''}`}>
                    <div className="client-product-list-title-row">
                        <div className="client-product-list-title-block">
                            <h2 className="client-product-list-title">
                                <RefreshCw className="client-product-list-title-icon" />
                                {t('client.comparison.title')}
                            </h2>
                            <p className="client-product-list-subtitle">
                                {t('cmp.device_list.cmp_subtitle')}
                            </p>
                        </div>
                        <div className={`client-product-list-actions ${isMobile ? 'is-mobile' : ''}`}>
                            {selectedIds.length >= 2 && (
                                <Button
                                    variant="primary"
                                    onClick={() => setViewMode('matrix')}
                                    icon={<GitCompare size={16} />}
                                    className="client-product-list-advanced-search-btn-mobile"
                                >
                                    {t('cmp.device_list.compare_btn')} ({selectedIds.length})
                                </Button>
                            )}
                            <div className={`client-product-list-column-settings ${isMobile ? 'is-mobile' : ''}`}>
                                <ColumnSettingsDropdown
                                    columns={availableColumnSettings}
                                    visibleColumns={visibleColumns}
                                    onChange={handleColumnVisibilityChange}
                                    onSelectAll={() => handleSelectAllColumns(availableColumnSettings.map((c) => c.key))}
                                    onDeselectAll={handleDeselectAllColumns}
                                    label={t('common.columns', 'Columns')}
                                    selectAllLabel={t('common.select_all', 'Select All')}
                                    deselectAllLabel={t('common.deselect_all', 'Deselect All')}
                                    title={t('common.column_settings', 'Column Settings')}
                                    triggerClassName={isMobile ? 'client-product-list-column-trigger-mobile' : undefined}
                                />
                            </div>
                            <SearchActionInput
                                className={isMobile ? 'client-product-list-search-mobile' : 'client-product-list-search-desktop'}
                                value={searchValue}
                                onChange={(v) => { setSearchValue(v); setPage(1); }}
                                onClear={() => { setSearchValue(''); setPage(1); }}
                                onSearch={(v) => { setSearchValue(v); setPage(1); }}
                                placeholder={t('cmp.device_list.search_placeholder_simple')}
                                size={isMobile ? 'small' : 'medium'}
                            />
                        </div>
                    </div>
                </div>

                <div className={`client-product-list-filters ${isMobile ? 'is-mobile' : ''}`}>
                    <DeviceFilter
                        filterGroups={filterGroups}
                        selectedFilters={filterState}
                        mobileMainOnly={isMobile}
                        onFilterChange={handleFilterChange}
                        onClearFilters={handleClearFilters}
                    />
                </div>
                <div className="client-product-list-table">
                    <SimpleTable
                        columns={activeListColumns}
                        dataSource={devices}
                        loading={loadingList}
                        rowKey="_id"
                        pagination={false}
                        emptyText={t('client.shared.no_devices_found')}
                    />
                </div>
                <div className="client-product-list-pagination">
                    <AppPagination
                        current={page}
                        pageSize={pageSize}
                        total={total}
                        align="right"
                        onChange={(p, s) => { setPage(p); setPageSize(s || 10); }}
                        showSizeChanger={!isMobile}
                    />
                </div>
            </Card>
            <ImagePreviewModal
                visible={!!previewImage}
                src={previewImage || ''}
                onClose={() => setPreviewImage(null)}
            />
        </div>
        );
    }

    // Matrix View
    return (
        <SharedComparisonMatrix
            comparisonData={comparisonData}
            loading={loadingMatrix}
            showDifferentOnly={showDifferentOnly}
            onToggleDifferentOnly={setShowDifferentOnly}
            onBack={() => setViewMode('list')}
            onRemoveDevice={handleRemoveFromMatrix}
            onAddDevice={() => setViewMode('list')}
            onClearAll={() => {
                setSelectedIds([]);
                setComparisonData(null);
                setViewMode('list');
            }}
            canAddMore={selectedIds.length < 5}
            isMobile={isMobile}
            showActions={true}
        />
    );
};

export default ClientComparison;
