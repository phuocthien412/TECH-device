import React from 'react';
import type { TFunction } from 'i18next';
import type { NavigateFunction } from 'react-router-dom';
import { ChevronDown, ChevronUp, Edit3, Trash2 } from 'lucide-react';
import Tag from '../../../components/ui/Tag';
import { type ColumnType } from '../../../components/common/SimpleTable';
import type { Device } from '../../../types/device';

type SortOrder = 'ascend' | 'descend' | undefined;

type BuildSrlDeviceColumnsParams = {
    t: TFunction;
    navigate: NavigateFunction;
    isMobile: boolean;
    showActions: boolean;
    sortOrder: SortOrder;
    getImageUrl: (path?: string) => string;
    getPrimaryImage: (record: Device) => string | undefined;
    getSpecValue: (record: Device, key: string) => string;
    getDaysRemaining: (endDateValue: string) => number | null;
    getServiceStatusMeta: (value?: string) => { tone?: React.ComponentProps<typeof Tag>['tone']; label: string } | null;
    onSortDays: () => void;
    onPreviewImage: (src: string) => void;
    onDelete: (id: string) => void;
    confirmDelete: (args: { title: string; content: string; onConfirm: () => void }) => void;
    formatDate: (value: string) => string;
    truncateText: (value: string, maxLength: number) => string;
    hasPermission: (permission?: any) => boolean;
};

