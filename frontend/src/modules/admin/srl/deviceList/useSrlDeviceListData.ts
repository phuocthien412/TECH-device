import { useCallback, useEffect, useMemo, useState } from 'react';
import type { TFunction } from 'i18next';
import type { NavigateFunction } from 'react-router-dom';
import type { Device } from '../../../../types/device';
import { detectBrandFromModel } from '../../../../utils/analyticsConstants';
import { formatDate, truncateText } from '../../../../utils/commonHelpers';
import { buildSrlDeviceColumns } from './srlDeviceColumns';
import {
    getDeviceBrand,
    getDeviceCategory,
    getDaysRemaining,
    getImageUrl,
    getSpecValue,
    hasSelectedFilters,
    toUniqueSortedStrings,
    useBreakpoints,
} from './srlDeviceHelpers';
import { usePermissions } from '../../../../hooks/usePermissions';
import { useAppStore } from '../../../../store/useAppStore';
import { useSrlDevicesList, useSrlDevicesCount, useDeleteSrlDevice, useUpdateSrlDeviceNote } from '../../../../hooks/useSrlDevices';
import { useBrands } from '../../../../hooks/useBrands';
import { useCategories } from '../../../../hooks/useCategories';

const STORAGE_KEY_VISIBLE_COLUMNS = 'device_list_visible_columns';
const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

