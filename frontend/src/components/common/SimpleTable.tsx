import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Loader2, Filter, ChevronDown, ChevronUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
    type ColumnDef,
    type ColumnFiltersState,
    type SortingState,
    flexRender,
    getCoreRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    getSortedRowModel,
    useReactTable,
} from '@tanstack/react-table';
import AppPagination from './AppPagination';
import '../../styles/common/table/simple-table.css';

declare module '@tanstack/react-table' {
    interface ColumnMeta<TData, TValue> {
        width?: number | string;
    }
}

export interface ColumnType<T> {
    title: React.ReactNode;
    key: string;
    dataIndex?: string | string[];
    width?: number | string;
    render?: (value: unknown, record: T, index: number) => React.ReactNode;
    filters?: { text: string; value: string }[];
    onFilter?: (value: unknown, record: T) => boolean;
    sorter?: (a: T, b: T) => number;
}

interface SimpleTableProps<T> {
    columns: ColumnType<T>[];
    dataSource: T[];
    loading?: boolean;
    rowKey?: string | ((record: T) => string);
    pagination?: {
        pageSize: number;
    } | false;
    emptyText?: React.ReactNode;
}

// Custom simple dropdown component for filters
const FilterDropdown = ({
    filters,
    selectedKeys,
    onSelect
}: {
    filters: { text: string; value: string }[],
    selectedKeys: string[],
    onSelect: (keys: string[]) => void
}) => {
    const [search, setSearch] = useState('');
    const visibleFilters = useMemo(() => {
        if (!search.trim()) return filters;
        return filters.filter((filter) =>
            filter.text.toLowerCase().includes(search.trim().toLowerCase())
        );
    }, [filters, search]);

    return (
        <div
            className="filter-dropdown"
            style={{
                position: 'absolute',
                top: '100%',
                right: 0,
                marginTop: '4px',
                background: 'white',
                border: '1px solid #e5e7eb',
                borderRadius: '6px',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
                padding: '8px',
                zIndex: 1000,
                minWidth: '200px',
                maxHeight: '300px',
                overflowY: 'auto'
            }}
            onClick={(e) => e.stopPropagation()}
        >
            <div style={{ paddingBottom: '8px', marginBottom: '8px', borderBottom: '1px solid #f0f0f0' }}>
                <input
                    type="text"
                    placeholder="Search filters..."
                    style={{
                        width: '100%',
                        padding: '4px 8px',
                        border: '1px solid #d9d9d9',
                        borderRadius: '4px',
                        fontSize: '12px'
                    }}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    onClick={(e) => e.stopPropagation()}
                />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {visibleFilters.map(f => (
                    <label
                        key={f.value}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '4px 8px',
                            cursor: 'pointer',
                            fontSize: '13px',
                            borderRadius: '4px'
                        }}
                        className="hover:bg-gray-50"
                    >
                        <input
                            type="checkbox"
                            checked={selectedKeys.includes(f.value)}
                            onChange={(e) => {
                                const checked = e.target.checked;
                                if (checked) {
                                    onSelect([...selectedKeys, f.value]);
                                } else {
                                    onSelect(selectedKeys.filter(k => k !== f.value));
                                }
                            }}
                            style={{ cursor: 'pointer' }}
                        />
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.text}</span>
                    </label>
                ))}
            </div>
            <div style={{ borderTop: '1px solid #e5e7eb', marginTop: '8px', paddingTop: '8px', display: 'flex', justifyContent: 'space-between' }}>
                <button
                    onClick={() => onSelect([])}
                    style={{
                        fontSize: '12px',
                        color: '#6b7280',
                        background: 'none',
                        border: '1px solid #e5e7eb',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        padding: '2px 8px'
                    }}
                >
                    Reset
                </button>
            </div>
        </div>
    );
};

const DEFAULT_PAGINATION = { pageSize: 10 };

