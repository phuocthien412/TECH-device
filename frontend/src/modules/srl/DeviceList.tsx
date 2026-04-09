import React from 'react';
import { ChevronDown, ChevronUp, Plus, RefreshCw, Upload, Monitor } from 'lucide-react';
import ColumnSettingsDropdown from '../../components/common/ColumnSettingsDropdown';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import SmartImport from './SmartImport';
import AppPagination from '../../components/common/AppPagination';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { useNotify } from '../../hooks/useNotify';
import Card from '../../components/ui/Card';
import { SimpleTable } from '../../components/common/SimpleTable';
import SearchActionInput from '../../components/common/SearchActionInput';
import '../../styles/common/table/simple-table.css';
import '../../styles/common/list/device-list.css';
import '../../styles/admin/admin-contract-overview.css';
import ImagePreviewModal from '../../components/common/ImagePreviewModal';
import DeviceFilter from '../../components/common/DeviceFilter';
import { useSrlDeviceListData } from './deviceList/useSrlDeviceListData';
import { usePermissions } from '../../hooks/usePermissions';
import { useAppStore } from '../../store/useAppStore';

const DeviceList: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { user } = useAppStore();
    const { hasPermission } = usePermissions(user?.role || null);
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
        visibleColumns,
        isMobile,
        columns,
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

    const columnSettingsColumns = React.useMemo(
        () => [
            { key: 'image', title: t('cmp.device_list.image') },
            { key: 'name', title: t('cmp.device_list.device_name') },
            { key: 'contract', title: t('cmp.device_list.contract') },
            { key: 'serial', title: t('cmp.device_list.serial') },
            { key: 'sla', title: 'SLA' },
            { key: 'timeline', title: t('cmp.device_list.timeline') },
            { key: 'days_remaining', title: t('cmp.device_list.days_remaining') },
            { key: 'status', title: t('cmp.device_list.status') },
            { key: 'service_status', title: t('cmp.device_list.service_status') },
            { key: 'note', title: t('cmp.device_list.note') },
        ],
        [t],
    );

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
                    <div className={`device-list-toolbar ${isMobile ? 'is-mobile' : ''} ${showActions ? 'has-actions' : 'no-actions'}`}>
                        {showActions && (
                            <div className="device-list-toolbar-group">
                                {hasPermission('devices.create') && (
                                    <button
                                        type="button"
                                        className="ui-button ui-button-primary device-list-mobile-action-btn device-list-action-manual"
                                        onClick={() => navigate('/admin/srl/devices/manual')}
                                        title={t('cmp.device_list.add_manual')}
                                    >
                                        <Plus size={16} />
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="ui-button ui-button-outline device-list-mobile-action-btn device-list-action-refresh"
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
                                {hasPermission('devices.create') && (
                                    <div className="device-list-action-import-wrap">
                                        <SmartImport
                                            onSuccess={() => {
                                                fetchDevices(1, pagination.pageSize, searchValue);
                                                fetchFilterOptions();
                                            }}
                                            trigger={
                                                <button
                                                    type="button"
                                                    className="ui-button ui-button-outline device-list-mobile-action-btn device-list-action-import"
                                                >
                                                    <Upload size={16} />
                                                </button>
                                            }
                                        />
                                    </div>
                                )}
                            </div>
                        )}
                        <div className={`device-list-column-settings ${isMobile ? 'is-mobile' : ''}`}>
                            <ColumnSettingsDropdown
                                columns={columnSettingsColumns}
                                visibleColumns={visibleColumns}
                                onChange={handleColumnVisibilityChange}
                                onSelectAll={() => handleSelectAllColumns(columnSettingsColumns.map((c) => c.key))}
                                onDeselectAll={handleDeselectAllColumns}
                                label={t('common.columns', 'Columns')}
                                selectAllLabel={t('common.select_all', 'Select All')}
                                deselectAllLabel={t('common.deselect_all', 'Deselect All')}
                                title={t('common.column_settings', 'Column Settings')}
                                triggerClassName={isMobile ? 'device-list-mobile-column-trigger' : undefined}
                            />
                        </div>
                        <SearchActionInput
                            className="device-list-search"
                            inputClassName="device-list-search-input"
                            value={searchValue}
                            placeholder={t('cmp.device_list.search_placeholder')}
                            onChange={(nextValue) => {
                                setSearchValue(nextValue);
                                if (!nextValue.trim()) {
                                    fetchByFilterMode('', hasActiveFilters);
                                }
                            }}
                            onClear={() => {
                                setSearchValue('');
                                fetchByFilterMode('', hasActiveFilters);
                            }}
                            onSearch={handleSearch}
                            size={isMobile ? 'small' : 'medium'}
                        />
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
                <div className={`px-5 pb-2 device-list-filter-wrap ${isMobile ? 'is-mobile' : ''}`}>
                    <DeviceFilter
                        filterGroups={filterGroups}
                        selectedFilters={filterState}
                        mobileMainOnly={isMobile}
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
