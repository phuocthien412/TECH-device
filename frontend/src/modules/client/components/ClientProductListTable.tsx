import React from 'react';
import { ArrowUpDown, ChevronDown, ChevronUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import Tag from '../../../components/ui/Tag';
import Spinner from '../../../components/ui/Spinner';
import Empty from '../../../components/ui/Empty';
import { getSpecValue } from '../../../utils/commonHelpers';
import type { ClientDevice } from '../../../types/client';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const getDaysRemaining = (end?: string | null) => {
    if (!end || end === 'N/A' || end.includes('Unknown')) return null;
    const diffMs = new Date(end).getTime() - Date.now();
    return Math.floor(diffMs / (1000 * 60 * 60 * 24));
};

export interface ClientProductListTableProps {
    devices: ClientDevice[];
    loading: boolean;
    visibleColumns: Set<string>;
    sortState: { columnKey?: string; order?: 'ascend' | 'descend' };
    handleSort: (columnKey: string) => void;
    isMobile: boolean;
}

const ClientProductListTable: React.FC<ClientProductListTableProps> = ({
    devices,
    loading,
    visibleColumns,
    sortState,
    handleSort,
    isMobile,
}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();

    const getDaysRemainingMeta = (days: number | null) => {
        if (days === null) return { tone: 'neutral' as const, label: '-' };
        if (days < 0) return { tone: 'red' as const, label: t('cmp.device_list.expired') };
        if (days <= 30) return { tone: 'red' as const, label: t('cmp.device_list.expiring_soon', { days }) };
        if (days <= 90) return { tone: 'orange' as const, label: t('cmp.device_list.active', { days }) };
        if (days <= 180) return { tone: 'yellow' as const, label: t('cmp.device_list.active', { days }) };
        return { tone: 'green' as const, label: t('cmp.device_list.active', { days }) };
    };

    const getStatusMeta = (days: number | null) => {
        if (days === null) return { tone: 'neutral' as const, label: t('cmp.device_list.status_unknown') };
        if (days < 0) return { tone: 'red' as const, label: t('cmp.device_list.expired') };
        if (days <= 30) return { tone: 'red' as const, label: t('cmp.device_list.expiring_label') };
        if (days <= 90) return { tone: 'orange' as const, label: t('cmp.device_list.active_short') };
        if (days <= 180) return { tone: 'yellow' as const, label: t('cmp.device_list.active_short') };
        return { tone: 'green' as const, label: t('cmp.device_list.active_short') };
    };

    const getServiceStatusMeta = (raw?: string) => {
        if (!raw) return null;
        switch (raw) {
            case 'normal':
                return { tone: 'green' as const, label: t('cmp.device_list.service_status_normal') };
            case 'active':
                return { tone: 'green' as const, label: t('cmp.device_list.service_status_active') };
            case 'replaced':
                return { tone: 'blue' as const, label: t('cmp.device_list.service_status_replaced') };
            case 'exchanged':
                return { tone: 'purple' as const, label: t('cmp.device_list.service_status_exchanged') };
            case 'repaired':
                return { tone: 'orange' as const, label: t('cmp.device_list.service_status_repaired') };
            default:
                return null;
        }
    };

    const truncateText = (value?: string, maxLength = 40) => {
        if (!value) return '';
        const str = String(value);
        if (str.length <= maxLength) return str;
        return `${str.slice(0, maxLength - 1)}…`;
    };

    const showBrand = visibleColumns.has('brand');
    const showCategory = visibleColumns.has('category');
    const showContract = visibleColumns.has('contract');
    const showSerial = visibleColumns.has('serial');
    const showSla = visibleColumns.has('sla');
    const showTimeline = visibleColumns.has('timeline');
    const showDaysRemaining = visibleColumns.has('days_remaining');
    const showStatus = visibleColumns.has('status');
    const showServiceStatus = visibleColumns.has('service_status');
    const showNote = visibleColumns.has('note');

    const showBrandDesktop = !isMobile && showBrand;
    const showCategoryDesktop = !isMobile && showCategory;
    const showContractDesktop = !isMobile && showContract;
    const showSerialDesktop = !isMobile && showSerial;
    const showSlaDesktop = !isMobile && showSla;
    const showTimelineDesktop = !isMobile && showTimeline;
    const showDaysRemainingDesktop = !isMobile && showDaysRemaining;
    const showStatusDesktop = !isMobile && showStatus;
    const showServiceStatusDesktop = !isMobile && showServiceStatus;
    const showNoteDesktop = !isMobile && showNote;

    let visibleColumnCount = 1;
    if (showBrandDesktop) visibleColumnCount++;
    if (showCategoryDesktop) visibleColumnCount++;
    if (showContractDesktop) visibleColumnCount++;
    if (showSerialDesktop) visibleColumnCount++;
    if (showSlaDesktop) visibleColumnCount++;
    if (showTimelineDesktop) visibleColumnCount++;
    if (showDaysRemainingDesktop) visibleColumnCount++;
    if (showStatusDesktop) visibleColumnCount++;
    if (showServiceStatusDesktop) visibleColumnCount++;
    if (showNoteDesktop) visibleColumnCount++;

    return (
        <div className="client-product-list-table">
            <table className="simple-table">
                <thead>
                    <tr>
                        <th>{t('client.shared.product')}</th>
                        {showBrandDesktop && <th>{t('common.brand', 'Brand')}</th>}
                        {showCategoryDesktop && <th>{t('common.category', 'Category')}</th>}
                        {showContractDesktop && <th>{t('cmp.device_list.contract')}</th>}
                        {showSerialDesktop && <th>{t('cmp.device_list.serial')}</th>}
                        {showSlaDesktop && <th>{t('cmp.device_list.sla')}</th>}
                        {showTimelineDesktop && (
                            <th>
                                <button
                                    type="button"
                                    onClick={() => handleSort('timeline')}
                                    style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap', border: 0, background: 'transparent', padding: 0, font: 'inherit', color: 'inherit' }}
                                    aria-label={t('common.sort')}
                                    title={t('common.sort')}
                                >
                                    {t('cmp.device_list.timeline')}
                                    {sortState.columnKey === 'timeline' && sortState.order === 'ascend' && <ChevronUp size={14} />}
                                    {sortState.columnKey === 'timeline' && sortState.order === 'descend' && <ChevronDown size={14} />}
                                    {(sortState.columnKey !== 'timeline' || !sortState.order) && <ArrowUpDown size={14} />}
                                </button>
                            </th>
                        )}
                        {showDaysRemainingDesktop && (
                            <th>
                                <button
                                    type="button"
                                    onClick={() => handleSort('days_remaining')}
                                    style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap', border: 0, background: 'transparent', padding: 0, font: 'inherit', color: 'inherit' }}
                                    aria-label={t('common.sort')}
                                    title={t('common.sort')}
                                >
                                    {t('cmp.device_list.days_remaining')}
                                    {sortState.columnKey === 'days_remaining' && sortState.order === 'ascend' && <ChevronUp size={14} />}
                                    {sortState.columnKey === 'days_remaining' && sortState.order === 'descend' && <ChevronDown size={14} />}
                                    {(sortState.columnKey !== 'days_remaining' || !sortState.order) && <ArrowUpDown size={14} />}
                                </button>
                            </th>
                        )}
                        {showStatusDesktop && (
                            <th>
                                <button
                                    type="button"
                                    onClick={() => handleSort('status')}
                                    style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap', border: 0, background: 'transparent', padding: 0, font: 'inherit', color: 'inherit' }}
                                    aria-label={t('common.sort')}
                                    title={t('common.sort')}
                                >
                                    {t('cmp.device_list.status')}
                                    {sortState.columnKey === 'status' && sortState.order === 'ascend' && <ChevronUp size={14} />}
                                    {sortState.columnKey === 'status' && sortState.order === 'descend' && <ChevronDown size={14} />}
                                    {(sortState.columnKey !== 'status' || !sortState.order) && <ArrowUpDown size={14} />}
                                </button>
                            </th>
                        )}
                        {showServiceStatusDesktop && (
                            <th>
                                <button
                                    type="button"
                                    onClick={() => handleSort('service_status')}
                                    style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap', border: 0, background: 'transparent', padding: 0, font: 'inherit', color: 'inherit' }}
                                    aria-label={t('common.sort')}
                                    title={t('common.sort')}
                                >
                                    {t('cmp.device_list.service_status')}
                                    {sortState.columnKey === 'service_status' && sortState.order === 'ascend' && <ChevronUp size={14} />}
                                    {sortState.columnKey === 'service_status' && sortState.order === 'descend' && <ChevronDown size={14} />}
                                    {(sortState.columnKey !== 'service_status' || !sortState.order) && <ArrowUpDown size={14} />}
                                </button>
                            </th>
                        )}
                        {showNoteDesktop && <th>{t('cmp.device_list.note')}</th>}
                    </tr>
                </thead>
                <tbody>
                    {loading ? (
                        <tr>
                            <td colSpan={visibleColumnCount} className="simple-table-loading">
                                <Spinner size={28} label={t('client.shared.loading_devices')} />
                            </td>
                        </tr>
                    ) : devices.length === 0 ? (
                        <tr>
                            <td colSpan={visibleColumnCount} className="simple-table-empty">
                                <Empty description={t('client.product_list.empty_state')} />
                            </td>
                        </tr>
                    ) : (
                        devices.map((record) => {
                            const images: string[] = [];
                            if (record.images && Array.isArray(record.images)) {
                                record.images.forEach((img: string) => {
                                    if (img) images.push(getImageUrl(img));
                                });
                            } else if (record.image) {
                                images.push(getImageUrl(record.image));
                            }
                            const primaryImage = images.length > 0 ? images[0] : '/images/customer-logo.png';

                            const contractValue = getSpecValue(record, 'Contract ID') || getSpecValue(record, 'contract_id');
                            const serialValue = getSpecValue(record, 'Serial Number') || getSpecValue(record, 'serial_number');
                            const slaValue =
                                getSpecValue(record, 'Service Level Agreement') ||
                                getSpecValue(record, 'SLA') ||
                                getSpecValue(record, 'service_level_agreement') ||
                                getSpecValue(record, 'sla');
                            const start = getSpecValue(record, 'Start Date') || getSpecValue(record, 'start_date');
                            const end = getSpecValue(record, 'End Date') || getSpecValue(record, 'end_date');
                            const hasTimeline = !!(start || end);

                            const daysRemaining = getDaysRemaining(end);
                            const daysMeta = getDaysRemainingMeta(daysRemaining);
                            const statusMeta = getStatusMeta(daysRemaining);
                            const serviceStatusRaw =
                                record.service_status ||
                                getSpecValue(record, 'Service Status') ||
                                getSpecValue(record, 'service_status');
                            const serviceMeta = getServiceStatusMeta(serviceStatusRaw);
                            const noteValue = getSpecValue(record, 'Note') || getSpecValue(record, 'note') || '';
                            const displayName = (record.name || '')
                                .replace(/\s*-\s*(SN(?:\s*Number)?\s*[:-]?\s*)?[A-Za-z0-9-_.]+$/i, '')
                                .replace(/\s*-\s*Serial\s*Number\s*[:-]?\s*[A-Za-z0-9-_.]+$/i, '')
                                .trim() || record.name;

                            return (
                                <tr key={record._id}>
                                    <td>
                                        <div className={isMobile ? 'client-product-list-product-cell client-product-list-product-cell-mobile' : 'client-product-list-product-cell'}>
                                            <div
                                                className={isMobile ? 'client-product-list-product-image-wrapper client-product-list-product-image-wrapper-mobile' : 'client-product-list-product-image-wrapper'}
                                                onClick={() => navigate(`/client/products/${record._id}`)}
                                            >
                                                <img
                                                    src={primaryImage}
                                                    alt={record.name}
                                                    className="client-product-list-product-image"
                                                    onError={(e) => {
                                                        const target = e.target as HTMLImageElement;
                                                        if (target.src !== window.location.origin + '/images/customer-logo.png') {
                                                            target.src = '/images/customer-logo.png';
                                                        }
                                                    }}
                                                />
                                            </div>
                                            <div className={isMobile ? 'client-product-list-product-content client-product-list-product-content-mobile' : 'client-product-list-product-content'}>
                                                <button
                                                    type="button"
                                                    className={isMobile ? 'client-product-list-product-name client-product-list-product-name-mobile' : 'client-product-list-product-name'}
                                                    onClick={() => navigate(`/client/products/${record._id}`)}
                                                >
                                                    {displayName}
                                                </button>
                                                <div className={isMobile ? 'client-product-list-product-tags client-product-list-product-tags-mobile' : 'client-product-list-product-tags'}>
                                                    {showBrand && record.brand && (
                                                        <Tag tone="blue" className="client-product-list-product-tag">
                                                            {record.brand}
                                                        </Tag>
                                                    )}
                                                    {showCategory && record.category && (
                                                        <Tag tone="green" className="client-product-list-product-tag">
                                                            {record.category}
                                                        </Tag>
                                                    )}
                                                </div>

                                                    {isMobile && (
                                                        <>
                                                            {(showDaysRemaining || showStatus || showServiceStatus) && (
                                                                <div className="client-product-list-mobile-status-tags">
                                                                    {showDaysRemaining && <Tag tone={daysMeta.tone}>{daysMeta.label}</Tag>}
                                                                    {showStatus && <Tag tone={statusMeta.tone}>{statusMeta.label}</Tag>}
                                                                    {showServiceStatus && serviceMeta && <Tag tone={serviceMeta.tone}>{serviceMeta.label}</Tag>}
                                                                </div>
                                                            )}
                                                            <div className="client-product-list-mobile-details">
                                                                {(showContract || showSerial || showSla || showTimeline || showNote) && (
                                                                    <>
                                                                        {showContract && contractValue && (
                                                                            <div className="client-product-list-mobile-detail-row">
                                                                                <span className="client-product-list-mobile-detail-label">{t('cmp.device_list.contract')}:</span>
                                                                                <span className="client-product-list-mobile-detail-value">{contractValue}</span>
                                                                            </div>
                                                                        )}
                                                                        {showSerial && serialValue && (
                                                                            <div className="client-product-list-mobile-detail-row">
                                                                                <span className="client-product-list-mobile-detail-label">{t('cmp.device_list.serial')}:</span>
                                                                                <span className="client-product-list-mobile-detail-value">
                                                                                    <span className="client-product-list-sn-badge">{serialValue}</span>
                                                                                </span>
                                                                            </div>
                                                                        )}
                                                                        {showSla && slaValue && (
                                                                            <div className="client-product-list-mobile-detail-row">
                                                                                <span className="client-product-list-mobile-detail-label">{t('cmp.device_list.sla')}:</span>
                                                                                <span className="client-product-list-mobile-detail-value">{slaValue}</span>
                                                                            </div>
                                                                        )}
                                                                        {showTimeline && hasTimeline && (
                                                                            <div className="client-product-list-mobile-detail-row">
                                                                                <span className="client-product-list-mobile-detail-label">{t('cmp.device_list.timeline')}:</span>
                                                                                <span className="client-product-list-mobile-detail-value">
                                                                                    <div className="client-product-list-timeline-container">
                                                                                        {start && <span className="client-product-list-muted">Start: {start}</span>}
                                                                                        {end && <span className="client-product-list-muted">End: {end}</span>}
                                                                                    </div>
                                                                                </span>
                                                                            </div>
                                                                        )}
                                                                        {showNote && noteValue && (
                                                                            <div className="client-product-list-mobile-detail-row">
                                                                                <span className="client-product-list-mobile-detail-label">{t('cmp.device_list.note')}:</span>
                                                                                <span className="client-product-list-mobile-detail-value">{truncateText(noteValue, 60)}</span>
                                                                            </div>
                                                                        )}
                                                                    </>
                                                                )}
                                                            </div>
                                                        </>
                                                    )}
                                            </div>
                                        </div>
                                    </td>
                                    {showBrandDesktop && (
                                        <td className="whitespace-nowrap">
                                            {record.brand ? (
                                                <Tag tone="blue" style={{ fontSize: '12px' }}>
                                                    {record.brand}
                                                </Tag>
                                            ) : (
                                                <span className="client-product-list-muted">-</span>
                                            )}
                                        </td>
                                    )}
                                    {showCategoryDesktop && (
                                        <td className="whitespace-nowrap">
                                            {record.category ? (
                                                <Tag tone="green" style={{ fontSize: '12px' }}>
                                                    {record.category}
                                                </Tag>
                                            ) : (
                                                <span className="client-product-list-muted">-</span>
                                            )}
                                        </td>
                                    )}
                                    {showContractDesktop && <td className="whitespace-nowrap font-medium">{contractValue || '-'}</td>}
                                    {showSerialDesktop && (
                                        <td className="whitespace-nowrap">
                                            {serialValue ? <span className="client-product-list-sn-badge">{serialValue}</span> : '-'}
                                        </td>
                                    )}
                                    {showSlaDesktop && <td>{slaValue || '-'}</td>}
                                    {showTimelineDesktop && (
                                        <td className="whitespace-nowrap font-medium">
                                            {hasTimeline ? (
                                                <div className="client-product-list-timeline-container">
                                                    {start && <span className="client-product-list-muted">Start: {start}</span>}
                                                    {end && <span className="client-product-list-muted">End: {end}</span>}
                                                </div>
                                            ) : (
                                                <span className="client-product-list-muted">-</span>
                                            )}
                                        </td>
                                    )}
                                    {showDaysRemainingDesktop && (
                                        <td className="whitespace-nowrap">
                                            <Tag tone={daysMeta.tone}>{daysMeta.label}</Tag>
                                        </td>
                                    )}
                                    {showStatusDesktop && (
                                        <td className="whitespace-nowrap">
                                            <Tag tone={statusMeta.tone}>{statusMeta.label}</Tag>
                                        </td>
                                    )}
                                    {showServiceStatusDesktop && (
                                        <td className="whitespace-nowrap">
                                            {serviceMeta ? <Tag tone={serviceMeta.tone}>{serviceMeta.label}</Tag> : '-'}
                                        </td>
                                    )}
                                    {showNoteDesktop && (
                                        <td className="whitespace-nowrap">
                                            {noteValue ? (
                                                <span
                                                    className="client-product-list-note-cell"
                                                    title={noteValue}
                                                >
                                                    {truncateText(noteValue, 60)}
                                                </span>
                                            ) : (
                                                '-'
                                            )}
                                        </td>
                                    )}
                                </tr>
                            );
                        })
                    )}
                </tbody>
            </table>
        </div>
    );
};

export default ClientProductListTable;
