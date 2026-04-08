import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileText, Search } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { SimpleTable, type ColumnType } from './SimpleTable';
import ColumnSettingsDropdown from './ColumnSettingsDropdown';
import '../../styles/admin/admin-contract-overview.css';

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
    selectAllLabel?: React.ReactNode;
    deselectAllLabel?: React.ReactNode;
    searchPlaceholder?: string;
    fetchUrl?: string;
    fetchParams?: Record<string, unknown>;
    rowKey?: string | ((record: T) => string);
}

const ContractOverviewCard = <T extends BaseRow>({
    title,
    subtitle,
    allColumns,
    storageKey,
    classPrefix,
    emptyText,
    columnsLabel,
    selectAllLabel = 'Select all',
    deselectAllLabel = 'Deselect all',
    searchPlaceholder = 'Search...',
    fetchUrl = '/srl/devices',
    fetchParams,
    rowKey = '_id',
}: ContractOverviewCardProps<T>) => {
    const { t } = useTranslation();
    const [data, setData] = useState<T[]>([]);
    const [loading, setLoading] = useState(false);
    const fetchingRef = React.useRef(false);
    const [searchText, setSearchText] = useState('');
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
        if (fetchingRef.current) return;
        fetchingRef.current = true;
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
            fetchingRef.current = false;
        }
    };

    useEffect(() => {
        fetchData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fetchUrl]);

    useEffect(() => {
        if (allColumns.length > 0 && localStorage.getItem(storageKey) === null) {
            const defaultKeys = new Set(allColumns.slice(0, 2).map(col => col.key as string));
            setVisibleColumns(defaultKeys);
            localStorage.setItem(storageKey, JSON.stringify(Array.from(defaultKeys)));
        }
    }, [allColumns, storageKey]);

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


    return (
        <div className={`${classPrefix}-contract-overview-container`}>
            {/* Card Replacement */}
            <div className={`${classPrefix}-contract-overview-content-card`}>

                {/* Header */}
                <div className={`${classPrefix}-contract-overview-header`}>
                    <div className={`${classPrefix}-contract-overview-title-section`}>
                        <FileText size={24} className="admin-contract-overview-icon" />
                        <h4>{title}</h4>
                        <span className={`${classPrefix}-contract-overview-count-badge`}>
                            {data.length}
                        </span>
                    </div>

                    <div className={`${classPrefix}-contract-overview-controls`}>
                        <div className={`${classPrefix}-contract-overview-settings-wrapper`}>
                            <button
                                className={`${classPrefix}-contract-overview-settings-btn${searchText ? ' is-active' : ''}`}
                                onClick={() => setShowSearch(!showSearch)}
                            >
                                <Search size={16} />
                                {t('common.search', 'Search')}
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
                                            />
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>

                        <ColumnSettingsDropdown
                            columns={allColumns.map(col => ({ key: col.key as string, title: col.title }))}
                            visibleColumns={visibleColumns}
                            onChange={handleColumnVisibilityChange}
                            onSelectAll={handleSelectAll}
                            onDeselectAll={handleDeselectAll}
                            label={columnsLabel}
                            selectAllLabel={selectAllLabel}
                            deselectAllLabel={deselectAllLabel}
                        />
                    </div>
                </div>

                <div className="admin-contract-overview-subtitle">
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
