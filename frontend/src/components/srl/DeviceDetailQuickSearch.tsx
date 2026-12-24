import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import axiosClient from '../../api/axiosClient';
import type { ApiResponse, Device, DeviceRecord } from '../../types/device';
import AppPagination from '../common/AppPagination';
import Tag from '../ui/Tag';
import HighlightText from '../common/HighlightText';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const MIN_CHARS = 1;
const MAX_QUERY_LEN = 120;
const MAX_PREVIEW_ROWS = 12;

const formatDisplayValue = (val: unknown): string => {
    if (val === undefined || val === null) return '';
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') return String(val);
    if (Array.isArray(val)) return val.join(', ');
    return String(val);
};

const SERIAL_KEYS = ['serial number', 'serial_number', 'serial'];

const findSerialEntry = (device: DeviceRecord): { key: string; value: string } | null => {
    const display = device.display;
    if (!display || typeof display !== 'object') return null;

    for (const key of Object.keys(display)) {
        if (SERIAL_KEYS.includes(key.trim().toLowerCase())) {
            const str = formatDisplayValue(display[key]);
            if (str && str !== 'null' && str !== 'undefined') {
                return { key, value: str };
            }
        }
    }
    return null;
};

const buildPreviewRows = (
    device: DeviceRecord,
    maxRows: number,
    excludeKeys: Set<string> = new Set(),
): { label: string; value: string }[] => {
    const display = device.display;
    if (!display || typeof display !== 'object') return [];

    const order = device.spec_order?.length ? device.spec_order : Object.keys(display);
    const uniqueOrder = Array.from(new Set(order));
    const rows: { label: string; value: string }[] = [];

    for (const key of uniqueOrder) {
        if (rows.length >= maxRows) break;
        if (excludeKeys.has(key)) continue;
        const val = display[key];
        if (val === undefined) continue;
        const str = formatDisplayValue(val);
        const displayValue = !str || str === 'null' || str === 'undefined' ? '—' : str;
        rows.push({ label: key, value: displayValue });
    }

    return rows;
};

const countDisplayKeys = (device: DeviceRecord): number => {
    const display = device.display;
    if (!display || typeof display !== 'object') return 0;
    return Object.keys(display).length;
};

type DeviceDetailQuickSearchProps = {
    currentDeviceId: string;
    toPath: (deviceId: string) => string;
    className?: string;
};