export const buildSrlDeviceColumns = ({
    t,
    navigate,
    isMobile,
    showActions,
    sortOrder,
    getImageUrl,
    getPrimaryImage,
    getSpecValue,
    getDaysRemaining,
    getServiceStatusMeta,
    onSortDays,
    onPreviewImage,
    onDelete,
    confirmDelete,
    formatDate,
    truncateText,
    hasPermission,
}: BuildSrlDeviceColumnsParams): ColumnType<Device>[] => {
    const baseColumns: ColumnType<Device>[] = [
        {
            title: t('cmp.device_list.image'),
            key: 'image',
            width: 80,
            render: (_value, record) => {
                const primaryImage = getPrimaryImage(record);
                const imgSrc = primaryImage ? getImageUrl(primaryImage) : '/images/customer-logo.png';
                return (
                    <img
                        src={imgSrc}
                        alt={record.name}
                        className={`device-list-image-preview ${isMobile ? 'mobile' : 'desktop'}`}
                        style={{ cursor: 'pointer' }}
                        onClick={() => onPreviewImage(imgSrc)}
                        onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            if (target.src !== window.location.origin + '/images/customer-logo.png') {
                                target.src = '/images/customer-logo.png';
                            }
                        }}
                    />
                );
            },
        },
        {
            title: t('cmp.device_list.device_name'),
            key: 'name',
            render: (_value, record) => {
                const end = getSpecValue(record, 'End Date') || getSpecValue(record, 'end_date');
                const days = getDaysRemaining(end);
                let daysTone: React.ComponentProps<typeof Tag>['tone'] = 'green';
                let daysLabel = t('cmp.device_list.active', { days });
                if (days === null) {
                    daysTone = 'neutral';
                    daysLabel = '-';
                } else if (days < 0) {
                    daysTone = 'red';
                    daysLabel = t('cmp.device_list.expired');
                } else if (days <= 90) {
                    daysTone = 'orange';
                    daysLabel = t('cmp.device_list.expiring_soon', { days });
                }
                const statusLabel = days === null
                    ? t('cmp.device_list.status_unknown')
                    : days < 0
                        ? t('cmp.device_list.expired')
                        : days <= 90
                            ? t('cmp.device_list.expiring_label')
                            : t('cmp.device_list.active_short');
                const statusTone: React.ComponentProps<typeof Tag>['tone'] =
                    days === null ? 'neutral' : days < 0 ? 'red' : days <= 90 ? 'orange' : 'green';

                const contractId = isMobile ? (getSpecValue(record, 'Contract ID') || getSpecValue(record, 'contract_id')) : null;
                const serial = isMobile ? (getSpecValue(record, 'Serial Number') || getSpecValue(record, 'serial_number')) : null;
                const slaDetail = isMobile ? (getSpecValue(record, 'Service Level Agreement') || getSpecValue(record, 'SLA') || getSpecValue(record, 'service_level_agreement') || getSpecValue(record, 'sla')) : null;

                return (
                    <div>
                        <button
                            type="button"
                            className={`device-list-name-link ${isMobile ? 'mobile' : 'desktop'}`}
                            onClick={() => navigate(`/admin/srl/devices/${record._id}`)}
                            title={record.name}
                        >
                            {record.name}
                        </button>
                        {(record.brand || record.category) && (
                            <div className="device-list-tags">
                                {record.brand && <Tag tone="blue">{record.brand}</Tag>}
                                {record.category && <Tag tone="green">{record.category}</Tag>}
                            </div>
                        )}
                        {isMobile && (
                            <div className="device-list-mobile-info">
                                <div className="device-list-mobile-tags">
                                    <Tag tone={daysTone}>{daysLabel}</Tag>
                                    <Tag tone={statusTone}>{statusLabel}</Tag>
                                </div>

                                {(contractId || serial || slaDetail) && (
                                    <div className="device-list-mobile-details">
                                        {contractId && (
                                            <div className="device-list-mobile-detail-row">
                                                <span className="device-list-mobile-label">{t('cmp.device_list.contract')}:</span>
                                                <span className="device-list-mobile-value">{contractId}</span>
                                            </div>
                                        )}
                                        {serial && (
                                            <div className="device-list-mobile-detail-row">
                                                <span className="device-list-mobile-label">{t('cmp.device_list.serial')}:</span>
                                                <span className="device-list-mobile-value">{serial}</span>
                                            </div>
                                        )}
                                        {slaDetail && (
                                            <div className="device-list-mobile-detail-row">
                                                <span className="device-list-mobile-label">SLA:</span>
                                                <span className="device-list-mobile-value">{slaDetail}</span>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                );
            },
        },
    ];

    if (!isMobile) {
        baseColumns.push(
            {
                title: t('cmp.device_list.contract'),
                key: 'contract',
                render: (_value, record) => {
                    const contractId = getSpecValue(record, 'Contract ID') || getSpecValue(record, 'contract_id');
                    const dealName = getSpecValue(record, 'Deal Name') || getSpecValue(record, 'deal_name');
                    return (
                        <div className="device-list-spec-container">
                            <span className="device-list-code-text">{contractId || '-'}</span>
                            <span className="device-list-muted">{dealName || '-'}</span>
                        </div>
                    );
                },
            },
            {
                title: t('cmp.device_list.serial'),
                key: 'serial',
                render: (_value, record) => {
                    const serial = getSpecValue(record, 'Serial Number') || getSpecValue(record, 'serial_number');
                    return <span className="device-list-muted">{serial || '-'}</span>;
                },
            },
            {
                title: 'SLA',
                key: 'sla',
                render: (_value, record) => {
                    const slaDetail = getSpecValue(record, 'Service Level Agreement') || getSpecValue(record, 'SLA') || getSpecValue(record, 'service_level_agreement') || getSpecValue(record, 'sla');
                    const year = getSpecValue(record, 'Maintenance Year') || getSpecValue(record, 'year') || getSpecValue(record, 'maintenance_year');
                    return (
                        <div className="device-list-spec-container">
                            <span>{slaDetail || '-'}</span>
                            {year && <span className="device-list-muted">{year}</span>}
                        </div>
                    );
                },
            },
            {
                title: t('cmp.device_list.timeline'),
                key: 'timeline',
                render: (_value, record) => {
                    const start = getSpecValue(record, 'Start Date') || getSpecValue(record, 'start_date');
                    const end = getSpecValue(record, 'End Date') || getSpecValue(record, 'end_date');
                    const startText = start ? formatDate(start) : '-';
                    const endText = end ? formatDate(end) : '-';
                    return (
                        <div className="device-list-timeline-container">
                            <span className="device-list-muted">Start: {startText}</span>
                            <span className="device-list-muted">End: {endText}</span>
                        </div>
                    );
                },
            },
            {
                title: (
                    <div onClick={onSortDays} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
                        {t('cmp.device_list.days_remaining')}
                        {sortOrder === 'ascend' && <ChevronUp size={14} />}
                        {sortOrder === 'descend' && <ChevronDown size={14} />}
                    </div>
                ),
                key: 'days_remaining',
                render: (_value, record) => {
                    const end = getSpecValue(record, 'End Date') || getSpecValue(record, 'end_date');
                    const days = getDaysRemaining(end);
                    let daysTone: React.ComponentProps<typeof Tag>['tone'] = 'green';
                    let daysLabel = t('cmp.device_list.active', { days });
                    if (days === null) {
                        daysTone = 'neutral';
                        daysLabel = '-';
                    } else if (days < 0) {
                        daysTone = 'red';
                        daysLabel = t('cmp.device_list.expired');
                    } else if (days <= 90) {
                        daysTone = 'orange';
                        daysLabel = t('cmp.device_list.expiring_soon', { days });
                    }
                    return <Tag tone={daysTone} style={{ whiteSpace: 'nowrap' }}>{daysLabel}</Tag>;
                },
            },
            {
                title: t('cmp.device_list.status'),
                key: 'status',
                render: (_value, record) => {
                    const end = getSpecValue(record, 'End Date') || getSpecValue(record, 'end_date');
                    const days = getDaysRemaining(end);
                    const statusLabel = days === null
                        ? t('cmp.device_list.status_unknown')
                        : days < 0
                            ? t('cmp.device_list.expired')
                            : days <= 90
                                ? t('cmp.device_list.expiring_label')
                                : t('cmp.device_list.active_short');
                    const statusTone: React.ComponentProps<typeof Tag>['tone'] =
                        days === null ? 'neutral' : days < 0 ? 'red' : days <= 90 ? 'orange' : 'green';
                    return <Tag tone={statusTone}>{statusLabel}</Tag>;
                },
            },
            {
                title: t('cmp.device_list.service_status'),
                key: 'service_status',
                render: (_value, record) => {
                    const serviceMeta = getServiceStatusMeta(record.service_status);
                    return serviceMeta ? <Tag tone={serviceMeta.tone}>{serviceMeta.label}</Tag> : <span className="device-list-muted">-</span>;
                },
            },
            {
                title: t('cmp.device_list.note'),
                key: 'note',
                render: (_value, record) => {
                    const note = getSpecValue(record, 'Note') || getSpecValue(record, 'note');
                    const preview = note ? truncateText(note, 60) : '-';
                    return <span className="device-list-muted" title={note || '-'}>{preview}</span>;
                },
            }
        );
    }

    if (showActions) {
        baseColumns.push({
            title: t('cmp.device_list.actions'),
            key: 'actions',
            render: (_value, record) => (
                <div className="device-list-actions">
                    {hasPermission('devices.edit') && (
                        <button
                            type="button"
                            className="ui-button ui-button-ghost"
                            onClick={() => navigate(`/admin/srl/devices/${record._id}/edit`)}
                            title={t('common.edit')}
                        >
                            <Edit3 size={16} />
                        </button>
                    )}
                    {hasPermission('devices.delete') && (
                        <button
                            type="button"
                            className="ui-button ui-button-ghost ui-button-danger"
                            onClick={() =>
                                confirmDelete({
                                    title: t('common.confirm_delete'),
                                    content: t('common.confirm_delete_content', { name: record.name }),
                                    onConfirm: () => onDelete(record._id),
                                })
                            }
                            title={t('common.delete')}
                        >
                            <Trash2 size={16} />
                        </button>
                    )}
                </div>
            ),
        });
    }

    return baseColumns;
};
