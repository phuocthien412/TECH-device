import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { ClientDevice } from '../../types/client';
import ContractOverviewCard from '../../components/common/ContractOverviewCard';
import type { ColumnType } from '../../components/common/SimpleTable';
import EmptyData from '../../components/common/EmptyData';
import '../../styles/client-contract-overview.css';

const ClientContractOverview: React.FC = () => {
    const { t } = useTranslation();

    const getSpecValue = (record: ClientDevice, key: string): string => {
        const raw = record.display?.[key];
        if (raw === null || raw === undefined) return '';
        if (typeof raw === 'string') return raw;
        if (typeof raw === 'number') return String(raw);
        if (Array.isArray(raw)) return raw.join(', ');
        return String(raw);
    };

    // Định nghĩa tất cả các cột
    const allColumns: ColumnType<ClientDevice>[] = useMemo(
        () => [
            { title: t('client.overview.contract_id'), key: 'contract_id', dataIndex: 'specs', width: 140, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Contract ID') || getSpecValue(r, 'contract_id') || '-' },
            { title: t('client.overview.deal_name'), key: 'deal_name', width: 180, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Deal Name') || '-' },
            { title: t('client.overview.end_user'), key: 'end_user', width: 140, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'End User') || '-' },
            { title: t('client.overview.si'), key: 'si', width: 140, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'SI') || '-' },
            { title: t('client.overview.si_pic'), key: 'si_pic', width: 180, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'SI PIC') || '-' },
            { title: t('client.overview.si_email'), key: 'si_email', width: 200, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'SI Email') || '-' },
            { title: t('client.overview.si_phone'), key: 'si_phone', width: 150, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'SI Phone') || '-' },
            { title: t('client.overview.distributor'), key: 'distributor', width: 200, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Distributor') || '-' },
            { title: t('client.overview.product_model'), key: 'product_model', width: 220, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Product Model') || r.name || '-' },
            { title: t('client.overview.serial'), key: 'serial', width: 160, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Serial Number') || '-' },
            { title: t('client.overview.quantity'), key: 'quantity', width: 100, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Quantity') || '-' },
            { title: t('client.overview.sla_detail'), key: 'sla_detail', width: 260, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Service Level Agreement') || '-' },
            { title: t('client.overview.maintenance_year'), key: 'maintenance_year', width: 120, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Maintenance Year') || '-' },
            { title: t('client.overview.sla'), key: 'sla', width: 150, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'SLA') || '-' },
            { title: t('client.overview.start_date'), key: 'start_date', width: 140, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Start Date') || '-' },
            { title: t('client.overview.end_date'), key: 'end_date', width: 140, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'End Date') || '-' },
            { title: t('client.overview.note'), key: 'note', width: 200, render: (_: unknown, r: ClientDevice) => getSpecValue(r, 'Note') || '-' }
        ],
        [t]
    );

    return (
        <ContractOverviewCard<ClientDevice>
            title={t('client.overview.title')}
            subtitle={t('client.overview.subtitle')}
            allColumns={allColumns}
            storageKey="client_contract_visible_columns"
            classPrefix="client"
            emptyText={<EmptyData description={t('client.product_list.empty_state')} />}
            columnsLabel={t('client.overview.columns', 'Cột')}
            columnSettingsLabel={t('client.overview.column_settings', 'Cài đặt cột')}
            selectAllLabel={t('client.overview.select_all', 'Chọn tất cả')}
            deselectAllLabel={t('client.overview.deselect_all', 'Bỏ chọn tất cả')}
        />
    );
};

export default ClientContractOverview;