const DeviceDetailQuickSearch: React.FC<DeviceDetailQuickSearchProps> = ({
    currentDeviceId,
    toPath,
    className = '',
}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(false);
    const [allDevices, setAllDevices] = useState<Device[]>([]);
    const [previewDevice, setPreviewDevice] = useState<DeviceRecord | null>(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [previewError, setPreviewError] = useState(false);
    const [sameDeviceHint, setSameDeviceHint] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const pageSize = 5;

    useEffect(() => {
        setPreviewDevice(null);
        setPreviewError(false);
        setSameDeviceHint(false);
    }, [currentDeviceId]);

    const fetchAll = useCallback(async () => {
        setLoading(true);
        try {
            const params = { limit: 10000 };
            const response = await axiosClient.get<ApiResponse<Device[]>>('/srl/devices', { params });
            const api = response as unknown as ApiResponse<Device[]>;
            if (api.success && Array.isArray(api.data)) {
                setAllDevices(api.data);
            }
        } catch (err) {
            console.error('Failed to fetch SRL devices for quick search', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void fetchAll();
    }, [fetchAll]);

    const results = useMemo(() => {
        const trimmed = query.trim().toLowerCase();
        if (trimmed.length < MIN_CHARS) return [];
        
        return allDevices.filter(d => {
            const name = (d.name || '').toLowerCase();
            const brand = (d.brand || '').toLowerCase();
            const category = (d.category || '').toLowerCase();
            return name.includes(trimmed) || brand.includes(trimmed) || category.includes(trimmed);
        });
    }, [allDevices, query]);

    useEffect(() => {
        setCurrentPage(1);
    }, [query]);

    const clearPreview = useCallback(() => {
        setPreviewDevice(null);
        setPreviewError(false);
        setSameDeviceHint(false);
    }, []);

    const fetchPreview = useCallback(async (id: string) => {
        setPreviewLoading(true);
        setPreviewError(false);
        setSameDeviceHint(false);
        setPreviewDevice(null);
        try {
            const response = await axiosClient.get<ApiResponse<DeviceRecord>>(`/srl/devices/${id}`);
            const api = response as unknown as ApiResponse<DeviceRecord>;
            if (api.success && api.data) {
                setPreviewDevice(api.data);
            } else {
                setPreviewError(true);
            }
        } catch {
            setPreviewError(true);
        } finally {
            setPreviewLoading(false);
        }
    }, []);

    const handlePickDevice = (id: string) => {
        if (id === currentDeviceId) {
            setSameDeviceHint(true);
            setPreviewDevice(null);
            setPreviewError(false);
            return;
        }
        void fetchPreview(id);
    };

    const handleOpenFull = () => {
        if (!previewDevice) return;
        navigate(toPath(previewDevice._id));
        clearPreview();
        setQuery('');
    };

    const serialEntry = previewDevice ? findSerialEntry(previewDevice) : null;
    const excludedKeys = serialEntry ? new Set([serialEntry.key]) : new Set<string>();
    const specRows = previewDevice ? buildPreviewRows(previewDevice, MAX_PREVIEW_ROWS, excludedKeys) : [];
    const pinnedRows = previewDevice
        ? [
              { label: t('client.device_detail.brand'), value: previewDevice.brand || '—' },
              { label: t('client.device_detail.category'), value: previewDevice.category || '—' },
              { label: t('client.overview.serial', 'Serial Number'), value: serialEntry?.value || '—' },
          ]
        : [];
    const previewRows = [...pinnedRows, ...specRows];
    const totalKeys = previewDevice ? countDisplayKeys(previewDevice) : 0;
    const shownDisplayKeysCount = specRows.length + (serialEntry ? 1 : 0);
    const truncatedCount =
        previewDevice && totalKeys > shownDisplayKeysCount ? totalKeys - shownDisplayKeysCount : 0;

    const showPreviewBlock =
        previewLoading || previewError || sameDeviceHint || previewDevice !== null;
        
    const paginatedResults = results.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    return (
        <div className={`device-detail-quick-search ${className}`.trim()}>
            <div className="device-detail-quick-search-input-wrap">
                <Search size={14} className="device-detail-quick-search-icon" aria-hidden />
                <input
                    id="device-detail-quick-search-input"
                    type="search"
                    className="device-detail-quick-search-input"
                    placeholder={t('client.device_detail.quick_search_placeholder')}
                    aria-label={t('client.device_detail.quick_search_aria_label')}
                    value={query}
                    maxLength={MAX_QUERY_LEN}
                    autoComplete="off"
                    onChange={(e) => {
                        const v = e.target.value.slice(0, MAX_QUERY_LEN);
                        setQuery(v);
                    }}
                />
            </div>
            
            {showPreviewBlock && (
                <div className="device-detail-quick-search-preview">
                    <div className="device-detail-quick-search-preview-toolbar">
                        <span className="device-detail-quick-search-preview-heading">
                            {t('client.device_detail.quick_search_preview_heading')}
                        </span>
                        <button
                            type="button"
                            className="device-detail-quick-search-preview-close"
                            onClick={clearPreview}
                            aria-label={t('client.device_detail.quick_search_preview_close')}
                        >
                            <X size={16} />
                        </button>
                    </div>

                    {previewLoading && (
                        <div className="device-detail-quick-search-hint device-detail-quick-search-preview-body">
                            {t('client.device_detail.quick_search_preview_loading')}
                        </div>
                    )}

                    {previewError && !previewLoading && (
                        <div className="device-detail-quick-search-hint device-detail-quick-search-preview-body">
                            {t('client.device_detail.quick_search_preview_error')}
                        </div>
                    )}

                    {sameDeviceHint && !previewLoading && (
                        <div className="device-detail-quick-search-hint device-detail-quick-search-preview-body">
                            {t('client.device_detail.quick_search_preview_same_device')}
                        </div>
                    )}

                    {previewDevice && !previewLoading && (
                        <div className="device-detail-quick-search-preview-body">
                            <div className="device-detail-quick-search-preview-device-name">{previewDevice.name}</div>
                            {previewRows.length > 0 ? (
                                <table className="device-detail-quick-search-preview-table">
                                    <tbody>
                                        {previewRows.map((row) => (
                                            <tr key={row.label}>
                                                <th scope="row">{row.label}</th>
                                                <td>{row.value}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            ) : (
                                <div className="device-detail-quick-search-hint">
                                    {t('common.na', 'N/A')}
                                </div>
                            )}
                            {truncatedCount > 0 && (
                                <div className="device-detail-quick-search-preview-truncated">
                                    {t('client.device_detail.quick_search_preview_truncated', { count: truncatedCount })}
                                </div>
                            )}
                            <button
                                type="button"
                                className="ui-button ui-button-primary device-detail-quick-search-preview-cta"
                                onClick={handleOpenFull}
                            >
                                <ExternalLink size={16} aria-hidden />
                                {t('client.device_detail.quick_search_preview_open_full')}
                            </button>
                        </div>
                    )}
                </div>
            )}

            {query.trim().length >= MIN_CHARS && (
                <div className="device-detail-quick-search-list-container">
                    {loading ? (
                        <div className="device-detail-quick-search-hint" role="status">
                            {t('client.device_detail.quick_search_loading')}
                        </div>
                    ) : results.length === 0 ? (
                        <div className="device-detail-quick-search-hint">
                            {t('client.device_detail.quick_search_empty')}
                        </div>
                    ) : (
                        <>
                            <div className="device-detail-quick-search-list">
                                {paginatedResults.map((d) => {
                                    const images: string[] = [];
                                    if (d.images && Array.isArray(d.images)) {
                                        d.images.forEach((img: string) => {
                                            if (img) images.push(getImageUrl(img));
                                        });
                                    } else if (d.image) {
                                        images.push(getImageUrl(d.image));
                                    }
                                    const primaryImage = images.length > 0 ? images[0] : '/images/customer-logo.png';
                                    const isSelected = d._id === previewDevice?._id;
                                    
                                    return (
                                        <button
                                            key={d._id}
                                            type="button"
                                            role="option"
                                            aria-selected={d._id === currentDeviceId}
                                            className={`device-detail-quick-search-item ${d._id === currentDeviceId ? 'is-current' : ''} ${isSelected ? 'is-selected' : ''}`}
                                            onClick={() => handlePickDevice(d._id)}
                                        >
                                            <div className="device-detail-quick-search-thumb">
                                                <img
                                                    src={primaryImage}
                                                    alt={d.name}
                                                    onError={(e) => {
                                                        const target = e.target as HTMLImageElement;
                                                        if (target.src !== window.location.origin + '/images/customer-logo.png') {
                                                            target.src = '/images/customer-logo.png';
                                                        }
                                                    }}
                                                />
                                            </div>
                                            <div className="device-detail-quick-search-body">
                                                <span className="device-detail-quick-search-name">
                                                    <HighlightText text={d.name} query={query} />
                                                </span>
                                                <div className="device-detail-quick-search-meta">
                                                    {d.brand && <Tag tone="blue">{d.brand}</Tag>}
                                                    {d.category && <Tag tone="green">{d.category}</Tag>}
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                            {results.length > pageSize && (
                                <div className="device-detail-quick-search-pagination">
                                    <AppPagination
                                        current={currentPage}
                                        pageSize={pageSize}
                                        total={results.length}
                                        onChange={(page) => setCurrentPage(page)}
                                    />
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}
        </div>
    );
};

export default DeviceDetailQuickSearch;
