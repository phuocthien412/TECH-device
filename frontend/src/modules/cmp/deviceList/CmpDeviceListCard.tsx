import React from 'react';
import { RefreshCw, Search, Smartphone, X } from 'lucide-react';
import ColumnSettingsDropdown from '../../../components/common/ColumnSettingsDropdown';
import type { TFunction } from 'i18next';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import CmpSmartImport from '../cmp_SmartImport';
import { usePermissions } from '../../../hooks/usePermissions';
import { useAppStore } from '../../../store/useAppStore';

type CmpDeviceListCardProps = {
    isMobile: boolean;
    selectedCount: number;
    t: TFunction;
    searchValue: string;
    onSearch: (value: string) => void;
    onRefresh: () => void;
    onImportSuccess: () => void;
    onCompare: () => void;
    visibleColumns: string[];
    availableColumns: { key: string, title: string }[];
    onColumnVisibilityChange: (key: string, checked: boolean) => void;
    onSelectAllColumns: (allKeys: string[]) => void;
    onDeselectAllColumns: () => void;
    children: React.ReactNode;
};

const CmpDeviceListCard: React.FC<CmpDeviceListCardProps> = ({
    isMobile,
    selectedCount,
    t,
    searchValue,
    onSearch,
    onRefresh,
    onImportSuccess,
    onCompare,
    visibleColumns,
    availableColumns,
    onColumnVisibilityChange,
    onSelectAllColumns,
    onDeselectAllColumns,
    children,
}) => {
    const { user } = useAppStore();
    const { hasPermission } = usePermissions(user?.role || null);
    return (
        <Card
            title={
                isMobile ? (
                    <div className="cmp-device-list-header-mobile">
                        <div className="cmp-device-list-title-section">
                            <div className="cmp-device-list-icon">
                                <Smartphone size={20} />
                            </div>
                            <div className="cmp-device-list-title-text">
                                <h2>{t('cmp.device_list.cmp_title')}</h2>
                                <p>{t('cmp.device_list.cmp_subtitle')}</p>
                            </div>
                        </div>

                        <div className="cmp-device-list-buttons-mobile">
                            {selectedCount >= 2 && (
                                <Button
                                    variant="primary"
                                    onClick={onCompare}
                                    className="cmp-device-list-compare-btn-mobile"
                                >
                                    {t('cmp.device_list.compare_btn')} ({selectedCount})
                                </Button>
                            )}
                            <div className="cmp-device-list-search-mobile">
                                <div className="device-list-search">
                                    <input
                                        className="device-list-search-input"
                                        value={searchValue}
                                        placeholder={t('cmp.device_list.search_placeholder_simple')}
                                        onChange={(event) => onSearch(event.target.value)}
                                        onKeyDown={(event) => {
                                            if (event.key === 'Enter') {
                                                onSearch(searchValue);
                                            }
                                        }}
                                    />
                                    {searchValue && (
                                        <button
                                            type="button"
                                            className="device-list-search-clear"
                                            onClick={() => onSearch('')}
                                        >
                                            <X size={14} />
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        className="device-list-search-btn"
                                        onClick={() => onSearch(searchValue)}
                                    >
                                        <Search size={16} />
                                    </button>
                                </div>
                            </div>
                            <div className="cmp-device-list-column-settings-mobile">
                                <ColumnSettingsDropdown
                                    columns={availableColumns}
                                    visibleColumns={new Set(visibleColumns)}
                                    onChange={onColumnVisibilityChange}
                                    onSelectAll={() => onSelectAllColumns(availableColumns.map(c => c.key))}
                                    onDeselectAll={onDeselectAllColumns}
                                    label={t('common.columns', 'Columns')}
                                    selectAllLabel={t('common.select_all', 'Select All')}
                                    deselectAllLabel={t('common.deselect_all', 'Deselect All')}
                                    title={t('common.column_settings', 'Column Settings')}
                                />
                            </div>
                            <Button
                                variant="outline"
                                icon={<RefreshCw size={16} />}
                                onClick={onRefresh}
                            />
                            {hasPermission('cmp.devices.create') && (
                                <CmpSmartImport onSuccess={onImportSuccess} />
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="cmp-device-list-header-desktop">
                        <div className="cmp-device-list-icon">
                            <Smartphone size={20} />
                        </div>
                        <div className="cmp-device-list-title-text">
                            <h2>{t('cmp.device_list.cmp_title')}</h2>
                            <p>{t('cmp.device_list.cmp_subtitle')}</p>
                        </div>
                    </div>
                )
            }
            extra={
                !isMobile ? (
                    <div className="cmp-device-list-buttons-desktop">
                        {selectedCount >= 2 && (
                            <Button variant="primary" onClick={onCompare}>
                                {t('cmp.device_list.compare_btn')} ({selectedCount})
                            </Button>
                        )}
                        <div className="cmp-device-list-search-desktop">
                            <div className="device-list-search">
                                <input
                                    className="device-list-search-input"
                                    value={searchValue}
                                    placeholder={t('cmp.device_list.search_placeholder_simple')}
                                    onChange={(event) => onSearch(event.target.value)}
                                    onKeyDown={(event) => {
                                        if (event.key === 'Enter') {
                                            onSearch(searchValue);
                                        }
                                    }}
                                />
                                {searchValue && (
                                    <button
                                        type="button"
                                        className="device-list-search-clear"
                                        onClick={() => onSearch('')}
                                    >
                                        <X size={14} />
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="device-list-search-btn"
                                    onClick={() => onSearch(searchValue)}
                                >
                                    <Search size={16} />
                                </button>
                            </div>
                        </div>
                        <div style={{ marginRight: 8 }}>
                            <ColumnSettingsDropdown
                                columns={availableColumns}
                                visibleColumns={new Set(visibleColumns)}
                                onChange={onColumnVisibilityChange}
                                onSelectAll={() => onSelectAllColumns(availableColumns.map(c => c.key))}
                                onDeselectAll={onDeselectAllColumns}
                                label={t('common.columns', 'Columns')}
                                selectAllLabel={t('common.select_all', 'Select All')}
                                deselectAllLabel={t('common.deselect_all', 'Deselect All')}
                                title={t('common.column_settings', 'Column Settings')}
                            />
                        </div>
                        <Button
                            variant="outline"
                            icon={<RefreshCw size={16} />}
                            onClick={onRefresh}
                        />
                        {hasPermission('cmp.devices.create') && (
                            <CmpSmartImport onSuccess={onImportSuccess} />
                        )}
                    </div>
                ) : undefined
            }
        >
            {children}
        </Card>
    );
};

export default CmpDeviceListCard;
