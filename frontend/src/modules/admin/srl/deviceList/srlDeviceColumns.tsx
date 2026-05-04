import React from 'react';
import type { TFunction } from 'i18next';
import type { NavigateFunction } from 'react-router-dom';
import { ArrowUpDown, ChevronDown, ChevronUp, Edit3, Trash2 } from 'lucide-react';
import Tag from '../../../../components/ui/Tag';
import TooltipHelp from '../../../../components/ui/TooltipHelp';
import HighlightText from '../../../../components/common/HighlightText';
import { type ColumnType } from '../../../../components/common/SimpleTable';
import type { Device } from '../../../../types/device';
import type { PermissionKey } from '../../../../types/admin';
type BuildSrlDeviceColumnsParams = {
    t: TFunction;
    navigate: NavigateFunction;
    isMobile: boolean;
    visibleColumns: Set<string>;
    showActions: boolean;
    sortState: { columnKey?: string; order?: 'ascend' | 'descend' };
    getImageUrl: (path?: string) => string;
    getPrimaryImage: (record: Device) => string | undefined;
    getSpecValue: (record: Device, key: string) => string;
    getDaysRemaining: (endDateValue: string) => number | null;
    getServiceStatusMeta: (value?: string) => { tone?: React.ComponentProps<typeof Tag>['tone']; label: string } | null;
    getDeviceBrand: (record: Device) => string;
    getDeviceCategory: (record: Device) => string;
    onSort: (columnKey: string) => void;
    onPreviewImage: (src: string) => void;
    onDelete: (id: string) => void;
    onUpdateNote: (id: string, note: string) => void;
    confirmDelete: (args: { title: string; content: string; onConfirm: () => void }) => void;
    formatDate: (value: string) => string;
    truncateText: (value: string, maxLength: number) => string;
    hasPermission: (permission?: PermissionKey) => boolean;
    searchValue: string;
};

const EditableNote: React.FC<{
    id: string;
    initialValue: string;
    onSave: (id: string, value: string) => void;
    truncateText: (v: string, m: number) => string;
    t: TFunction;
}> = ({ id, initialValue, onSave, truncateText, t }) => {
    const [isEditing, setIsEditing] = React.useState(false);
    const [value, setValue] = React.useState(initialValue);

    // Sync with initialValue if it changes externally
    React.useEffect(() => {
        setValue(initialValue);
    }, [initialValue]);

    const handleBlur = () => {
        setIsEditing(false);
        if (value !== initialValue) {
            onSave(id, value);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && e.ctrlKey) {
            handleBlur();
        }
        if (e.key === 'Escape') {
            setValue(initialValue);
            setIsEditing(false);
        }
    };

    if (isEditing) {
        return (
            <textarea
                className="device-list-inline-note-edit"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onBlur={handleBlur}
                onKeyDown={handleKeyDown}
                autoFocus
                placeholder={t('cmp.device_list.note_placeholder', 'Nhập ghi chú...')}
            />
        );
    }

    // Hide formulas like =IF(...)
    const displayValue = initialValue?.trim().startsWith('=') ? '-' : initialValue;
    const preview = displayValue ? truncateText(displayValue, 60) : '-';

    return (
        <div 
            className="device-list-inline-note-view" 
            onClick={() => setIsEditing(true)}
            title={t('cmp.device_list.click_to_edit', 'Nhấn để sửa ghi chú')}
        >
            <span className="device-list-muted">{preview}</span>
        </div>
    );
};

