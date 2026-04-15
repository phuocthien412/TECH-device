import React, { useEffect, useState, useMemo, useRef } from 'react';
import type { TFunction } from 'i18next';
import type { NavigateFunction } from 'react-router-dom';
import axiosClient from '../../../api/axiosClient';
import type { CmpDevice } from '../../../types/cmp';
import { detectBrandFromModel } from '../../../utils/analyticsConstants';
import { toUniqueSortedStrings } from '../../../utils/filterUtils';
import { createCmpDeviceFilterGroups } from './cmpDeviceFilterGroups';
import { buildCmpDeviceColumns, getCmpAvailableColumns } from './cmpDeviceColumns';
import { usePermissions } from '../../../hooks/usePermissions';
import { useAppStore } from '../../../store/useAppStore';

const STORAGE_KEY_CMP_VISIBLE_COLUMNS = 'cmp_device_list_visible_columns';

type NamedOptionEntity = {
    name?: string;
};

type ConfirmDeleteFn = (args: { title: string; content: string; onConfirm: () => void }) => void;
type NotifyFn = (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;

type UseCmpDeviceListDataArgs = {
    t: TFunction;
    navigate: NavigateFunction;
    confirmDelete: ConfirmDeleteFn;
    notify: NotifyFn;
};

export const useCmpDeviceListData = ({
    t,
    navigate,
    confirmDelete,
    notify,
}: UseCmpDeviceListDataArgs) => {
    const { user } = useAppStore();
    const { hasPermission } = usePermissions(user?.role || null);
    const hasInitialized = useRef(false);
    const [devices, setDevices] = useState<CmpDevice[]>([]);
    const [loading, setLoading] = useState(false);
    const [isAdaptiveLoading, setIsAdaptiveLoading] = useState(true);
    const [searchValue, setSearchValue] = useState('');
    const [selectedDevices, setSelectedDevices] = useState<string[]>([]);

    const [filterState, setFilterState] = useState<Record<string, string[]>>({});
    const [brandFilterOptions, setBrandFilterOptions] = useState<string[]>([]);
    const [categoryFilterOptions, setCategoryFilterOptions] = useState<string[]>([]);

    const [total, setTotal] = useState(0);
    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10,
    });

    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

    const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => {
        const saved = localStorage.getItem(STORAGE_KEY_CMP_VISIBLE_COLUMNS);
        if (saved) {
            try {
                return new Set(JSON.parse(saved));
            } catch {
                return new Set(['brand', 'category', 'part_number', 'price']);
            }
        }
        // Default visible columns
        return new Set(['brand', 'category', 'part_number', 'price']);
    });

    const handleColumnVisibilityChange = (columnKey: string, checked: boolean) => {
        const newVisibleColumns = new Set(visibleColumns);
        if (checked) {
            newVisibleColumns.add(columnKey);
        } else {
            newVisibleColumns.delete(columnKey);
        }
        setVisibleColumns(newVisibleColumns);
        localStorage.setItem(STORAGE_KEY_CMP_VISIBLE_COLUMNS, JSON.stringify(Array.from(newVisibleColumns)));
    };

    const handleSelectAllColumns = (allKeys: string[]) => {
        const newSet = new Set(allKeys);
        setVisibleColumns(newSet);
        localStorage.setItem(STORAGE_KEY_CMP_VISIBLE_COLUMNS, JSON.stringify(Array.from(newSet)));
    };

    const handleDeselectAllColumns = () => {
        setVisibleColumns(new Set());
        localStorage.setItem(STORAGE_KEY_CMP_VISIBLE_COLUMNS, JSON.stringify([]));
    };

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const fetchFilterOptions = async () => {
        try {
            const [brandsResponse, categoriesResponse] = await Promise.all([
                axiosClient.get('/brands', {
                    params: { skip: 0, limit: 1000, is_active: true },
                }),
                axiosClient.get('/categories', {
                    params: { skip: 0, limit: 1000, is_active: true },
                }),
            ]);

            const brandsData = (brandsResponse.data as { data?: NamedOptionEntity[] })?.data || [];
            const categoriesData = (categoriesResponse.data as { data?: NamedOptionEntity[] })?.data || [];

            setBrandFilterOptions(toUniqueSortedStrings(brandsData.map((item) => item.name)));
            setCategoryFilterOptions(toUniqueSortedStrings(categoriesData.map((item) => item.name)));
        } catch (error) {
            console.error('Failed to fetch CMP filter options', error);
        }
    };

    // Track what was last fetched to prevent redundant calls
    const lastFetchedRef = useRef<string>('');

    const fetchDevices = async (page = 1, pageSize = 10, search = '') => {
        const fetchParamsKey = JSON.stringify({ page, pageSize, search, filterState });
        if (lastFetchedRef.current === fetchParamsKey) return;
        
        try {
            setLoading(true);
            const skip = (page - 1) * pageSize;

            const params: Record<string, unknown> = {
                skip,
                limit: pageSize,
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
            setPagination({ current: page, pageSize });
            lastFetchedRef.current = fetchParamsKey;
        } catch (error) {
            console.error(error);
            notify('error', t('common.error'), t('cmp.device_list.fetch_failed'));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (hasInitialized.current) return;
        hasInitialized.current = true;
        lastFetchedRef.current = ''; // Đảm bảo luôn fetch mới khi mount
        
        const init = async () => {
            setIsAdaptiveLoading(true);
            try {
                // Initial fetch
                await fetchDevices(pagination.current, pagination.pageSize, searchValue);
                // Load filters in background
                await fetchFilterOptions();
            } finally {
                setIsAdaptiveLoading(false);
            }
        };
        
        init();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Reset flags khi component unmount để force re-fetch khi navigate back
    useEffect(() => {
        return () => {
            hasInitialized.current = false;
            lastFetchedRef.current = '';
        };
    }, []);

    // Reactive effect for search/pagination/filters (skips active loads and redundant parameters)
    useEffect(() => {
        if (!hasInitialized.current || isAdaptiveLoading) return;
        
        // Debounce search slightly to avoid rapid-fire requests
        const timer = setTimeout(() => {
            fetchDevices(pagination.current, pagination.pageSize, searchValue);
        }, 300);

        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pagination.current, pagination.pageSize, searchValue, filterState]);

    const handleRefresh = () => {
        lastFetchedRef.current = ''; // Reset guard để force re-fetch
        fetchDevices(pagination.current, pagination.pageSize, searchValue);
    };

    const handleSearch = (value: string) => {
        setSearchValue(value);
        setPagination((prev) => ({ ...prev, current: 1 }));
    };

    const handleDelete = async (id: string) => {
        try {
            await axiosClient.delete(`/cmp/devices/${id}`);
            notify('success', t('cmp.device_list.delete_success'));
            // Xóa thiết bị khỏi local state ngay lập tức (optimistic update)
            setDevices((prev) => prev.filter((d) => d._id !== id));
            setTotal((prev) => Math.max(0, prev - 1));
            setSelectedDevices((prev) => prev.filter((d) => d !== id));
            // Reset guard và re-fetch để đồng bộ với server
            lastFetchedRef.current = '';
            fetchDevices(pagination.current, pagination.pageSize, searchValue);
        } catch {
            notify('error', t('cmp.device_list.delete_failed'));
        }
    };

    const toggleSelect = (id: string) => {
        setSelectedDevices((prev) => {
            if (prev.includes(id)) return prev.filter((d) => d !== id);
            if (prev.length >= 4) {
                notify('warning', t('common.warning'), t('cmp.device_list.max_compare_limit'));
                return prev;
            }
            return [...prev, id];
        });
    };

    const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
        const checked = e.target.checked;
        if (checked) {
            const visibleIds = devices.slice(0, 4).map((d) => d._id);
            if (visibleIds.length < devices.length || devices.length > 4) {
                notify('info', t('common.information'), t('cmp.device_list.max_compare_limit'));
            }
            setSelectedDevices(visibleIds);
        } else {
            const visibleIds = devices.map((d) => d._id);
            setSelectedDevices((prev) => prev.filter((id) => !visibleIds.includes(id)));
        }
    };

    const isAllSelected = devices.length > 0 && devices.every((d) => selectedDevices.includes(d._id));

    const mergedBrandOptions = useMemo(() => {
        const normalizedFromMaster = brandFilterOptions.map((brand) => detectBrandFromModel(brand) || brand);
        const normalizedFromDevices = devices.map(
            (device) => detectBrandFromModel(device.brand || '') || device.brand || ''
        );
        return toUniqueSortedStrings([...normalizedFromMaster, ...normalizedFromDevices]).map((brand) => ({
            label: brand,
            value: brand,
        }));
    }, [brandFilterOptions, devices]);

    const mergedCategoryOptions = useMemo(() => {
        return toUniqueSortedStrings([
            ...categoryFilterOptions,
            ...devices.map((device) => device.category),
        ]).map((category) => ({ label: category, value: category }));
    }, [categoryFilterOptions, devices]);

    const filterGroups = useMemo(
        () => createCmpDeviceFilterGroups(t, mergedBrandOptions, mergedCategoryOptions),
        [t, mergedBrandOptions, mergedCategoryOptions]
    );

    const generatedColumns = buildCmpDeviceColumns({
        t,
        isMobile,
        isAllSelected,
        selectedDevices,
        visibleColumns: Array.from(visibleColumns),
        navigate,
        setPreviewImage: (src) => setPreviewImage(src),
        toggleSelect,
        handleSelectAll,
        confirmDelete,
        handleDelete,
        hasPermission,
        searchValue,
    });

    const columns = useMemo(() => {
        if (isMobile) return generatedColumns;
        return generatedColumns.filter(col => {
            if (col.key === 'select' || col.key === 'actions' || col.key === 'image' || col.key === 'name') return true;
            return visibleColumns.has(col.key as string);
        });
    }, [generatedColumns, visibleColumns, isMobile]);

    const handleCompare = () => {
        navigate(`/admin/cmp/matrix?ids=${selectedDevices.join(',')}`);
    };

    return {
        devices,
        loading,
        searchValue,
        selectedDevices,
        filterState,
        setFilterState,
        total,
        pagination,
        setPagination,
        previewImage,
        setPreviewImage,
        isMobile,
        filterGroups,
        columns,
        handleRefresh,
        handleSearch,
        handleDelete,
        toggleSelect,
        handleSelectAll,
        isAllSelected,
        handleCompare,
        fetchFilterOptions,
        visibleColumns: Array.from(visibleColumns),
        availableColumns: getCmpAvailableColumns(t),
        handleColumnVisibilityChange,
        handleSelectAllColumns,
        handleDeselectAllColumns,
    };
};
