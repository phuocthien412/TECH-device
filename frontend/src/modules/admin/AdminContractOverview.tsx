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
            { title: 'Contract ID', key: 'contract_id', width: 140, render: (_: unknown, r: Device) => getSpecValue(r, 'Contract ID') || getSpecValue(r, 'contract_id') || '-' },
            { title: 'Deal Name', key: 'deal_name', width: 180, render: (_: unknown, r: Device) => getSpecValue(r, 'Deal Name') || '-' },
            { title: 'End User', key: 'end_user', width: 140, render: (_: unknown, r: Device) => getSpecValue(r, 'End User') || '-' },
            { title: 'SI', key: 'si', width: 140, render: (_: unknown, r: Device) => getSpecValue(r, 'SI') || '-' },
            { title: 'SI PIC', key: 'si_pic', width: 180, render: (_: unknown, r: Device) => getSpecValue(r, 'SI PIC') || '-' },
            { title: 'SI Email', key: 'si_email', width: 200, render: (_: unknown, r: Device) => getSpecValue(r, 'SI Email') || '-' },
            { title: 'SI Phone', key: 'si_phone', width: 150, render: (_: unknown, r: Device) => getSpecValue(r, 'SI Phone') || '-' },
            { title: 'Distributor', key: 'distributor', width: 200, render: (_: unknown, r: Device) => getSpecValue(r, 'Distributor') || '-' },
            { title: 'Product Model', key: 'product_model', width: 220, render: (_: unknown, r: Device) => getSpecValue(r, 'Product Model') || r.name || '-' },
            { title: 'Brand', key: 'brand', width: 140, dataIndex: 'brand' },
            { title: 'Category', key: 'category', width: 160, dataIndex: 'category' },
            { title: 'Serial Number', key: 'serial', width: 160, render: (_: unknown, r: Device) => getSpecValue(r, 'Serial Number') || '-' },
            { title: 'Quantity', key: 'quantity', width: 100, render: (_: unknown, r: Device) => getSpecValue(r, 'Quantity') || '-' },
            { title: 'Service Level Agreement', key: 'sla_detail', width: 260, render: (_: unknown, r: Device) => getSpecValue(r, 'Service Level Agreement') || '-' },
            { title: 'Maintenance Year', key: 'maintenance_year', width: 120, render: (_: unknown, r: Device) => getSpecValue(r, 'Maintenance Year') || '-' },
            { title: 'SLA', key: 'sla', width: 150, render: (_: unknown, r: Device) => getSpecValue(r, 'SLA') || '-' },
            { title: 'Start Date', key: 'start_date', width: 140, render: (_: unknown, r: Device) => getSpecValue(r, 'Start Date') || '-' },
            { title: 'End Date', key: 'end_date', width: 140, render: (_: unknown, r: Device) => getSpecValue(r, 'End Date') || '-' },
            { title: 'Status', key: 'status', width: 140, render: (_: unknown, r: Device) => getSpecValue(r, 'status') || '-' },
            { title: 'Note', key: 'note', width: 200, render: (_: unknown, r: Device) => getSpecValue(r, 'Note') || '-' }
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
