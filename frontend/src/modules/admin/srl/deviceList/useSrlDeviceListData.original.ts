import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import type { TFunction } from 'i18next';
import type { NavigateFunction } from 'react-router-dom';
import axiosClient from '../../../../api/axiosClient';
import type { Device, ApiResponse } from '../../../../types/device';
import { detectBrandFromModel } from '../../../../utils/analyticsConstants';
import { formatDate, truncateText } from '../../../../utils/commonHelpers';
import { buildSrlDeviceColumns } from './srlDeviceColumns';
import {
    type NamedOptionEntity,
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
    const hasInitialized = useRef(false);
    const [devices, setDevices] = useState<Device[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchValue, setSearchValue] = useState('');
    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 20,
        total: 0,
    });
    const [useClientPagination, setUseClientPagination] = useState(false);
    const [isAdaptiveLoading, setIsAdaptiveLoading] = useState(true);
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
    const [brandFilterOptions, setBrandFilterOptions] = useState<string[]>([]);
    const [categoryFilterOptions, setCategoryFilterOptions] = useState<string[]>([]);
    const [showColumnMenu, setShowColumnMenu] = useState(false);
    const adaptiveThreshold = Number(import.meta.env.VITE_ADAPTIVE_SEARCH_THRESHOLD) || 5000;

    const screens = useBreakpoints();
    const isMobile = !screens.md;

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

    // Track what was last fetched to prevent redundant calls
    const lastFetchedRef = useRef<string>('');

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

    const fetchDevices = useCallback(async (
        page = 1,
        pageSize = 20,
        searchText = searchValue,
        fetchAll = false,
        viewPageSize?: number,
    ) => {
        const fetchParamsKey = JSON.stringify({ page, pageSize, searchText, fetchAll });
        if (lastFetchedRef.current === fetchParamsKey) return;

        setLoading(true);
        try {
            const skip = fetchAll ? 0 : (page - 1) * pageSize;
            const response = await axiosClient.get<ApiResponse<Device[]>>('/srl/devices', {
                params: {
                    skip,
                    limit: fetchAll ? 10000 : pageSize,
                    ...(searchText ? { search: searchText } : {}),
                },
            });
            const apiResponse = response as unknown as ApiResponse<Device[]>;

            if (apiResponse.success && Array.isArray(apiResponse.data)) {
                setDevices(apiResponse.data);

                // Fetch total count if not already doing a full fetch to update total pages
                if (!fetchAll) {
                    const countResponse = await axiosClient.get<ApiResponse<{ count: number }>>('/srl/devices/count', {
                        params: searchText ? { search: searchText } : undefined,
                    });
                    const countApiResponse = countResponse as unknown as ApiResponse<{ count: number }>;
                    const total = countApiResponse.success ? countApiResponse.data.count : apiResponse.data.length;

                    setPagination((prev) => ({
                        ...prev,
                        current: page,
                        pageSize: pageSize,
                        total,
                    }));
                } else {
                    // In "fetch all" mode, total is just devices length
                    setPagination((prev) => ({
                        ...prev,
                        current: page,
                        pageSize: viewPageSize ?? prev.pageSize,
                        total: apiResponse.data.length,
                    }));
                }
                setUseClientPagination(fetchAll);
                lastFetchedRef.current = fetchParamsKey;
            } else {
                setDevices([]);
            }
        } catch {
            setDevices([]);
        } finally {
            setLoading(false);
        }
    }, [searchValue, pagination.pageSize]); // SearchValue and pagination.pageSize are needed for dependencies

    const fetchFilterOptions = async () => {
        try {
            const [brandsResponse, categoriesResponse] = await Promise.all([
                axiosClient.get<ApiResponse<NamedOptionEntity[]>>('/brands', {
                    params: { skip: 0, limit: 1000, is_active: true },
                }),
                axiosClient.get<ApiResponse<NamedOptionEntity[]>>('/categories', {
                    params: { skip: 0, limit: 1000, is_active: true },
                }),
            ]);

            const brandsApiResponse = brandsResponse as unknown as ApiResponse<NamedOptionEntity[]>;
            const categoriesApiResponse = categoriesResponse as unknown as ApiResponse<NamedOptionEntity[]>;

            const brands = brandsApiResponse.success
                ? toUniqueSortedStrings((brandsApiResponse.data || []).map((item) => item.name))
                : [];
            const categories = categoriesApiResponse.success
                ? toUniqueSortedStrings((categoriesApiResponse.data || []).map((item) => item.name))
                : [];

            setBrandFilterOptions(brands);
            setCategoryFilterOptions(categories);
        } catch {
            // noop
        }
    };

    const handleUpdateNote = async (id: string, note: string) => {
        try {
            const device = devices.find((d) => d._id === id);
            if (!device) return;

            const newDisplay = { ...device.display, Note: note };
            await axiosClient.put(`/srl/devices/${id}`, {
                display: newDisplay,
            });

            // Update local state for immediate feedback
            setDevices((prev) => prev.map((d) => (d._id === id ? { ...d, display: newDisplay } : d)));
            notify('success', t('common.success'), t('cmp.device_list.update_note_success', 'Cập nhật ghi chú thành công'));
        } catch {
            notify('error', t('common.error'), t('common.update_failed', 'Cập nhật thất bại'));
        }
    };

    const handleDelete = async (id: string) => {
        setLoading(true);
        try {
            await axiosClient.delete(`/srl/devices/${id}`);
            
            // Cập nhật State nội bộ ngay lập tức để UI biến mất dòng thiết bị (Optimistic Update)
            setDevices((prev) => prev.filter((d) => d._id !== id));
            setPagination((prev) => ({ ...prev, total: Math.max(0, prev.total - 1) }));
            
            notify('success', t('common.delete', 'Delete'), t('cmp.device_list.delete_success', 'Deleted successfully'));
            
            // Xóa cache key để cho phép fetch lại nếu cần thiết trong tương lai, 
            // tránh việc fetchDevices bị chặn bởi `lastFetchedRef.current === fetchParamsKey`
            lastFetchedRef.current = '';
            
            if (!useClientPagination) {
                // Nếu đang dùng Server Pagination, việc xoá đòi hỏi tải lại list để lấy đúng page tiếp theo
                fetchDevices(pagination.current, pagination.pageSize, searchValue);
            }
        } catch {
            notify('error', t('common.error'), t('common.error'));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (hasInitialized.current) return;
        hasInitialized.current = true;

        const init = async () => {
            setIsAdaptiveLoading(true);
            try {
                // 1. Get total count to decide strategy
                const res = await axiosClient.get<ApiResponse<{ count: number }>>('/srl/devices/count');
                const apiRes = res as unknown as ApiResponse<{ count: number }>;
                const count = apiRes.success ? apiRes.data.count : 0;
                
                if (count <= adaptiveThreshold) {
                    // Under threshold: Fetch ALL for instant search
                    await fetchDevices(1, 20, '', true, 20);
                } else {
                    // Over threshold: Standalone API search
                    await fetchDevices(1, 20, '', false);
                }
            } catch {
                await fetchDevices(1, 20, '', false);
            } finally {
                setIsAdaptiveLoading(false);
            }
        };
        
        init();
        fetchFilterOptions();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Debounce for server-side search when in high-volume mode
    useEffect(() => {
        // Skip if:
        // 1. Not fully initialized yet
        // 2. Currently performing adaptive load
        // 3. Already using client-side pagination (Instant Search handles it locally)
        if (!hasInitialized.current || isAdaptiveLoading || useClientPagination) return;
        
        const timer = setTimeout(() => {
            fetchDevices(1, pagination.pageSize, searchValue);
        }, 500);

        return () => clearTimeout(timer);
    }, [searchValue, pagination.pageSize, fetchDevices, useClientPagination]);

    const hasActiveFilters = useMemo(() => hasSelectedFilters(filterState), [filterState]);

    const fetchByFilterMode = useCallback((nextSearch: string, activeFilters: boolean) => {
        // If we are already using client-side pagination (data loaded), just update search
        if (useClientPagination) return;
        
        if (activeFilters || nextSearch.length > 0) {
            fetchDevices(1, 10000, nextSearch, true, pagination.pageSize);
            return;
        }
        fetchDevices(1, pagination.pageSize, nextSearch);
    }, [useClientPagination, pagination.pageSize, fetchDevices]);

    const handleSearch = useCallback((value: string) => {
        setSearchValue(value);
        // We no longer trigger an immediate fetch here for clearing.
        // The debounced useEffect (SearchWatcher) handles all searchValue changes 
        // consistently (typing or clearing), preventing the double-fetch issue.
    }, []); // SearchValue and fetchDevices are no longer needed as deps since they aren't used for logic inside

    const extractImages = (record: Device): string[] => {
        if (record.images && record.images.length > 0) return record.images;
        if (record.image) return [record.image];
        return [];
    };

    const getPrimaryImage = (record: Device): string | undefined => {
        const images = extractImages(record);
        return images.length > 0 ? images[0] : undefined;
    };

    const getServiceStatusMeta = (value?: string): { tone?: React.ComponentProps<typeof import('../../../../components/ui/Tag').default>['tone']; label: string } | null => {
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

    const handleSortDays = () => {
        const nextOrder = sortState.order === 'ascend' ? 'descend' : sortState.order === 'descend' ? undefined : 'ascend';
        setSortState({ columnKey: 'days_remaining', order: nextOrder });

        if (!nextOrder) {
            if (hasActiveFilters) {
                fetchDevices(1, 10000, searchValue, true, pagination.pageSize);
                return;
            }
            setUseClientPagination(false);
            fetchDevices(pagination.current, pagination.pageSize, searchValue);
            return;
        }

        const totalToFetch = pagination.total || pagination.pageSize;
        fetchDevices(1, totalToFetch, searchValue, true, pagination.pageSize);
    };

    const generatedColumns = buildSrlDeviceColumns({
        t,
        navigate,
        isMobile,
        visibleColumns,
        showActions,
        sortOrder: sortState.order,
        getImageUrl: (path) => getImageUrl(FILE_BASE_URL, path),
        getPrimaryImage,
        getSpecValue,
        getDaysRemaining,
        getServiceStatusMeta,
        getDeviceBrand,
        getDeviceCategory,
        onSortDays: handleSortDays,
        onPreviewImage: (src) => setPreviewImage(src),
        onDelete: (id) => handleDelete(id),
        onUpdateNote: (id, note) => handleUpdateNote(id, note),
        confirmDelete,
        formatDate,
        truncateText,
        hasPermission,
        searchValue,
    });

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
        pagination,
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
        fetchDevices,
        fetchFilterOptions,
        fetchByFilterMode,
        handleSearch,
        handleDelete,
        handleUpdateNote,
        handleColumnVisibilityChange,
        handleSelectAllColumns,
        handleDeselectAllColumns,
    };
};
