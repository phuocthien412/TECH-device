import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronUp, RefreshCw, Smartphone } from 'lucide-react';

import { useNotify } from '../../../hooks/useNotify';
import { useConfirmPopup } from '../../../components/common/ConfirmPopup';
import { SimpleTable } from '../../../components/common/SimpleTable';
import AppPagination from '../../../components/common/AppPagination';
import DeviceFilter from '../../../components/common/DeviceFilter';
import ImagePreviewModal from '../../../components/common/ImagePreviewModal';
import { useCmpDeviceListData } from './deviceList/useCmpDeviceListData';
import '../../../styles/common/list/device-list.css';
import '../../../styles/common/table/simple-table.css';
import '../../../styles/admin/admin-contract-overview.css';
import { usePermissions } from '../../../hooks/usePermissions';
import { useAppStore } from '../../../store/useAppStore';

import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import ColumnSettingsDropdown from '../../../components/common/ColumnSettingsDropdown';
import SearchActionInput from '../../../components/common/SearchActionInput';
import CmpSmartImport from './cmp_SmartImport';

const CmpDeviceList: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { notify, contextHolder } = useNotify();
    const { confirm, confirmDelete } = useConfirmPopup();
    
    const { user } = useAppStore();
    const { hasPermission } = usePermissions(user?.role || null);

    const {
        devices,
        loading,
        searchValue,
        filterState,
        setFilterState,
        selectedDevices,
        total,
        pagination,
        setPagination,
        previewImage,
        setPreviewImage,
        isMobile,
        filterGroups,
        columns,
        handleRefresh,
        handleSearch,
        handleCompare,
        visibleColumns,
        availableColumns,
        handleColumnVisibilityChange,
        handleSelectAllColumns,
        handleDeselectAllColumns,
        showActions,
        setShowActions,
    } = useCmpDeviceListData({ t, navigate, confirmDelete, notify });

    return (
        <div className={`device-list-container ${isMobile ? 'is-mobile' : ''}`}>
            {contextHolder}
            <Card
                title={
                    <div className="device-list-title-wrapper">
                        <div className="device-list-title-icon">
                            <Smartphone size={18} />
                        </div>
                        <div>
                            <h2>{t('cmp.device_list.cmp_title')}</h2>
                            <p>{t('cmp.device_list.cmp_subtitle')}</p>
                        </div>
                    </div>
                }
                className="device-list-card"
                extra={
                    <div className={`device-list-toolbar ${isMobile ? 'is-mobile' : ''} ${showActions ? 'has-actions' : 'no-actions'}`}>
                        {showActions && (
                            <div className="device-list-toolbar-group">
                                {selectedDevices.length >= 2 && (
                                    <Button
                                        variant="primary"
                                        onClick={handleCompare}
                                        className="device-list-mobile-action-btn device-list-action-manual"
                                    >
                                        {t('cmp.device_list.compare_btn')} ({selectedDevices.length})
                                    </Button>
                                )}
                                <button
                                    type="button"
                                    className="ui-button ui-button-outline device-list-mobile-action-btn device-list-action-refresh"
                                    onClick={() =>
                                        confirm({
                                            title: t('common.confirm', 'Confirm'),
                                            content: t('common.refresh', 'Refresh list?'),
                                            onConfirm: () => { handleRefresh(); },
                                        })
                                    }
                                    title={t('common.refresh')}
                                >
                                    <RefreshCw size={16} />
                                </button>
                                {hasPermission('cmp.devices.create') && (
                                    <div className="device-list-action-import-wrap">
                                        <CmpSmartImport onSuccess={handleRefresh} />
                                    </div>
                                )}
                            </div>
                        )}
                        <div className={`device-list-column-settings ${isMobile ? 'is-mobile' : ''}`}>
                            <ColumnSettingsDropdown
                                columns={availableColumns}
                                visibleColumns={new Set(visibleColumns)}
                                onChange={handleColumnVisibilityChange}
                                onSelectAll={() => handleSelectAllColumns(availableColumns.map((c) => c.key))}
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
                            placeholder={t('cmp.device_list.search_placeholder_simple')}
                            onChange={handleSearch}
                            onClear={() => handleSearch('')}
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
                {/* Filter Section */}
                <div className={`px-5 pb-2 device-list-filter-wrap ${isMobile ? 'is-mobile' : ''}`}>
                    <DeviceFilter
                        filterGroups={filterGroups}
                        selectedFilters={filterState}
                        mobileMainOnly={isMobile}
                        onFilterChange={(key, values) => {
                            setFilterState(prev => ({ ...prev, [key]: values }));
                            setPagination(prev => ({ ...prev, current: 1 })); // Reset pagination on filter
                        }}
                        onClearFilters={() => {
                            setFilterState({});
                            setPagination(prev => ({ ...prev, current: 1 }));
                        }}
                    />
                </div>

                <SimpleTable
                    columns={columns}
                    dataSource={devices}
                    loading={loading}
                    rowKey="_id"
                    pagination={false}
                    emptyText={t('cmp.device_list.empty_text_cmp')}
                />

                <AppPagination
                    current={pagination.current}
                    pageSize={pagination.pageSize}
                    total={total}
                    showSizeChanger={!isMobile}
                    showQuickJumper={!isMobile}
                    showTotal={(total, range) =>
                        isMobile ? `${total} devices` : `${range[0]}-${range[1]} of ${total} devices`}
                    onChange={(p, s) => {
                        setPagination({ current: p, pageSize: s || 10 });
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

export default CmpDeviceList;
