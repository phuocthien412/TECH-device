import React, { useEffect, useMemo, useState } from 'react';
import { FileText, Settings, Search } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { SimpleTable, type ColumnType } from './SimpleTable';
import '../../styles/admin-contract-overview.css';

type ApiResp<T> = { data?: T };

type BaseRow = { _id?: string };

interface ContractOverviewCardProps<T extends BaseRow> {
    title: React.ReactNode;
    subtitle: React.ReactNode;
    allColumns: ColumnType<T>[];
    storageKey: string;
    classPrefix: string;
    emptyText: React.ReactNode;
    columnsLabel: React.ReactNode;
    columnSettingsLabel?: React.ReactNode;
    selectAllLabel?: React.ReactNode;
    deselectAllLabel?: React.ReactNode;
    searchPlaceholder?: string;
    fetchUrl?: string;
    fetchParams?: Record<string, unknown>;
    rowKey?: string | ((record: T) => string);
    tableProps?: any; // loose type for now
}

const ContractOverviewCard = <T extends BaseRow>({
    title,
    subtitle,
    allColumns,
    storageKey,
    classPrefix,
    emptyText,
    columnsLabel,
    columnSettingsLabel: _columnSettingsLabel,
    selectAllLabel = 'Select all',
    deselectAllLabel = 'Deselect all',
    searchPlaceholder = 'Search...',
    fetchUrl = '/srl/devices',
    fetchParams,
    rowKey = '_id',
    tableProps: _tableProps
}: ContractOverviewCardProps<T>) => {
    const [data, setData] = useState<T[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchText, setSearchText] = useState('');
    const [showColumnMenu, setShowColumnMenu] = useState(false);
    const [showSearch, setShowSearch] = useState(false);

    const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => {
        const saved = localStorage.getItem(storageKey);
        if (saved) {
            try {
                return new Set(JSON.parse(saved));
            } catch {
                return new Set();
            }
        }
        return new Set();
    });

    const fetchData = async () => {
        setLoading(true);
        try {
            const resp = await axiosClient.get<ApiResp<T[]>>(fetchUrl, {
                params: { limit: 10000, ...fetchParams }
            });
            const fetched = (resp as unknown as ApiResp<T[]>).data;
            setData(fetched || []);
        } catch {
            setData([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fetchUrl]);

    useEffect(() => {
        if (visibleColumns.size === 0 && allColumns.length > 0) {
            const allKeys = new Set(allColumns.map(col => col.key as string));
            setVisibleColumns(allKeys);
            localStorage.setItem(storageKey, JSON.stringify(Array.from(allKeys)));
        }
    }, [allColumns, visibleColumns.size, storageKey]);

    const columns: ColumnType<T>[] = useMemo(() => {
        const visibleCols = allColumns.filter(col => visibleColumns.has(col.key as string));

        // Helper to extract text value from a record for a given column
        const getValueFromRecord = (col: any, record: T) => {
            let value = undefined;
            // 1. Try dataIndex
            if (col.dataIndex) {
                if (Array.isArray(col.dataIndex)) {
                    value = col.dataIndex.reduce((acc: any, curr: any) => acc?.[curr], record);
                } else {
                    value = (record as any)[col.dataIndex];
                }
            }

            // 2. Try render if valid
            if (col.render) {
                try {
                    const rendered = col.render(value, record, 0);
                    if (typeof rendered === 'string' || typeof rendered === 'number') {
                        return String(rendered);
                    }
                    if (React.isValidElement(rendered)) {
                        return value ? String(value) : '';
                    }
                    return String(rendered);
                } catch (e) {
                    console.error('Error in render function for column', col, e);
                }
            }

            if (value !== undefined && value !== null) return String(value);
            return '';
        };

        return visibleCols.map(col => {
            // If filters are already manually defined, skip auto-generation
            if (col.filters) return col;

            // Generate filters from data
            const uniqueValues = Array.from(new Set(data.map(item => getValueFromRecord(col, item))))
                .filter(v => v !== '' && v !== '-') // Exclude empty/dash if desired
                .sort();

            const filters = uniqueValues.map(v => ({ text: v, value: v }));

            return {
                ...col,
                filters: filters.length > 0 ? filters : undefined,
                onFilter: (value: any, record: T) => {
                    const recordValue = getValueFromRecord(col, record);
                    return recordValue === value;
                }
            };
        });
    }, [allColumns, visibleColumns, data]);

    const filteredData = useMemo(() => {
        if (!searchText.trim()) return data;

        const searchLower = searchText.toLowerCase();
        return data.filter(record => {
            // Search in top-level fields
            const topLevelMatch = Object.entries(record).some(([key, value]) => {
                if (key === 'specs') return false;
                if (value === null || value === undefined) return false;
                const strValue = String(value).toLowerCase();
                return strValue.includes(searchLower);
            });

            if (topLevelMatch) return true;

            // Search in specs object
            const specs = (record as BaseRow & { specs?: Record<string, unknown> }).specs;
            if (specs && typeof specs === 'object') {
                return Object.values(specs).some(value => {
                    if (value === null || value === undefined) return false;
                    if (Array.isArray(value)) {
                        return value.some(v => String(v).toLowerCase().includes(searchLower));
                    }
                    const strValue = String(value).toLowerCase();
                    return strValue.includes(searchLower);
                });
            }

            return false;
        });
    }, [data, searchText]);

    const handleColumnVisibilityChange = (columnKey: string, checked: boolean) => {
        const newVisibleColumns = new Set(visibleColumns);
        if (checked) {
            newVisibleColumns.add(columnKey);
        } else {
            newVisibleColumns.delete(columnKey);
        }
        setVisibleColumns(newVisibleColumns);
        localStorage.setItem(storageKey, JSON.stringify(Array.from(newVisibleColumns)));
    };

    const handleSelectAll = () => {
        const allKeys = new Set(allColumns.map(col => col.key as string));
        setVisibleColumns(allKeys);
        localStorage.setItem(storageKey, JSON.stringify(Array.from(allKeys)));
    };

    const handleDeselectAll = () => {
        setVisibleColumns(new Set());
        localStorage.setItem(storageKey, JSON.stringify([]));
    };

    // Close menu when clicking outside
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

    return (
        <div className={`${classPrefix}-contract-overview-container`}>
            {/* Card Replacement */}
            <div className={`${classPrefix}-contract-overview-content-card`}>

                {/* Header */}
                <div className={`${classPrefix}-contract-overview-header`}>
                    <div className={`${classPrefix}-contract-overview-title-section`}>
                        <FileText size={24} color="#3b82f6" />
                        <h4>{title}</h4>
                        <span className={`${classPrefix}-contract-overview-count-badge`}>
                            {data.length}
                        </span>
                    </div>

                    <div className={`${classPrefix}-contract-overview-controls`}>
                        <div className={`${classPrefix}-contract-overview-settings-wrapper`}>
                            <button
                                className={`${classPrefix}-contract-overview-settings-btn`}
                                onClick={() => setShowSearch(!showSearch)}
                                style={searchText ? { borderColor: 'var(--accent)', color: 'var(--accent)' } : undefined}
                            >
                                <Search size={16} />
                                {typeof (window as any).t === 'function' ? (window as any).t('common.search', 'Search') : 'Search'}
                            </button>
                            {showSearch && (
                                <>
                                    <div
                                        style={{ position: 'fixed', inset: 0, zIndex: 1040 }}
                                        onClick={() => setShowSearch(false)}
                                    />
                                    <div className="admin-contract-dropdown">
                                        <div className="admin-contract-search-wrapper">
                                            <Search
                                                size={14}
                                                className="admin-contract-search-icon"
                                            />
                                            <input
                                                autoFocus
                                                placeholder={searchPlaceholder}
                                                value={searchText}
                                                onChange={(e) => setSearchText(e.target.value)}
                                                className="admin-contract-search-input"
                                                onFocus={(e) => {
                                                    e.target.style.borderColor = 'var(--accent)';
                                                    e.target.style.boxShadow = '0 0 0 2px rgba(59, 130, 246, 0.1)';
                                                }}
                                                onBlur={(e) => {
                                                    e.target.style.borderColor = 'var(--border-color)';
                                                    e.target.style.boxShadow = 'none';
                                                }}
                                            />
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>

                        <div className={`${classPrefix}-contract-overview-settings-wrapper`}>
                            <button
                                className={`${classPrefix}-contract-overview-settings-btn column-menu-trigger`}
                                onClick={() => setShowColumnMenu(!showColumnMenu)}
                            >
                                <Settings size={16} />
                                {columnsLabel || 'Columns'}
                            </button>

                            {/* Column Menu Dropdown */}
                            {showColumnMenu && (
                                <div className="admin-contract-dropdown">
                                    <div className="admin-contract-dropdown-header">
                                        <span className="admin-contract-dropdown-title">{columnsLabel}</span>
                                        <div className="admin-contract-dropdown-actions">
                                            <button
                                                onClick={handleSelectAll}
                                                className="admin-contract-dropdown-action-btn is-select"
                                            >
                                                {selectAllLabel}
                                            </button>
                                            <button
                                                onClick={handleDeselectAll}
                                                className="admin-contract-dropdown-action-btn is-deselect"
                                            >
                                                {deselectAllLabel}
                                            </button>
                                        </div>
                                    </div>
                                    <div className="admin-contract-dropdown-list">
                                        {allColumns.map(col => (
                                            <label
                                                key={col.key}
                                                className="admin-contract-dropdown-item"
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={visibleColumns.has(col.key)}
                                                    onChange={(e) => handleColumnVisibilityChange(col.key, e.target.checked)}
                                                    style={{ cursor: 'pointer', accentColor: 'var(--accent)' }}
                                                />
                                                {col.title}
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div style={{ marginTop: '8px', marginBottom: '16px', color: '#8c8c8c', fontSize: '14px' }}>
                    {subtitle}
                </div>

                {/* Table */}
                <SimpleTable
                    columns={columns}
                    dataSource={filteredData}
                    loading={loading}
                    rowKey={rowKey}
                    pagination={{ pageSize: 12 }}
                    emptyText={emptyText}
                />
            </div>
        </div>
    );
};

export default ContractOverviewCard;