export const SimpleTable = <T,>({
    columns,
    dataSource,
    loading,
    rowKey,
    pagination = DEFAULT_PAGINATION,
    emptyText
}: SimpleTableProps<T>) => {
    const { t } = useTranslation();
    const enablePagination = Boolean(pagination);
    const [paginationState, setPaginationState] = useState({
        pageIndex: 0,
        pageSize: pagination ? pagination.pageSize : 10,
    });
    const [isMobile, setIsMobile] = useState(false);
    const [sorting, setSorting] = useState<SortingState>([]);
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
    const [activeFilterColumn, setActiveFilterColumn] = useState<string | null>(null);
    const filterRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const mediaQuery = window.matchMedia('(max-width: 768px)');
        const update = () => setIsMobile(mediaQuery.matches);
        update();
        mediaQuery.addEventListener?.('change', update);
        return () => mediaQuery.removeEventListener?.('change', update);
    }, []);

    useEffect(() => {
        setPaginationState((prev) => ({ ...prev, pageIndex: 0 }));
    }, [dataSource.length, columnFilters]);

    useEffect(() => {
        if (!pagination) return;
        setPaginationState((prev) => ({
            ...prev,
            pageSize: pagination.pageSize,
        }));
    }, [pagination]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
                setActiveFilterColumn(null);
            }
        };

        if (activeFilterColumn) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [activeFilterColumn]);

    const tableColumns = useMemo<ColumnDef<T>[]>(() => {
        return columns.map((col) => {
            const hasFilters = col.filters && col.filters.length > 0;
            const accessorFn = col.dataIndex
                ? (row: T) => {
                    if (Array.isArray(col.dataIndex)) {
                        return col.dataIndex.reduce((acc: unknown, curr: string) => (acc as Record<string, unknown>)?.[curr], row);
                    }
                    return (row as Record<string, unknown>)[col.dataIndex as string];
                }
                : (row: T) => (row as Record<string, unknown>)[col.key];

            return {
                id: col.key,
                accessorFn,
                header: () => col.title,
                cell: (info) => {
                    if (col.render) {
                        return col.render(info.getValue(), info.row.original, info.row.index);
                    }
                    const value = info.getValue();
                    return value !== undefined && value !== null ? String(value) : '';
                },
                enableSorting: Boolean(col.sorter),
                sortingFn: col.sorter
                    ? (rowA, rowB) => col.sorter!(rowA.original, rowB.original)
                    : undefined,
                enableColumnFilter: hasFilters,
                filterFn: hasFilters
                    ? (row, _columnId, filterValue) => {
                        const selectedValues = Array.isArray(filterValue) ? filterValue : [];
                        if (selectedValues.length === 0) return true;
                        if (col.onFilter) {
                            return selectedValues.some((val) => col.onFilter!(val, row.original));
                        }
                        const val = row.getValue(col.key);
                        return selectedValues.includes(String(val));
                    }
                    : undefined,
                meta: {
                    width: col.width
                }
            };
        });
    }, [columns]);

    const table = useReactTable({
        data: dataSource,
        columns: tableColumns,
        state: {
            sorting,
            columnFilters,
            pagination: enablePagination
                ? paginationState
                : {
                    pageIndex: 0,
                    pageSize: dataSource.length || 1,
                },
        },
        onSortingChange: setSorting,
        onColumnFiltersChange: setColumnFilters,
        onPaginationChange: setPaginationState,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        manualPagination: false,
    });

    const headerLabelById = useMemo(() => {
        const map = new Map<string, React.ReactNode>();
        table.getFlatHeaders().forEach((header) => {
            const value = flexRender(header.column.columnDef.header, header.getContext());
            map.set(header.column.id, value);
        });
        return map;
    }, [table]);

    const getRowKey = (record: T, index: number): string => {
        if (typeof rowKey === 'function') return rowKey(record);
        if (rowKey && (record as Record<string, unknown>)[rowKey]) return String((record as Record<string, unknown>)[rowKey]);
        return String(index);
    };

    if (dataSource.length === 0 && !loading) {
        return (
            <div className="simple-table-container">
                <div className="simple-table-empty">
                    {emptyText || 'No Data'}
                </div>
            </div>
        );
    }

    return (
        <div className="simple-table-container">
            {loading && (
                <div className="simple-table-loading-overlay">
                    <Loader2 className="animate-spin" size={28} />
                    <div style={{ marginTop: '12px', fontWeight: 500 }}>{t('common.loading', 'Loading...')}</div>
                </div>
            )}
            {isMobile ? (
                <div className="simple-table-cards">
                    {table.getRowModel().rows.length > 0 ? (
                        table.getRowModel().rows.map((row, index) => (
                            <div key={getRowKey(row.original, index)} className="simple-table-card">
                                {row.getVisibleCells().map((cell) => (
                                    <div key={cell.id} className="simple-table-card-row">
                                        <div className="simple-table-card-label">
                                            {headerLabelById.get(cell.column.id) || cell.column.id}
                                        </div>
                                        <div className="simple-table-card-value">
                                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ))
                    ) : (
                        <div className="simple-table-empty">{emptyText || 'No Data found'}</div>
                    )}
                </div>
            ) : (
                <div 
                    tabIndex={0}
                    style={{ 
                    overflowX: 'auto', 
                    overflowY: 'auto',
                    minHeight: '300px',
                    maxHeight: 'calc(100vh - 240px)' 
                }}>
                    <table className="simple-table">
                        <thead>
                            {table.getHeaderGroups().map((headerGroup) => (
                                <tr key={headerGroup.id}>
                                    {headerGroup.headers.map((header) => {
                                        const column = header.column;
                                        const canSort = column.getCanSort();
                                        const sortState = column.getIsSorted();
                                        const canFilter = column.getCanFilter();
                                        const columnKey = column.id;
                                        const filterValue = column.getFilterValue() as string[] | undefined;
                                        const isFilterActive = Boolean(filterValue && filterValue.length > 0);
                                        const filters = columns.find((c) => c.key === columnKey)?.filters;

                                        return (
                                            <th
                                                key={header.id}
                                                style={{
                                                    minWidth: header.column.columnDef.meta?.width,
                                                    position: 'relative',
                                                }}
                                            >
                                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                                        <span>{flexRender(header.column.columnDef.header, header.getContext())}</span>
                                                        {canSort && (
                                                            <button
                                                                type="button"
                                                                onClick={column.getToggleSortingHandler()}
                                                                style={{
                                                                    border: 'none',
                                                                    background: 'transparent',
                                                                    cursor: 'pointer',
                                                                    display: 'inline-flex',
                                                                    alignItems: 'center',
                                                                    color: sortState ? '#2563eb' : '#9ca3af',
                                                                }}
                                                            >
                                                                {sortState === 'asc' && <ChevronUp size={14} />}
                                                                {sortState === 'desc' && <ChevronDown size={14} />}
                                                                {!sortState && <ChevronDown size={14} />}
                                                            </button>
                                                        )}
                                                    </div>

                                                    {canFilter && filters && filters.length > 0 && (
                                                        <div style={{ position: 'relative' }} ref={activeFilterColumn === columnKey ? filterRef : null}>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setActiveFilterColumn(activeFilterColumn === columnKey ? null : columnKey);
                                                                }}
                                                                style={{
                                                                    background: 'none',
                                                                    border: 'none',
                                                                    cursor: 'pointer',
                                                                    padding: '4px',
                                                                    borderRadius: '4px',
                                                                    color: isFilterActive ? '#1890ff' : '#9ca3af',
                                                                    backgroundColor: activeFilterColumn === columnKey ? '#f3f4f6' : 'transparent',
                                                                    display: 'flex',
                                                                    alignItems: 'center'
                                                                }}
                                                            >
                                                                <Filter size={16} fill={isFilterActive ? 'currentColor' : 'none'} />
                                                            </button>

                                                            {activeFilterColumn === columnKey && (
                                                                <FilterDropdown
                                                                    filters={filters}
                                                                    selectedKeys={filterValue || []}
                                                                    onSelect={(keys) => {
                                                                        column.setFilterValue(keys);
                                                                    }}
                                                                />
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </th>
                                        );
                                    })}
                                </tr>
                            ))}
                        </thead>
                        <tbody>
                            {table.getRowModel().rows.length > 0 ? (
                                table.getRowModel().rows.map((row, index) => (
                                    <tr key={getRowKey(row.original, index)}>
                                        {row.getVisibleCells().map((cell) => (
                                            <td key={cell.id}>
                                                {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                            </td>
                                        ))}
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={columns.length} style={{ padding: '32px', textAlign: 'center', color: '#9ca3af' }}>
                                        {emptyText || 'No Data found'}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {enablePagination && (
                <div style={{ padding: '12px 16px', borderTop: '1px solid #e5e7eb' }}>
                    <AppPagination
                        current={paginationState.pageIndex + 1}
                        pageSize={paginationState.pageSize}
                        total={table.getFilteredRowModel().rows.length}
                        onChange={(page, newPageSize) => {
                            setPaginationState((prev) => ({
                                pageIndex: page - 1,
                                pageSize: newPageSize || prev.pageSize,
                            }));
                        }}
                        showSizeChanger
                        align="right"
                    />
                </div>
            )}
        </div>
    );
};