type ConfirmDeleteFn = (args: { title: string; content: string; onConfirm: () => void }) => void;
type NotifyFn = (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;

type UseSrlDeviceListDataArgs = {
    t: TFunction;
    navigate: NavigateFunction;
    confirmDelete: ConfirmDeleteFn;
    notify: NotifyFn;
};

export const useSrlDeviceListData = ({
    t,
    navigate,
    confirmDelete,
    notify,
}: UseSrlDeviceListDataArgs) => {
    const { user } = useAppStore();
    const { hasPermission } = usePermissions(user?.role || null);
    
    const [searchValue, setSearchValue] = useState('');
    const [debouncedSearchValue, setDebouncedSearchValue] = useState('');
    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 20,
    });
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
    const [sortState, setSortState] = useState<{ columnKey?: string; order?: 'ascend' | 'descend' }>({});
    const [showActions, setShowActions] = useState(false);
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [filterState, setFilterState] = useState<Record<string, string[]>>({});
    const [showColumnMenu, setShowColumnMenu] = useState(false);
    const adaptiveThreshold = Number(import.meta.env.VITE_ADAPTIVE_SEARCH_THRESHOLD) || 5000;

    const screens = useBreakpoints();
    const isMobile = !screens.md;

    // --- React Query Hooks ---
    // Count Hook
    const { data: serverCount = 0, isLoading: countLoading } = useSrlDevicesCount();
    
    // Adaptive logic: If total count is low, we fetch all into client. Else scale serverside.
    const useClientPagination = serverCount > 0 && serverCount <= adaptiveThreshold;
    const skip = useClientPagination ? 0 : (pagination.current - 1) * pagination.pageSize;
    const limit = useClientPagination ? 10000 : pagination.pageSize;
    const querySearch = useClientPagination ? '' : debouncedSearchValue;

    // Data List Hook
    const { 
        data: devices = [], 
        isLoading: isDevicesLoading,
        isFetching 
    } = useSrlDevicesList({ skip, limit, search: querySearch, enabled: !countLoading });

    // Options Hooks
    const { data: brandsData = [] } = useBrands();
    const { data: categoriesData = [] } = useCategories();

    // Mutations
    const updateNoteMutation = useUpdateSrlDeviceNote();
    const deleteDeviceMutation = useDeleteSrlDevice();

    const loading = countLoading || isDevicesLoading || isFetching || updateNoteMutation.isPending || deleteDeviceMutation.isPending;

    const brandFilterOptions = useMemo(() => {
        return toUniqueSortedStrings(brandsData.map((b: { name: string }) => b.name));
    }, [brandsData]);

    const categoryFilterOptions = useMemo(() => {
        return toUniqueSortedStrings(categoriesData.map((c: { name: string }) => c.name));
    }, [categoriesData]);

    // Handle debouncing inside the hook to prevent flicker when typing fast
    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedSearchValue(searchValue);
            if (!useClientPagination) {
                // reset page when searching serverside
                setPagination(prev => ({ ...prev, current: 1 }));
            }
        }, 500);
        return () => clearTimeout(handler);
    }, [searchValue, useClientPagination]);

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

    const handleSelectAllColumns = (allKeys: string[]) => {
        const newSet = new Set(allKeys);
        setVisibleColumns(newSet);
        localStorage.setItem(STORAGE_KEY_VISIBLE_COLUMNS, JSON.stringify(Array.from(newSet)));
    };

    const handleDeselectAllColumns = () => {
        setVisibleColumns(new Set());
        localStorage.setItem(STORAGE_KEY_VISIBLE_COLUMNS, JSON.stringify([]));
    };

    const handleUpdateNote = useCallback(async (id: string, note: string) => {
        try {
            const device = devices.find((d: Device) => d._id === id);
            if (!device) return;
            await updateNoteMutation.mutateAsync({ id, note, display: device.display || {} });
            notify('success', t('common.success'), t('cmp.device_list.update_note_success', 'Cập nhật ghi chú thành công'));
        } catch {
            notify('error', t('common.error'), t('common.update_failed', 'Cập nhật thất bại'));
        }
    }, [devices, updateNoteMutation, notify, t]);

    const handleDelete = useCallback(async (id: string) => {
        try {
            await deleteDeviceMutation.mutateAsync(id);
            // Optionally update total pagination conceptually as mutations succeed.
            // React query will refetch so list is updated!
            notify('success', t('common.delete', 'Delete'), t('cmp.device_list.delete_success', 'Deleted successfully'));
        } catch {
            notify('error', t('common.error'), t('common.error'));
        }
    }, [deleteDeviceMutation, notify, t]);

    const hasActiveFilters = useMemo(() => hasSelectedFilters(filterState), [filterState]);

    const handleSearch = useCallback((value: string) => {
        setSearchValue(value);
    }, []);

    const extractImages = (record: Device): string[] => {
        if (record.images && record.images.length > 0) return record.images;
        if (record.image) return [record.image];
        return [];
    };

    const getPrimaryImage = (record: Device): string | undefined => {
        const images = extractImages(record);
        return images.length > 0 ? images[0] : undefined;
    };

    const getServiceStatusMeta = useCallback((value?: string): { tone?: React.ComponentProps<typeof import('../../../../components/ui/Tag').default>['tone']; label: string } | null => {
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
    }, [t]);

    const filteredDevices = useMemo(() => {
        let result = devices;
        
        // 1. Filter by Brand
        if (filterState['brand'] && filterState['brand'].length > 0) {
            const selectedBrandSet = new Set(filterState['brand'].map((value) => value.trim().toLowerCase()));
            result = result.filter((device) => selectedBrandSet.has(getDeviceBrand(device).toLowerCase()));
        }
        
        // 2. Filter by Category
        if (filterState['category'] && filterState['category'].length > 0) {
            const selectedCategorySet = new Set(filterState['category'].map((value) => value.trim().toLowerCase()));
            result = result.filter((device) => selectedCategorySet.has(getDeviceCategory(device).toLowerCase()));
        }

        // 3. Local Search filtering (Instant Search)
        const q = searchValue.toLowerCase().trim();
        if (q) {
            const searchTerms = q.split(/\s+/).filter(t => t.length > 0);
            result = result.filter(d => {
                const name = (d.name || '').toLowerCase();
                const serial = (getSpecValue(d, 'Serial Number') || getSpecValue(d, 'serial_number') || '').toLowerCase();
                const brand = getDeviceBrand(d).toLowerCase();
                const category = getDeviceCategory(d).toLowerCase();
                
                // Matches all terms (AND logic like ClientSearchPage)
                return searchTerms.every(term => 
                    name.includes(term) || 
                    serial.includes(term) || 
                    brand.includes(term) || 
                    category.includes(term)
                );
            });
        }
        
        return result;
    }, [devices, filterState, searchValue, useClientPagination]);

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

    const currentPage = pagination.current;
    const currentPageSize = pagination.pageSize;

    const pagedDevices = useMemo(() => {
        if (!useClientPagination) return filteredDevices;
        const start = (currentPage - 1) * currentPageSize;
        return sortedDevices.slice(start, start + currentPageSize);
    }, [filteredDevices, currentPage, currentPageSize, sortedDevices, useClientPagination]);

    const mergedBrandOptions = useMemo(() => {
        return toUniqueSortedStrings([
            ...brandFilterOptions.map((brand) => detectBrandFromModel(brand) || brand),
            ...devices.map((device) => getDeviceBrand(device)),
        ]).map((brand) => ({
            label: brand,
            value: brand,
        }));
    }, [brandFilterOptions, devices]);

    const mergedCategoryOptions = useMemo(() => {
        return toUniqueSortedStrings([...categoryFilterOptions, ...devices.map((device) => getDeviceCategory(device))]).map((category) => ({
            label: category,
            value: category,
        }));
    }, [categoryFilterOptions, devices]);

    const filterGroups = useMemo(() => [
        {
            key: 'brand',
            label: t('common.brand', 'Thương hiệu'),
            type: 'select' as const,
            options: mergedBrandOptions,
        },
        {
            key: 'category',
            label: t('common.category', 'Danh mục'),
            type: 'select' as const,
            options: mergedCategoryOptions,
        },
    ], [t, mergedBrandOptions, mergedCategoryOptions]);

    const handleSort = useCallback((columnKey: string) => {
        setSortState((prev) => {
            if (prev.columnKey === columnKey) {
                return { columnKey, order: prev.order === 'ascend' ? 'descend' : prev.order === 'descend' ? undefined : 'ascend' };
            }
            return { columnKey, order: 'ascend' };
        });
    }, []);

    const generatedColumns = useMemo(() => buildSrlDeviceColumns({
        t,
        navigate,
        isMobile,
        visibleColumns,
        showActions,
        sortState,
        getImageUrl: (path) => getImageUrl(FILE_BASE_URL, path),
        getPrimaryImage,
        getSpecValue,
        getDaysRemaining,
        getServiceStatusMeta,
        getDeviceBrand,
        getDeviceCategory,
        onSort: handleSort,
        onPreviewImage: (src) => setPreviewImage(src),
        onDelete: (id) => handleDelete(id),
        onUpdateNote: (id, note) => handleUpdateNote(id, note),
        confirmDelete,
        formatDate,
        truncateText,
        hasPermission,
        searchValue,
    }), [
        t, navigate, isMobile, visibleColumns, showActions, sortState,
        getPrimaryImage, getSpecValue, getDaysRemaining, getServiceStatusMeta,
        getDeviceBrand, getDeviceCategory, handleSort, handleDelete, handleUpdateNote,
        confirmDelete, formatDate, truncateText, hasPermission, searchValue
    ]);

    useEffect(() => {
        if (generatedColumns.length > 0 && localStorage.getItem(STORAGE_KEY_VISIBLE_COLUMNS) === null) {
            const defaultKeys = generatedColumns
                .filter(c => c.key !== 'actions')
                .slice(0, 2)
                .map(c => c.key as string);
            setVisibleColumns(new Set(defaultKeys));
            localStorage.setItem(STORAGE_KEY_VISIBLE_COLUMNS, JSON.stringify(defaultKeys));
        }
    }, [generatedColumns]);

    const columns = useMemo(() => {
        if (isMobile) {
            const mobileVisibleColumns = generatedColumns.filter((col) => visibleColumns.has(col.key as string));
            if (mobileVisibleColumns.length > 0) return mobileVisibleColumns;
            const nameColumn = generatedColumns.find((col) => col.key === 'name');
            return nameColumn ? [nameColumn] : generatedColumns;
        }
        return generatedColumns.filter(col => {
            if (col.key === 'actions') return true;
            return visibleColumns.has(col.key as string);
        });
    }, [generatedColumns, visibleColumns, isMobile]);

    const totalLabel = t('client.product_list.items') || 'items';

    return {
        devices,
        loading,
        searchValue,
        setSearchValue,
        pagination: { ...pagination, total: serverCount },
        setPagination,
        useClientPagination,
        sortState,
        showActions,
        setShowActions,
        previewImage,
        setPreviewImage,
        filterState,
        setFilterState,
        showColumnMenu,
        setShowColumnMenu,
        visibleColumns,
        isMobile,
        columns,
        generatedColumns,
        pagedDevices,
        filteredDevices,
        filterGroups,
        totalLabel,
        hasActiveFilters,
        handleSearch,
        handleDelete,
        handleUpdateNote,
        handleColumnVisibilityChange,
        handleSelectAllColumns,
        handleDeselectAllColumns,
        refetchDevices: useSrlDevicesList({ skip, limit, search: querySearch }).refetch,
    };
};
