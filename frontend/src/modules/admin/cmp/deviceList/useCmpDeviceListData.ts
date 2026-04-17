import React, { useEffect, useState, useMemo, useCallback } from 'react';
import type { TFunction } from 'i18next';
import type { NavigateFunction } from 'react-router-dom';
import { useBrands } from '../../../../hooks/useBrands';
import { useCategories } from '../../../../hooks/useCategories';
import { useCmpDevicesList, useCmpDevicesCount, useDeleteCmpDevice } from '../../../../hooks/useCmpDevices';

import { detectBrandFromModel } from '../../../../utils/analyticsConstants';
import { toUniqueSortedStrings } from '../../../../utils/filterUtils';
import { createCmpDeviceFilterGroups } from './cmpDeviceFilterGroups';
import { buildCmpDeviceColumns, getCmpAvailableColumns } from './cmpDeviceColumns';
import { usePermissions } from '../../../../hooks/usePermissions';
import { useAppStore } from '../../../../store/useAppStore';

const STORAGE_KEY_CMP_VISIBLE_COLUMNS = 'cmp_device_list_visible_columns';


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
    const [searchValue, setSearchValue] = useState('');
    const [selectedDevices, setSelectedDevices] = useState<string[]>([]);

    const [filterState, setFilterState] = useState<Record<string, string[]>>({});
    
    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10,
    });

    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

    const { data: brandsDataRaw } = useBrands();
    const { data: categoriesDataRaw } = useCategories();
    
    const brandFilterOptions = useMemo(() => {
        if (!brandsDataRaw) return [];
        return toUniqueSortedStrings(brandsDataRaw.map((item: { name: string }) => item.name));
    }, [brandsDataRaw]);

    const categoryFilterOptions = useMemo(() => {
        if (!categoriesDataRaw) return [];
        return toUniqueSortedStrings(categoriesDataRaw.map((item: { name: string }) => item.name));
    }, [categoriesDataRaw]);

    const queryParams = useMemo(() => {
        const skip = (pagination.current - 1) * pagination.pageSize;
        const params: Record<string, unknown> = {
            skip,
            limit: pagination.pageSize,
            search: searchValue,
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

        return params;
    }, [pagination, searchValue, filterState]);

    const { data: listData, isLoading: isListLoading, refetch: refetchList } = useCmpDevicesList(queryParams);
    const { data: totalData, isLoading: isCountLoading, refetch: refetchCount } = useCmpDevicesCount(queryParams);
    const deleteMutation = useDeleteCmpDevice();

    const devices = useMemo(() => listData || [], [listData]);
    const total = totalData !== undefined ? totalData : 0;

    const loading = isListLoading || isCountLoading || deleteMutation.isPending;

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

    const handleRefresh = () => {
        refetchList();
        refetchCount();
    };

    const handleSearch = (value: string) => {
        setSearchValue(value);
        setPagination((prev) => ({ ...prev, current: 1 }));
    };

    const handleDelete = useCallback(async (id: string) => {
        try {
            await deleteMutation.mutateAsync(id);
            notify('success', t('cmp.device_list.delete_success'));
            setSelectedDevices((prev) => prev.filter((d) => d !== id));
        } catch {
            notify('error', t('cmp.device_list.delete_failed'));
        }
    }, [deleteMutation, notify, t]);

    const toggleSelect = useCallback((id: string) => {
        setSelectedDevices((prev) => {
            if (prev.includes(id)) return prev.filter((d) => d !== id);
            if (prev.length >= 4) {
                notify('warning', t('common.warning'), t('cmp.device_list.max_compare_limit'));
                return prev;
            }
            return [...prev, id];
        });
    }, [notify, t]);

    const handleSelectAll = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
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
    }, [devices, notify, t]);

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

    const generatedColumns = useMemo(() => buildCmpDeviceColumns({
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
    }), [
        t, isMobile, isAllSelected, selectedDevices, visibleColumns, navigate,
        toggleSelect, handleSelectAll, confirmDelete, handleDelete, hasPermission, searchValue
    ]);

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

    const [showActions, setShowActions] = useState(false);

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
        visibleColumns: Array.from(visibleColumns),
        availableColumns: getCmpAvailableColumns(t),
        handleColumnVisibilityChange,
        handleSelectAllColumns,
        handleDeselectAllColumns,
        showActions,
        setShowActions,
    };
};
