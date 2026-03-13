import React from 'react';
import { ChevronDown, ChevronUp, Plus, RefreshCw, Search, Upload, X, Monitor, Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import SmartImport from './SmartImport';
import AppPagination from '../../components/common/AppPagination';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { useNotify } from '../../hooks/useNotify';
import Card from '../../components/ui/Card';
import { SimpleTable } from '../../components/common/SimpleTable';
import '../../styles/simple-table.css';
import '../../styles/device-list.css';
import '../../styles/admin-contract-overview.css';
import ImagePreviewModal from '../../components/common/ImagePreviewModal';
import DeviceFilter from '../../components/common/DeviceFilter';
import { useSrlDeviceListData } from './deviceList/useSrlDeviceListData';

const DeviceList: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { confirm, confirmDelete } = useConfirmPopup();
    const { notify, contextHolder } = useNotify();
    const {
        loading,
        searchValue,
        setSearchValue,
        pagination,
        setPagination,
        useClientPagination,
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
        handleColumnVisibilityChange,
        handleSelectAllColumns,
        handleDeselectAllColumns,
    } = useSrlDeviceListData({
        t,
        navigate,
        confirmDelete,
        notify,
    });

    return (
        <div className={`device-list-container ${isMobile ? 'is-mobile' : ''}`}>
            {contextHolder}
            <Card
                title={
                    <div className="device-list-title-wrapper">
                        <div className="device-list-title-icon">
                            <Monitor size={18} />
                        </div>
                        <div>
                            <h2>{t('common.cmp')}</h2>
                            <p>{t('cmp.device_list.subtitle', 'Manage your device inventory')}</p>
                        </div>
                    </div>
                }
                className="device-list-card"
                extra={
                    <div className="device-list-toolbar">
                        {showActions && (
                            <div className="device-list-toolbar-group">
                                <button
                                    type="button"
                                    className="ui-button ui-button-primary"
                                    onClick={() => navigate('/admin/srl/devices/manual')}
                                    title={t('cmp.device_list.add_manual')}
                                >
                                    <Plus size={16} />
                                </button>
                                <button
                                    type="button"
                                    className="ui-button ui-button-outline"
                                    onClick={() =>
                                        confirm({
                                            title: t('common.confirm', 'Confirm'),
                                            content: t('common.refresh', 'Refresh list?'),
                                            onConfirm: () => fetchDevices(pagination.current, pagination.pageSize, searchValue),
                                        })
                                    }
                                    title={t('common.refresh')}
                                >
                                    <RefreshCw size={16} />
                                </button>
                                <SmartImport
                                    onSuccess={() => {
                                        fetchDevices(1, pagination.pageSize, searchValue);
                                        fetchFilterOptions();
                                    }}
                                    trigger={
                                        <button
                                            type="button"
                                            className="ui-button ui-button-outline"
                                        >
                                            <Upload size={16} />
                                        </button>
                                    }
                                />
                            </div>
                        )}
                        {!isMobile && (
                            <div className="admin-contract-overview-settings-wrapper" style={{ marginRight: 8 }}>
                                <button
                                    type="button"
                                    className={`ui-button ui-button-outline column-menu-trigger`}
                                    onClick={() => setShowColumnMenu(!showColumnMenu)}
                                    title={t('common.column_settings', 'Column Settings')}
                                >
                                    <Settings size={16} />
                                </button>

                                {showColumnMenu && (
                                    <div className="admin-contract-dropdown">
                                        <div className="admin-contract-dropdown-header">
                                            <span className="admin-contract-dropdown-title">{t('common.columns', 'Columns')}</span>
                                            <div className="admin-contract-dropdown-actions">
                                                <button
                                                    type="button"
                                                    onClick={() => handleSelectAllColumns(generatedColumns.filter(c => c.key !== 'actions').map(c => c.key as string))}
                                                    className="admin-contract-dropdown-action-btn is-select"
                                                >
                                                    {t('common.select_all', 'Select All')}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={handleDeselectAllColumns}
                                                    className="admin-contract-dropdown-action-btn is-deselect"
                                                >
                                                    {t('common.deselect_all', 'Deselect All')}
                                                </button>
                                            </div>
                                        </div>
                                        <div className="admin-contract-dropdown-list">
                                            {generatedColumns
                                                .filter(col => col.key !== 'actions')
                                                .map(col => (
                                                    <label
                                                        key={col.key}
                                                        className="admin-contract-dropdown-item"
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={visibleColumns.has(col.key as string)}
                                                            onChange={(e) => handleColumnVisibilityChange(col.key as string, e.target.checked)}
                                                            style={{ cursor: 'pointer', accentColor: 'var(--accent)' }}
                                                        />
                                                        {col.title}
                                                    </label>
                                                ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                        <div className="device-list-search">
                            <input
                                className="device-list-search-input"
                                value={searchValue}
                                placeholder={t('cmp.device_list.search_placeholder')}
                                onChange={(event) => {
                                    const nextValue = event.target.value;
                                    setSearchValue(nextValue);
                                    if (!nextValue.trim()) {
                                        fetchByFilterMode('', hasActiveFilters);
                                    }
                                }}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter') {
                                        handleSearch(searchValue);
                                    }
                                }}
                            />
                            {searchValue && (
                                <button
                                    type="button"
                                    className="device-list-search-clear"
                                    onClick={() => {
                                        setSearchValue('');
                                        fetchByFilterMode('', hasActiveFilters);
                                    }}
                                >
                                    <X size={14} />
                                </button>
                            )}
                            <button
                                type="button"
                                className="device-list-search-btn"
                                onClick={() => handleSearch(searchValue)}
                            >
                                <Search size={16} />
                            </button>
                        </div>
                        <button
                            type="button"
                            className="device-list-toggle"
                            onClick={() => setShowActions(!showActions)}
                            title={showActions ? t('common.hide_actions') : t('common.show_actions')}
                        >
                            {showActions ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
                        </button>
                    </div>
                }
            >
                <div className="px-5 pb-2">
                    <DeviceFilter
                        filterGroups={filterGroups}
                        selectedFilters={filterState}
                        onFilterChange={(key, values) => {
                            const nextFilters = { ...filterState, [key]: values };
                            setFilterState(nextFilters);
                            setPagination((prev) => ({ ...prev, current: 1 }));

                            fetchByFilterMode(searchValue, Object.values(nextFilters).some((selectedValues) => selectedValues?.length > 0));
                        }}
                        onClearFilters={() => {
                            setFilterState({});
                            fetchByFilterMode(searchValue, false);
                        }}
                    />
                </div>

                <SimpleTable
                    columns={columns}
                    dataSource={pagedDevices}
                    loading={loading}
                    rowKey="_id"
                    pagination={false}
                    emptyText={t('common.no_data', 'No data')}
                />
                <AppPagination
                    current={pagination.current}
                    pageSize={pagination.pageSize}
                    total={useClientPagination ? filteredDevices.length : pagination.total}
                    showSizeChanger={!isMobile}
                    showQuickJumper={!isMobile}
                    showTotal={(total, range) =>
                        isMobile ? `${total} ${totalLabel}` : `${range[0]}-${range[1]} of ${total} ${totalLabel}`}
                    onChange={(page, pageSize) => {
                        if (useClientPagination) {
                            setPagination((prev) => ({
                                ...prev,
                                current: page,
                                pageSize: pageSize || prev.pageSize,
                            }));
                        } else {
                            fetchDevices(page, pageSize || pagination.pageSize, searchValue);
                        }
                    }}
                    size={isMobile ? 'small' : 'default'}
                    align={isMobile ? 'center' : 'right'}
                />
            </Card>

            <ImagePreviewModal
                visible={!!previewImage}
                src={previewImage}
                onClose={() => setPreviewImage(null)}
            />
        </div >
    );
};

export default DeviceList;
