import React, { useEffect, useMemo, useState } from 'react';
import {
    Card,
    Table,
    Typography,
    Tag,
    Space,
    Spin,
    Grid,
    Button,
    Dropdown,
    Checkbox
} from 'antd';
import SearchInput from './common/SearchInput';
import type { TableColumnsType, MenuProps, TableProps } from 'antd';
import { FileTextOutlined, SettingOutlined, SearchOutlined } from '@ant-design/icons';
import axiosClient from '../api/axiosClient';

const { Title, Text } = Typography;

type ApiResp<T> = { data?: T };

type BaseRow = { _id?: string };

interface ContractOverviewCardProps<T extends BaseRow> {
    title: React.ReactNode;
    subtitle: React.ReactNode;
    allColumns: TableColumnsType<T>;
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
    tableProps?: Partial<TableProps<T>>;
}

const ContractOverviewCard = <T extends BaseRow>({
    title,
    subtitle,
    allColumns,
    storageKey,
    classPrefix,
    emptyText,
    columnsLabel,
    columnSettingsLabel,
    selectAllLabel = 'Select all',
    deselectAllLabel = 'Deselect all',
    searchPlaceholder = 'Search...',
    fetchUrl = '/cmp/devices',
    fetchParams,
    rowKey = '_id',
    tableProps
}: ContractOverviewCardProps<T>) => {
    const [data, setData] = useState<T[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchText, setSearchText] = useState('');
    const screens = Grid.useBreakpoint();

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
                params: { limit: 1000, ...fetchParams }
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

    const columns: TableColumnsType<T> = useMemo(() => {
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
                        // Attempt to extract text from simple elements if needed, 
                        // but for now we fallback to value if render returns complex UI
                        return value ? String(value) : '';
                    }
                    return String(rendered);
                } catch (e) {
                    return '';
                }
            }

            if (value !== undefined && value !== null) return String(value);
            return '';
        };

        return visibleCols.map(col => {
            // Check if column already has these props to avoid overriding manual settings
            if (col.filters || col.sorter) return col;

            // Generate filters from data
            const uniqueValues = Array.from(new Set(data.map(item => getValueFromRecord(col, item))))
                .filter(v => v !== '' && v !== '-') // Exclude empty/dash if desired
                .sort();

            const filters = uniqueValues.map(v => ({ text: v, value: v }));

            return {
                ...col,
                filters: filters.length > 0 ? filters : undefined,
                filterSearch: filters.length > 5, // Enable search if many items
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
                if (key === 'specs') return false; // Skip specs, will handle separately
                if (value === null || value === undefined) return false;
                const strValue = String(value).toLowerCase();
                return strValue.includes(searchLower);
            });

            if (topLevelMatch) return true;

            // Search in specs object (Deal Name, Contract ID, Serial Number, etc.)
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

    const columnMenu: MenuProps = {
        className: `${classPrefix}-contract-overview-column-menu`,
        items: [
            {
                key: 'header',
                label: (
                    <div className={`${classPrefix}-contract-overview-column-menu-header`}>
                        <span style={{ fontWeight: 600 }}>
                            {columnSettingsLabel || columnsLabel}
                        </span>
                        <Space size="small">
                            <Button
                                type="link"
                                size="small"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleSelectAll();
                                }}
                                style={{ padding: 0, height: 'auto' }}
                            >
                                {selectAllLabel}
                            </Button>
                            <Button
                                type="link"
                                size="small"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeselectAll();
                                }}
                                style={{ padding: 0, height: 'auto' }}
                            >
                                {deselectAllLabel}
                            </Button>
                        </Space>
                    </div>
                ),
                disabled: true
            },
            {
                type: 'divider'
            },
            ...allColumns.map(col => ({
                key: col.key as string,
                label: (
                    <div className={`${classPrefix}-contract-overview-column-menu-item`}>
                        <Checkbox
                            checked={visibleColumns.has(col.key as string)}
                            onChange={(e) => {
                                e.stopPropagation();
                                handleColumnVisibilityChange(col.key as string, e.target.checked);
                            }}
                            onClick={(e) => e.stopPropagation()}
                            className={`${classPrefix}-contract-overview-column-checkbox`}
                        >
                            {col.title as string}
                        </Checkbox>
                    </div>
                )
            }))
        ]
    };

    const { pagination: customPagination, locale: customLocale, ...restTableProps } = tableProps || {};

    return (
        <div className={`${classPrefix}-contract-overview-container`}>
            <Card
                style={{ borderRadius: 12 }}
                title={
                    <div className={`${classPrefix}-contract-overview-header`}>
                        <div className={`${classPrefix}-contract-overview-title-section`}>
                            <FileTextOutlined />
                            <Title level={4} style={{ margin: 0 }}>
                                {title}
                            </Title>
                            <Tag color="blue">{data.length}</Tag>
                        </div>
                        <Space size="middle">
                            <SearchInput
                                placeholder={searchPlaceholder}
                                value={searchText}
                                onChange={setSearchText}
                                style={{ width: screens.xs ? 120 : 200 }}
                                prefix={!screens.xs ? <SearchOutlined /> : undefined}
                            />
                            <Dropdown
                                menu={columnMenu}
                                trigger={['click']}
                                placement={screens.xs ? 'bottomLeft' : 'bottomRight'}
                                classNames={{ root: `${classPrefix}-contract-overview-column-dropdown` }}
                            >
                                <Button
                                    icon={<SettingOutlined />}
                                    size={screens.xs ? 'small' : 'middle'}
                                    className={`${classPrefix}-contract-overview-column-button`}
                                >
                                    {columnsLabel}
                                </Button>
                            </Dropdown>
                        </Space>
                    </div>
                }
            >
                <Text type="secondary">{subtitle}</Text>
                <Spin spinning={loading}>
                    <Table
                        className={`${classPrefix}-contract-overview-table`}
                        style={{ marginTop: 16 }}
                        dataSource={filteredData}
                        columns={columns}
                        rowKey={rowKey}
                        size={screens.xs ? 'small' : 'middle'}
                        scroll={{ x: 'max-content', y: screens.xs ? 420 : undefined }}
                        pagination={{
                            pageSize: 10,
                            showSizeChanger: !screens.xs,
                            showQuickJumper: !screens.xs,
                            simple: screens.xs,
                            ...customPagination
                        }}
                        locale={{ emptyText, ...customLocale }}
                        {...restTableProps}
                    />
                </Spin>
            </Card>
        </div>
    );
};

export default ContractOverviewCard;

