import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import axiosClient from '../../api/axiosClient';
import type { ApiResponse, Device, DeviceRecord } from '../../types/device';

const DEBOUNCE_MS = 350;
const MIN_CHARS = 1;
const MAX_QUERY_LEN = 120;
const RESULT_LIMIT = 15;
const MAX_PREVIEW_ROWS = 12;

const formatDisplayValue = (val: unknown): string => {
    if (val === undefined || val === null) return '';
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') return String(val);
    if (Array.isArray(val)) return val.join(', ');
    return String(val);
};

const buildPreviewRows = (device: DeviceRecord, maxRows: number): { label: string; value: string }[] => {
    const display = device.display;
    if (!display || typeof display !== 'object') return [];

    const order = device.spec_order?.length ? device.spec_order : Object.keys(display);
    const uniqueOrder = Array.from(new Set(order));
    const rows: { label: string; value: string }[] = [];

    for (const key of uniqueOrder) {
        if (rows.length >= maxRows) break;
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
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [results, setResults] = useState<Device[]>([]);
    const [previewDevice, setPreviewDevice] = useState<DeviceRecord | null>(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [previewError, setPreviewError] = useState(false);
    const [sameDeviceHint, setSameDeviceHint] = useState(false);
    const wrapperRef = useRef<HTMLDivElement>(null);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    useEffect(() => {
        setPreviewDevice(null);
        setPreviewError(false);
        setSameDeviceHint(false);
    }, [currentDeviceId]);

    useEffect(() => {
        const onDocClick = (e: MouseEvent) => {
            if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', onDocClick);
        return () => document.removeEventListener('mousedown', onDocClick);
    }, []);

    const fetchResults = useCallback(async (search: string) => {
        const trimmed = search.trim();
        if (trimmed.length < MIN_CHARS) {
            setResults([]);
            return;
        }
        setLoading(true);
        try {
            const response = await axiosClient.get<ApiResponse<Device[]>>('/srl/devices', {
                params: { skip: 0, limit: RESULT_LIMIT, search: trimmed },
            });
            const api = response as unknown as ApiResponse<Device[]>;
            if (api.success && Array.isArray(api.data)) {
                setResults(api.data);
            } else {
                setResults([]);
            }
        } catch {
            setResults([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
            void fetchResults(query);
        }, DEBOUNCE_MS);
        return () => {
            if (debounceRef.current) clearTimeout(debounceRef.current);
        };
    }, [query, fetchResults]);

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
        setOpen(false);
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
        setResults([]);
    };

    const showPanel = open && query.trim().length >= MIN_CHARS;
    const listId = 'device-detail-quick-search-list';

    const previewRows = previewDevice ? buildPreviewRows(previewDevice, MAX_PREVIEW_ROWS) : [];
    const totalKeys = previewDevice ? countDisplayKeys(previewDevice) : 0;
    const truncatedCount =
        previewDevice && totalKeys > previewRows.length ? totalKeys - previewRows.length : 0;

    const showPreviewBlock =
        previewLoading || previewError || sameDeviceHint || previewDevice !== null;

    return (
        <div ref={wrapperRef} className={`device-detail-quick-search ${className}`.trim()}>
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
                    aria-autocomplete="list"
                    aria-expanded={showPanel}
                    aria-controls={showPanel ? listId : undefined}
                    onChange={(e) => {
                        const v = e.target.value.slice(0, MAX_QUERY_LEN);
                        setQuery(v);
                        setOpen(true);
                    }}
                    onFocus={() => setOpen(true)}
                />
            </div>
            {showPanel && (
                <div id={listId} className="device-detail-quick-search-dropdown" role="listbox">
                    {loading ? (
                        <div className="device-detail-quick-search-hint" role="status">
                            {t('client.device_detail.quick_search_loading')}
                        </div>
                    ) : results.length === 0 ? (
                        <div className="device-detail-quick-search-hint">
                            {t('client.device_detail.quick_search_empty')}
                        </div>
                    ) : (
                        results.map((d) => (
                            <button
                                key={d._id}
                                type="button"
                                role="option"
                                aria-selected={d._id === currentDeviceId}
                                className={`device-detail-quick-search-item ${d._id === currentDeviceId ? 'is-current' : ''}`}
                                onClick={() => handlePickDevice(d._id)}
                            >
                                <span className="device-detail-quick-search-name">{d.name}</span>
                                {(d.brand || d.category) && (
                                    <span className="device-detail-quick-search-meta">
                                        {[d.brand, d.category].filter(Boolean).join(' · ')}
                                    </span>
                                )}
                            </button>
                        ))
                    )}
                </div>
            )}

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
        </div>
    );
};

export default DeviceDetailQuickSearch;
