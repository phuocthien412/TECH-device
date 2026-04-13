import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { Device } from '../../types/device';
import ContractOverviewCard from '../../components/common/ContractOverviewCard';
import type { ColumnType } from '../../components/common/SimpleTable';
import EmptyData from '../../components/common/EmptyData';
import '../../styles/admin/admin-contract-overview.css';

const AdminContractOverview: React.FC = () => {
    const { t } = useTranslation();

    const getSpecValue = (record: Device, key: string): string => {
        const raw = record.display?.[key];
        if (raw === null || raw === undefined) return '';
        if (typeof raw === 'string') return raw;
        if (typeof raw === 'number') return String(raw);
        if (Array.isArray(raw)) return raw.join(', ');
        return String(raw);
    };

    // Định nghĩa tất cả các cột
    const allColumns: ColumnType<Device>[] = useMemo(
        () => [
            { title: t('admin.overview.contract_id', 'Contract ID'), key: 'contract_id', width: 140, render: (_: unknown, r: Device) => getSpecValue(r, 'Contract ID') || getSpecValue(r, 'contract_id') || '-' },
            { title: t('admin.overview.deal_name', 'Deal Name'), key: 'deal_name', width: 180, render: (_: unknown, r: Device) => getSpecValue(r, 'Deal Name') || '-' },
            { title: t('admin.overview.end_user', 'End User'), key: 'end_user', width: 140, render: (_: unknown, r: Device) => getSpecValue(r, 'End User') || '-' },
            { title: t('admin.overview.si', 'SI'), key: 'si', width: 140, render: (_: unknown, r: Device) => getSpecValue(r, 'SI') || '-' },
            { title: t('admin.overview.si_pic', 'SI PIC'), key: 'si_pic', width: 180, render: (_: unknown, r: Device) => getSpecValue(r, 'SI PIC') || '-' },
            { title: t('admin.overview.si_email', 'SI Email'), key: 'si_email', width: 200, render: (_: unknown, r: Device) => getSpecValue(r, 'SI Email') || '-' },
            { title: t('admin.overview.si_phone', 'SI Phone'), key: 'si_phone', width: 150, render: (_: unknown, r: Device) => getSpecValue(r, 'SI Phone') || '-' },
            { title: t('admin.overview.distributor', 'Distributor'), key: 'distributor', width: 200, render: (_: unknown, r: Device) => getSpecValue(r, 'Distributor') || '-' },
            { title: t('admin.overview.product_model', 'Product Model'), key: 'product_model', width: 220, render: (_: unknown, r: Device) => getSpecValue(r, 'Product Model') || r.name || '-' },
            { title: t('common.brand', 'Brand'), key: 'brand', width: 140, dataIndex: 'brand' },
            { title: t('common.category', 'Category'), key: 'category', width: 160, dataIndex: 'category' },
            { title: t('admin.overview.serial', 'Serial Number'), key: 'serial', width: 160, render: (_: unknown, r: Device) => getSpecValue(r, 'Serial Number') || '-' },
            { title: t('admin.overview.quantity', 'Quantity'), key: 'quantity', width: 100, render: (_: unknown, r: Device) => getSpecValue(r, 'Quantity') || '-' },
            { title: t('admin.overview.sla_detail', 'Service Level Agreement'), key: 'sla_detail', width: 260, render: (_: unknown, r: Device) => getSpecValue(r, 'Service Level Agreement') || '-' },
            { title: t('admin.overview.maintenance_year', 'Maintenance Year'), key: 'maintenance_year', width: 120, render: (_: unknown, r: Device) => getSpecValue(r, 'Maintenance Year') || '-' },
            { title: t('admin.overview.sla', 'SLA'), key: 'sla', width: 150, render: (_: unknown, r: Device) => getSpecValue(r, 'SLA') || '-' },
            { title: t('admin.overview.start_date', 'Start Date'), key: 'start_date', width: 140, render: (_: unknown, r: Device) => getSpecValue(r, 'Start Date') || '-' },
            { title: t('admin.overview.end_date', 'End Date'), key: 'end_date', width: 140, render: (_: unknown, r: Device) => getSpecValue(r, 'End Date') || '-' },
            { title: t('common.status', 'Status'), key: 'status', width: 140, render: (_: unknown, r: Device) => getSpecValue(r, 'status') || '-' },
            { title: t('admin.overview.note', 'Note'), key: 'note', width: 200, render: (_: unknown, r: Device) => getSpecValue(r, 'Note') || '-' }
        ],
        []
    );

    return (
        <ContractOverviewCard<Device>
            title={t('admin.overview.title', 'Tổng quan hợp đồng & thiết bị')}
            subtitle={t('admin.overview.subtitle', 'Bảng cột giống Excel hiển thị tất cả trường theo hợp đồng.')}
            allColumns={allColumns}
            storageKey="admin_contract_visible_columns"
            classPrefix="admin"
            emptyText={<EmptyData description={t('admin.notifications.no_notifications', 'No data')} />}
            columnsLabel={t('admin.overview.columns', 'Cột')}
            // columnSettingsLabel={t('admin.overview.column_settings', 'Cài đặt cột')}
            selectAllLabel={t('admin.overview.select_all', 'Chọn tất cả')}
            deselectAllLabel={t('admin.overview.deselect_all', 'Bỏ chọn tất cả')}
            searchPlaceholder={t('admin.overview.search', 'Tìm kiếm...')}
        />
    );
};

export default AdminContractOverview;