export const buildSrlDeviceColumns = ({
    t,
    navigate,
    isMobile,
    visibleColumns,
    showActions,
    sortState,
    getImageUrl,
    getPrimaryImage,
    getSpecValue,
    getDaysRemaining,
    getServiceStatusMeta,
    getDeviceBrand,
    getDeviceCategory,
    onSort,
    onPreviewImage,
    onDelete,
    onUpdateNote,
    confirmDelete,
    formatDate,
    truncateText,
    hasPermission,
    searchValue,
}: BuildSrlDeviceColumnsParams): ColumnType<Device>[] => {
    const baseColumns: ColumnType<Device>[] = [
        {
            title: t('cmp.device_list.image'),
            key: 'image',
            width: 80,
            render: (_value: unknown, record: Device) => {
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
            render: (_value: unknown, record: Device) => {
                // Strip trailing " - <serial>" suffix from display name (e.g. "Aruba 7030 - SN-ACT-001" -> "Aruba 7030")
                const displayName = record.name?.includes(' - ')
                    ? record.name.split(' - ').slice(0, -1).join(' - ').trim()
                    : record.name;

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
                } else if (days <= 30) {
                    daysTone = 'red';
                    daysLabel = t('cmp.device_list.expiring_soon', { days });
                } else if (days <= 90) {
                    daysTone = 'orange';
                } else if (days <= 180) {
                    daysTone = 'yellow';
                }

                const statusLabel = days === null
                    ? t('cmp.device_list.status_unknown')
                    : days < 0
                        ? t('cmp.device_list.expired')
                        : days <= 30
                            ? t('cmp.device_list.expiring_label')
                            : t('cmp.device_list.active_short');
                
                let statusTone: React.ComponentProps<typeof Tag>['tone'] = 'green';
                if (days === null) statusTone = 'neutral';
                else if (days < 0) statusTone = 'red';
                else if (days <= 30) statusTone = 'red';
                else if (days <= 90) statusTone = 'orange';
                else if (days <= 180) statusTone = 'yellow';

                const contractId = isMobile ? (getSpecValue(record, 'Contract ID') || getSpecValue(record, 'contract_id')) : null;
                const serial = isMobile ? (getSpecValue(record, 'Serial Number') || getSpecValue(record, 'serial_number')) : null;
                const slaDetail = isMobile ? (getSpecValue(record, 'Service Level Agreement') || getSpecValue(record, 'SLA') || getSpecValue(record, 'service_level_agreement') || getSpecValue(record, 'sla')) : null;
                const timeline = isMobile
                    ? (() => {
                        const start = getSpecValue(record, 'Start Date') || getSpecValue(record, 'start_date');
                        const end = getSpecValue(record, 'End Date') || getSpecValue(record, 'end_date');
                        return start && end ? `${formatDate(start)} -> ${formatDate(end)}` : start || end || '';
                    })()
                    : null;
                const noteValue = isMobile ? (getSpecValue(record, 'Note') || getSpecValue(record, 'note') || '') : '';

                const showContract = visibleColumns.has('contract');
                const showSerial = visibleColumns.has('serial');
                const showSla = visibleColumns.has('sla');
                const showTimeline = visibleColumns.has('timeline');
                const showDaysRemaining = visibleColumns.has('days_remaining');
                const showStatus = visibleColumns.has('status');
                const showServiceStatus = visibleColumns.has('service_status');
                const showNote = visibleColumns.has('note');
                const serviceStatusMeta = getServiceStatusMeta(record.service_status);

                return (
                    <div>
                        <button
                            type="button"
                            className={`device-list-name-link device-list-name-link-multiline ${isMobile ? 'mobile' : 'desktop'}`}
                            onClick={() => navigate(`/admin/srl/devices/${record._id}`)}
                            title={record.name}
                        >
                            <HighlightText text={displayName || ''} query={searchValue} />
                        </button>
                        {isMobile && (
                            <div className="device-list-mobile-info">
                                {(showDaysRemaining || showStatus || showServiceStatus) && (
                                    <div className="device-list-mobile-tags">
                                        {showDaysRemaining && <Tag tone={daysTone}>{daysLabel}</Tag>}
                                        {showStatus && <Tag tone={statusTone}>{statusLabel}</Tag>}
                                        {showServiceStatus && serviceStatusMeta && <Tag tone={serviceStatusMeta.tone}>{serviceStatusMeta.label}</Tag>}
                                    </div>
                                )}

                                {(showContract || showSerial || showSla || showTimeline || showNote || visibleColumns.has('brand') || visibleColumns.has('category')) && (
                                    <div className="device-list-mobile-details">
                                        {visibleColumns.has('brand') && (() => {
                                            const brand = getDeviceBrand(record);
                                            return brand ? (
                                                <div className="device-list-mobile-detail-row">
                                                    <span className="device-list-mobile-label">{t('common.brand')}:</span>
                                                    <span className="device-list-mobile-value"><Tag tone="blue">{brand}</Tag></span>
                                                </div>
                                            ) : null;
                                        })()}
                                        {visibleColumns.has('category') && (() => {
                                            const category = getDeviceCategory(record);
                                            return category ? (
                                                <div className="device-list-mobile-detail-row">
                                                    <span className="device-list-mobile-label">{t('common.category')}:</span>
                                                    <span className="device-list-mobile-value"><Tag tone="green">{category}</Tag></span>
                                                </div>
                                            ) : null;
                                        })()}
                                        {showContract && contractId && (
                                            <div className="device-list-mobile-detail-row">
                                                <span className="device-list-mobile-label">{t('cmp.device_list.contract')}:</span>
                                                <span className="device-list-mobile-value">{contractId}</span>
                                            </div>
                                        )}
                                        {showSerial && serial && (
                                            <div className="device-list-mobile-detail-row">
                                                <span className="device-list-mobile-label">{t('cmp.device_list.serial')}:</span>
                                                <span className="device-list-mobile-value" style={{ 
                                                    fontWeight: 700, 
                                                    color: 'var(--ui-primary)',
                                                    fontFamily: 'monospace'
                                                }}>
                                                    <HighlightText text={serial} query={searchValue} />
                                                </span>
                                            </div>
                                        )}
                                        {showSla && slaDetail && (
                                            <div className="device-list-mobile-detail-row">
                                                <span className="device-list-mobile-label">SLA:</span>
                                                <span className="device-list-mobile-value">{slaDetail}</span>
                                            </div>
                                        )}
                                        {showTimeline && timeline && (
                                            <div className="device-list-mobile-detail-row">
                                                <span className="device-list-mobile-label">{t('cmp.device_list.timeline')}:</span>
                                                <span className="device-list-mobile-value">{timeline}</span>
                                            </div>
                                        )}
                                        {showNote && noteValue && (
                                            <div className="device-list-mobile-detail-row">
                                                <span className="device-list-mobile-label">{t('cmp.device_list.note')}:</span>
                                                <span className="device-list-mobile-value">{truncateText(noteValue, 60)}</span>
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
        {
            title: t('common.brand', 'Thương hiệu'),
            key: 'brand',
            width: 120,
            render: (_value: unknown, record: Device) => {
                const brand = getDeviceBrand(record);
                return brand ? (
                    <Tag tone="blue" style={{ fontSize: '12px', whiteSpace: 'nowrap' }}>{brand}</Tag>
                ) : <span className="device-list-muted" style={{ whiteSpace: 'nowrap' }}>-</span>;
            },
        },
        {
            title: t('common.category', 'Danh mục'),
            key: 'category',
            width: 120,
            render: (_value: unknown, record: Device) => {
                const category = getDeviceCategory(record);
                return category ? (
                    <Tag tone="green" style={{ fontSize: '12px', whiteSpace: 'nowrap' }}>{category}</Tag>
                ) : <span className="device-list-muted" style={{ whiteSpace: 'nowrap' }}>-</span>;
            },
        },
    ];

    if (!isMobile) {
        baseColumns.push(
            {
                title: t('cmp.device_list.contract'),
                key: 'contract',
                render: (_value: unknown, record: Device) => {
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
                width: 160,
                render: (_value: unknown, record: Device) => {
                    const serial = getSpecValue(record, 'Serial Number') || getSpecValue(record, 'serial_number');
                    if (!serial) return <span className="device-list-muted">-</span>;
                    return (
                        <div className="device-list-sn-badge" style={{ 
                            fontWeight: 700, 
                            color: 'var(--ui-primary)',
                            fontFamily: 'monospace',
                            fontSize: '13px',
                            background: 'rgba(var(--ui-primary-rgb), 0.1)',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            display: 'inline-block'
                        }}>
                            <HighlightText text={serial} query={searchValue} />
                        </div>
                    );
                },
            },
            {
                title: 'SLA',
                key: 'sla',
                render: (_value: unknown, record: Device) => {
                    const slaDetail = getSpecValue(record, 'Service Level Agreement') || getSpecValue(record, 'SLA') || getSpecValue(record, 'service_level_agreement') || getSpecValue(record, 'sla');
                    const year = getSpecValue(record, 'Maintenance Year') || getSpecValue(record, 'year') || getSpecValue(record, 'maintenance_year');
                    return (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '180px', maxWidth: '300px', whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: '1.4' }}>
                            <span>{slaDetail || '-'}</span>
                            {year && <span className="device-list-muted">{year}</span>}
                        </div>
                    );
                },
            },
            {
                title: (
                    <button
                        type="button"
                        onClick={() => onSort('timeline')}
                        style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap', border: 0, background: 'transparent', padding: 0, font: 'inherit', color: 'inherit' }}
                        aria-label={t('common.sort')}
                        title={t('common.sort')}
                    >
                        {t('cmp.device_list.timeline')}
                        {sortState.columnKey === 'timeline' && sortState.order === 'ascend' && <ChevronUp size={14} />}
                        {sortState.columnKey === 'timeline' && sortState.order === 'descend' && <ChevronDown size={14} />}
                        {(sortState.columnKey !== 'timeline' || !sortState.order) && <ArrowUpDown size={14} />}
                    </button>
                ),
                key: 'timeline',
                render: (_value: unknown, record: Device) => {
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
                    <button
                        type="button"
                        onClick={() => onSort('days_remaining')}
                        style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap', border: 0, background: 'transparent', padding: 0, font: 'inherit' }}
                        aria-label={t('common.sort', 'Sort')}
                        title={t('common.sort', 'Sort')}
                    >
                        {t('cmp.device_list.days_remaining')}
                        {sortState.columnKey === 'days_remaining' && sortState.order === 'ascend' && <ChevronUp size={14} />}
                        {sortState.columnKey === 'days_remaining' && sortState.order === 'descend' && <ChevronDown size={14} />}
                        {(sortState.columnKey !== 'days_remaining' || !sortState.order) && <ArrowUpDown size={14} />}
                    </button>
                ),
                key: 'days_remaining',
                render: (_value: unknown, record: Device) => {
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
                    } else if (days <= 30) {
                        daysTone = 'red';
                        daysLabel = t('cmp.device_list.expiring_soon', { days });
                    } else if (days <= 90) {
                        daysTone = 'orange';
                    } else if (days <= 180) {
                        daysTone = 'yellow';
                    }
                    return <Tag tone={daysTone} style={{ whiteSpace: 'nowrap' }}>{daysLabel}</Tag>;
                },
            },
            {
                title: (
                    <button
                        type="button"
                        onClick={() => onSort('status')}
                        style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap', border: 0, background: 'transparent', padding: 0, font: 'inherit' }}
                        aria-label={t('common.sort')}
                        title={t('common.sort')}
                    >
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                            {t('cmp.device_list.status')}
                            <TooltipHelp 
                                title={t('cmp.device_list.status_legend', 'Trạng thái hợp đồng')}
                                content={`
                                    <div class="tooltip-row">
                                        <div class="tooltip-dot" style="background-color: #dc2626"></div>
                                        <span>${t('cmp.device_list.red_desc', 'Hết hạn hoặc sắp hết hạn (≤ 30 ngày)')}</span>
                                    </div>
                                    <div class="tooltip-row">
                                        <div class="tooltip-dot" style="background-color: #d97706"></div>
                                        <span>${t('cmp.device_list.orange_desc', 'Sắp đến hạn (31 - 90 ngày)')}</span>
                                    </div>
                                    <div class="tooltip-row">
                                        <div class="tooltip-dot" style="background-color: #ca8a04"></div>
                                        <span>${t('cmp.device_list.yellow_desc', 'Còn hạn (91 - 180 ngày)')}</span>
                                    </div>
                                    <div class="tooltip-row">
                                        <div class="tooltip-dot" style="background-color: #16a34a"></div>
                                        <span>${t('cmp.device_list.green_desc', 'Còn hạn dài (> 180 ngày)')}</span>
                                    </div>
                                `}
                            />
                        </div>
                        {sortState.columnKey === 'status' && sortState.order === 'ascend' && <ChevronUp size={14} />}
                        {sortState.columnKey === 'status' && sortState.order === 'descend' && <ChevronDown size={14} />}
                        {(sortState.columnKey !== 'status' || !sortState.order) && <ArrowUpDown size={14} />}
                    </button>
                ),
                key: 'status',
                width: 120,
                render: (_value: unknown, record: Device) => {
                    const end = getSpecValue(record, 'End Date') || getSpecValue(record, 'end_date');
                    const days = getDaysRemaining(end);
                    const statusLabel = days === null
                        ? t('cmp.device_list.status_unknown')
                        : days < 0
                            ? t('cmp.device_list.expired')
                            : days <= 30
                                ? t('cmp.device_list.expiring_label')
                                : t('cmp.device_list.active_short');
                    
                    let statusTone: React.ComponentProps<typeof Tag>['tone'] = 'green';
                    if (days === null) statusTone = 'neutral';
                    else if (days < 0) statusTone = 'red';
                    else if (days <= 30) statusTone = 'red';
                    else if (days <= 90) statusTone = 'orange';
                    else if (days <= 180) statusTone = 'yellow';
                    
                    return <Tag tone={statusTone}>{statusLabel}</Tag>;
                },
            },
            {
                title: (
                    <button
                        type="button"
                        onClick={() => onSort('service_status')}
                        style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap', border: 0, background: 'transparent', padding: 0, font: 'inherit', color: 'inherit' }}
                        aria-label={t('common.sort')}
                        title={t('common.sort')}
                    >
                        {t('cmp.device_list.service_status')}
                        {sortState.columnKey === 'service_status' && sortState.order === 'ascend' && <ChevronUp size={14} />}
                        {sortState.columnKey === 'service_status' && sortState.order === 'descend' && <ChevronDown size={14} />}
                        {(sortState.columnKey !== 'service_status' || !sortState.order) && <ArrowUpDown size={14} />}
                    </button>
                ),
                key: 'service_status',
                render: (_value: unknown, record: Device) => {
                    const serviceMeta = getServiceStatusMeta(record.service_status);
                    return serviceMeta ? <Tag tone={serviceMeta.tone}>{serviceMeta.label}</Tag> : <span className="device-list-muted">-</span>;
                },
            },
            {
                title: t('cmp.device_list.note'),
                key: 'note',
                render: (_value: unknown, record: Device) => {
                    const note = getSpecValue(record, 'Note') || getSpecValue(record, 'note') || '';
                    return (
                        <EditableNote
                            id={record._id}
                            initialValue={note}
                            onSave={onUpdateNote}
                            truncateText={truncateText}
                            t={t}
                        />
                    );
                },
            }
        );
    }

    if (showActions) {
        baseColumns.push({
            title: t('cmp.device_list.actions'),
            key: 'actions',
            render: (_value: unknown, record: Device) => (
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
