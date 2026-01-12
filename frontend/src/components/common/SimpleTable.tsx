import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Loader2, Filter } from 'lucide-react';
import AppPagination from './AppPagination';
import '../../styles/simple-table.css';

export interface ColumnType<T> {
    title: React.ReactNode;
    key: string;
    dataIndex?: string | string[];
    width?: number | string;
    render?: (value: any, record: T, index: number) => React.ReactNode;
    filters?: { text: string; value: string }[];
    onFilter?: (value: any, record: T) => boolean;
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
                    onClick={(e) => e.stopPropagation()}
                />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {filters.map(f => (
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

export const SimpleTable = <T extends any>({
    columns,
    dataSource,
    loading,
    rowKey,
    pagination = { pageSize: 10 },
    emptyText
}: SimpleTableProps<T>) => {
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(pagination ? pagination.pageSize : 10);
    const [activeFilterColumn, setActiveFilterColumn] = useState<string | null>(null);
    const [filteredInfo, setFilteredInfo] = useState<Record<string, string[]>>({});
    const filterRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setCurrentPage(1);
    }, [dataSource.length, filteredInfo]);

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

    // Apply filtering logic
    const processedData = useMemo(() => {
        let data = [...dataSource];

        Object.keys(filteredInfo).forEach(key => {
            const selectedValues = filteredInfo[key];
            if (selectedValues && selectedValues.length > 0) {
                const column = columns.find(c => c.key === key);
                if (column && column.onFilter) {
                    data = data.filter(record => selectedValues.some(val => column.onFilter!(val, record)));
                } else {
                    // Default precise match fallback if onFilter not provided but filters exist
                    data = data.filter(record => {
                        const val = column?.dataIndex ? (record as any)[column.dataIndex as any] : undefined;
                        return selectedValues.includes(String(val));
                    });
                }
            }
        });

        return data;
    }, [dataSource, filteredInfo, columns]);

    const paginatedData = useMemo(() => {
        if (!pagination) return processedData;
        const start = (currentPage - 1) * pageSize;
        return processedData.slice(start, start + pageSize);
    }, [processedData, currentPage, pageSize, pagination]);

    const getRowKey = (record: T, index: number): string => {
        if (typeof rowKey === 'function') return rowKey(record);
        if (rowKey && (record as any)[rowKey]) return (record as any)[rowKey];
        return String(index);
    };

    const renderCell = (col: ColumnType<T>, record: T, index: number) => {
        let value = undefined;
        if (col.dataIndex) {
            if (Array.isArray(col.dataIndex)) {
                value = col.dataIndex.reduce((acc: any, curr: any) => acc?.[curr], record);
            } else {
                value = (record as any)[col.dataIndex];
            }
        }

        if (col.render) {
            return col.render(value, record, index);
        }

        return value !== undefined && value !== null ? String(value) : '';
    };

    if (loading) {
        return (
            <div className="simple-table-container">
                <div className="simple-table-loading">
                    <Loader2 className="animate-spin" size={24} style={{ margin: '0 auto 8px' }} />
                    <div>Loading...</div>
                </div>
            </div>
        );
    }

    if (dataSource.length === 0) {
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
            <div style={{ overflowX: 'auto', minHeight: '300px' }}>
                <table className="simple-table">
                    <thead>
                        <tr>
                            {columns.map(col => {
                                const hasFilters = col.filters && col.filters.length > 0;
                                const isFilterActive = filteredInfo[col.key]?.length > 0;

                                return (
                                    <th key={col.key} style={{ minWidth: col.width, position: 'relative' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                            <span>{col.title}</span>

                                            {hasFilters && (
                                                <div style={{ position: 'relative' }} ref={activeFilterColumn === col.key ? filterRef : null}>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setActiveFilterColumn(activeFilterColumn === col.key ? null : col.key);
                                                        }}
                                                        style={{
                                                            background: 'none',
                                                            border: 'none',
                                                            cursor: 'pointer',
                                                            padding: '4px',
                                                            borderRadius: '4px',
                                                            color: isFilterActive ? '#1890ff' : '#9ca3af',
                                                            backgroundColor: activeFilterColumn === col.key ? '#f3f4f6' : 'transparent',
                                                            display: 'flex',
                                                            alignItems: 'center'
                                                        }}
                                                    >
                                                        <Filter size={16} fill={isFilterActive ? 'currentColor' : 'none'} />
                                                    </button>

                                                    {activeFilterColumn === col.key && (
                                                        <FilterDropdown
                                                            filters={col.filters!}
                                                            selectedKeys={filteredInfo[col.key] || []}
                                                            onSelect={(keys) => {
                                                                setFilteredInfo(prev => ({
                                                                    ...prev,
                                                                    [col.key]: keys
                                                                }));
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
                    </thead>
                    <tbody>
                        {paginatedData.length > 0 ? (
                            paginatedData.map((record, index) => (
                                <tr key={getRowKey(record, index)}>
                                    {columns.map(col => (
                                        <td key={col.key}>
                                            {renderCell(col, record, index)}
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

            {pagination && (
                <div style={{ padding: '12px 16px', borderTop: '1px solid #e5e7eb' }}>
                    <AppPagination
                        current={currentPage}
                        pageSize={pageSize}
                        total={processedData.length}
                        onChange={(page, newPageSize) => {
                            setCurrentPage(page);
                            if (newPageSize) setPageSize(newPageSize);
                        }}
                        showSizeChanger
                        align="right"
                    />
                </div>
            )}
        </div>
    );
};
