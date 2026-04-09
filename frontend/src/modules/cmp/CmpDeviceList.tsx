import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import { useNotify } from '../../hooks/useNotify';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { SimpleTable } from '../../components/common/SimpleTable';
import AppPagination from '../../components/common/AppPagination';
import DeviceFilter from '../../components/common/DeviceFilter';
import ImagePreviewModal from '../../components/common/ImagePreviewModal';
import { CmpDeviceListCard } from './deviceList/CmpDeviceListCard';
import { useCmpDeviceListData } from './deviceList/useCmpDeviceListData';
import '../../styles/common/list/device-list.css';

const CmpDeviceList: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { notify } = useNotify();
    const { confirmDelete } = useConfirmPopup();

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
        fetchFilterOptions,
        visibleColumns,
        availableColumns,
        handleColumnVisibilityChange,
        handleSelectAllColumns,
        handleDeselectAllColumns,
    } = useCmpDeviceListData({ t, navigate, confirmDelete, notify });

    return (
        <div className={isMobile ? 'cmp-device-list-container-mobile' : 'cmp-device-list-container-desktop'}>
            <CmpDeviceListCard
                isMobile={isMobile}
                selectedCount={selectedDevices.length}
                t={t}
                searchValue={searchValue}
                onSearch={handleSearch}
                onRefresh={handleRefresh}
                onImportSuccess={() => {
                    handleRefresh();
                    fetchFilterOptions();
                }}
                onCompare={handleCompare}
                visibleColumns={visibleColumns}
                availableColumns={availableColumns}
                onColumnVisibilityChange={handleColumnVisibilityChange}
                onSelectAllColumns={handleSelectAllColumns}
                onDeselectAllColumns={handleDeselectAllColumns}
            >
                {/* Filter Section */}
                <div className={`px-5 pb-2 cmp-device-list-filter-wrap ${isMobile ? 'is-mobile' : ''}`}>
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

                <div className="device-list-pagination-wrapper">
                    <AppPagination
                        current={pagination.current}
                        pageSize={pagination.pageSize}
                        total={total}
                        onChange={(p, s) => {
                            setPagination({ current: p, pageSize: s || 10 });
                        }}
                        align="right"
                    />
                </div>
            </CmpDeviceListCard>
            <ImagePreviewModal
                visible={!!previewImage}
                src={previewImage}
                onClose={() => setPreviewImage(null)}
            />
        </div >
    );
};

export default CmpDeviceList;
