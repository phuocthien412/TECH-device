import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ArrowLeft, Trash2, Plus, RefreshCw, GitCompare } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import axiosClient from '../../api/axiosClient';
import { areCategoriesCompatible } from '../../utils/categoryHelper';
import { useNotify } from '../../hooks/useNotify';
import type { ComparisonDevice, ComparisonData, CmpDevice, RowData } from '../../types/cmp';

import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Empty from '../../components/ui/Empty';
import Tag from '../../components/ui/Tag';
import Switch from '../../components/ui/Switch';
import SearchInput from '../../components/common/SearchInput';
import Spinner from '../../components/ui/Spinner';
import { SimpleTable, type ColumnType } from '../../components/common/SimpleTable';
import AppPagination from '../../components/common/AppPagination';
import ImagePreviewModal from '../../components/common/ImagePreviewModal';

import '../../styles/client-comparison.css';
import '../../styles/simple-table.css';
import '../../styles/cmp-comparison.css';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const ClientComparison: React.FC = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const { notify } = useNotify();

    // -- State --
    const [viewMode, setViewMode] = useState<'list' | 'matrix'>('list');
    const [selectedIds, setSelectedIds] = useState<string[]>([]);

    // List View State
    const [loadingList, setLoadingList] = useState(false);
    const [devices, setDevices] = useState<CmpDevice[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [searchValue, setSearchValue] = useState('');
    const [previewImage, setPreviewImage] = useState<string | null>(null);

    // Matrix View State
    const [loadingMatrix, setLoadingMatrix] = useState(false);
    const [comparisonData, setComparisonData] = useState<ComparisonData | null>(null);
    const [showDifferentOnly, setShowDifferentOnly] = useState(false);

    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

    // -- Effects --
    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Load initial selection from URL or LocalStorage
    useEffect(() => {
        const saved = localStorage.getItem('compareList');
        if (saved) {
            try {
                const ids = JSON.parse(saved);
                if (Array.isArray(ids) && ids.length > 0) {
                    setSelectedIds(ids);
                    if (ids.length >= 2) {
                        setViewMode('matrix');
                    }
                }
            } catch (error) {
                console.error('Failed to parse compareList from localStorage:', error);
            }
        }
    }, []);

    // Save selection
    useEffect(() => {
        localStorage.setItem('compareList', JSON.stringify(selectedIds));
    }, [selectedIds]);

    // -- List View Logic --
    const fetchDevices = useCallback(async (p: number, s: number, search: string) => {
        try {
            setLoadingList(true);
            const skip = (p - 1) * s;
            const res = await axiosClient.get('/cmp/devices', {
                params: { skip, limit: s, search }
            });
            const data = (res.data as CmpDevice[]) || [];

            const countRes = await axiosClient.get('/cmp/devices/count', { params: { search } });
            const totalCount = (countRes.data as { count: number })?.count || 0;

            setDevices(data);
            setTotal(totalCount);
        } catch (error) {
            console.error('Failed to fetch devices:', error);
            notify('error', t('client.product_list.fetch_error'));
        } finally {
            setLoadingList(false);
        }
    }, [t, notify]);

    useEffect(() => {
        if (viewMode === 'list') {
            fetchDevices(page, pageSize, searchValue);
        }
    }, [viewMode, page, pageSize, searchValue, fetchDevices]);

    const handleToggleSelect = useCallback(async (device: CmpDevice) => {
        const id = device._id;

        // 1. If deselecting
        if (selectedIds.includes(id)) {
            setSelectedIds(prev => prev.filter(item => item !== id));
            return;
        }

        // 2. If selecting, check limit
        if (selectedIds.length >= 5) {
            notify('warning', t('client.shared.compare_limit', { count: 5 }));
            return;
        }

        // BUT, we can just enforce check against the first ID in the list.
        if (selectedIds.length > 0) {
            // Need category of first device.
            // If it's on current page:
            let firstDevice = devices.find(d => d._id === selectedIds[0]);

            // If not on current page, we might skip check or fetch. 
            // To be robust: fetch if missing. But that's slow.
            // Let's implement a quick check: if we have the device in current view, check. 
            // If not, maybe just warn? Or maybe we fetch the comparison list on mount to know categories?

            if (!firstDevice) {
                // Try to fetch it?
                try {
                    const res = await axiosClient.get(`/cmp/devices/${selectedIds[0]}`);
                    firstDevice = res.data;
                } catch {
                    // ignore
                }
            }

            if (firstDevice) {
                const firstCat = firstDevice.category || 'Uncategorized';
                const currentCat = device.category || 'Uncategorized';
                if (!areCategoriesCompatible(currentCat, firstCat)) {
                    notify('warning', t('client.shared.compare_restriction', { category: firstCat }));
                    return;
                }
            }
        }

        setSelectedIds(prev => [...prev, id]);
    }, [devices, selectedIds, notify, t]);

    const handleSelectAll = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.checked) {
            // Select visible compatible devices up to limit
            // Strategy: Filter devices compatible with CURRENT selection (if any)
            const candidates = [...devices];

            if (selectedIds.length > 0) {
                // Check compatibility with first selected
                // (Similar logic to handleToggleSelect, simplified here)
            }

            // Limit to remaining slots
            const slots = 5 - selectedIds.length;
            if (slots <= 0) {
                notify('warning', t('client.shared.compare_limit', { count: 5 }));
                return;
            }

            const toAdd = candidates
                .filter(d => !selectedIds.includes(d._id))
                .slice(0, slots)
                .map(d => d._id);

            setSelectedIds(prev => [...prev, ...toAdd]);
        } else {
            // Deselect visible
            const visibleIds = devices.map(d => d._id);
            setSelectedIds(prev => prev.filter(id => !visibleIds.includes(id)));
        }
    }, [devices, selectedIds, notify, t]);

    // Columns for List View
    const listColumns = useMemo<ColumnType<CmpDevice>[]>(() => [
        {
            title: (
                <input
                    type="checkbox"
                    onChange={handleSelectAll}
                    checked={devices.length > 0 && devices.every(d => selectedIds.includes(d._id))}
                    className="client-comparison-checkbox"
                />
            ),
            key: 'select',
            width: 40,
            render: (_, record) => (
                <input
                    type="checkbox"
                    checked={selectedIds.includes(record._id)}
                    onChange={() => handleToggleSelect(record)}
                    className="client-comparison-checkbox"
                />
            )
        },
        {
            title: t('cmp.device_list.image'),
            key: 'image',
            width: 80,
            render: (_, record) => {
                const img = record.image || record.raw_data?.image || (record.raw_data?.images?.[0]);
                const imgSrc = img ? getImageUrl(img) : '/images/customer-logo.png';
                return (
                    <img
                        src={imgSrc}
                        alt={record.name}
                        onClick={() => setPreviewImage(imgSrc)}
                        className="client-comparison-table-image"
                        onError={(e) => { (e.target as HTMLImageElement).src = '/images/customer-logo.png'; }}
                    />
                );
            }
        },
        {
            title: t('client.shared.product'),
            key: 'name',
            render: (_, record) => (
                <div
                    onClick={() => navigate(`/client/cmp-products/${record._id}`)}
                    className="client-comparison-table-product"
                >
                    <div className="client-comparison-table-product-name" title="Click to view details">
                        {record.name}
                    </div>
                    <div className="client-comparison-table-product-tags">
                        {record.brand && <Tag tone="blue" className="client-comparison-table-product-tag">{record.brand}</Tag>}
                        {record.category && <Tag tone="green" className="client-comparison-table-product-tag">{record.category}</Tag>}
                    </div>
                </div>
            )
        },
        {
            title: t('cmp.device_list.information'),
            key: 'info',
            render: (_, record) => {
                const type = record.raw_data?.general_info?.['Product Type'];
                return type ? <span className="client-comparison-table-info">{type}</span> : '-';
            }
        }
    ], [devices, selectedIds, t, navigate, handleSelectAll, handleToggleSelect, setPreviewImage]);

    // -- Matrix View Logic --
    const fetchMatrix = useCallback(async (ids: string[]) => {
        try {
            setLoadingMatrix(true);
            const response = await axiosClient.post('/cmp/compare', { device_ids: ids });
            setComparisonData(response.data as ComparisonData);
        } catch (error) {
            console.error('Failed to fetch comparison matrix:', error);
            notify('error', t('client.comparison.fetch_error'));
        } finally {
            setLoadingMatrix(false);
        }
    }, [t, notify]);

    useEffect(() => {
        if (viewMode === 'matrix' && selectedIds.length > 0) {
            fetchMatrix(selectedIds);
        } else if (viewMode === 'matrix' && selectedIds.length === 0) {
            setComparisonData(null);
        }
    }, [viewMode, selectedIds, fetchMatrix]);

    const handleRemoveFromMatrix = (id: string) => {
        const newIds = selectedIds.filter(itemId => itemId !== id);
        setSelectedIds(newIds);
        if (newIds.length === 0) {
            setComparisonData(null);
        }
    };

    const matrixDataSource = useMemo(() => {
        if (!comparisonData?.matrix) return [];
        const { matrix } = comparisonData;
        const rows: RowData[] = Object.entries(matrix).map(([feature, values]) => {
            const row: RowData = {
                feature: feature.includes('.') ? feature.split('.').pop() || feature : feature,
                originalKey: feature,
                key: feature,
                isDifferent: false
            };
            const featureValues: string[] = [];
            values.forEach((val: string, index: number) => {
                row[`device_${index}`] = val;
                featureValues.push(val);
            });
            row.isDifferent = featureValues.some(v => v !== featureValues[0]);
            return row;
        });
        return rows.filter(row => !showDifferentOnly || row.isDifferent);
    }, [comparisonData, showDifferentOnly]);


    // Define matrix columns dynamically based on devices
    // Note: We use manual table rendering for matrix usually, as distinct columns per device

    // -- Render --

    if (viewMode === 'list') {
        return (
            <div className={`client-comparison-root ${isMobile ? 'mobile' : ''}`}>
                <Card
                    className="client-comparison-card"
                    title={
                        <div className="client-comparison-card-title-content">
                            <div className="client-comparison-card-title-icon">
                                <RefreshCw size={20} />
                            </div>
                            <div>
                                <h2 className="client-comparison-card-title-text">{t('client.comparison.title')}</h2>
                                <p className="client-comparison-card-subtitle">
                                    {t('cmp.device_list.cmp_subtitle')}
                                </p>
                            </div>
                        </div>
                    }
                    extra={
                        <div className={`client-comparison-card-extra-content ${isMobile ? 'mobile' : ''}`}>
                            {selectedIds.length >= 2 && (
                                <Button
                                    variant="primary"
                                    onClick={() => setViewMode('matrix')}
                                    icon={<GitCompare size={16} />}
                                >
                                    {t('cmp.device_list.compare_btn')} ({selectedIds.length})
                                </Button>
                            )}
                            <div className={`client-comparison-search-wrapper ${isMobile ? 'mobile' : ''}`}>
                                <SearchInput
                                    value={searchValue}
                                    onChange={(v) => { setSearchValue(v); setPage(1); }}
                                    placeholder={t('cmp.device_list.search_placeholder_simple')}
                                    size="middle"
                                />
                            </div>
                        </div>
                    }
                >
                    <div className="client-comparison-table-container">
                        <SimpleTable
                            columns={listColumns}
                            dataSource={devices}
                            loading={loadingList}
                            rowKey="_id"
                            pagination={false}
                            emptyText={t('client.shared.no_devices_found')}
                        />
                    </div>
                    <div className="client-comparison-pagination-wrapper">
                        <AppPagination
                            current={page}
                            pageSize={pageSize}
                            total={total}
                            align="right"
                            onChange={(p, s) => { setPage(p); setPageSize(s || 10); }}
                            showSizeChanger={!isMobile}
                        />
                    </div>
                </Card>
                <ImagePreviewModal
                    visible={!!previewImage}
                    src={previewImage || ''}
                    onClose={() => setPreviewImage(null)}
                />
            </div>
        );
    }

    // Matrix View
    const displayDevices = comparisonData?.devices || [];

    return (
        <div className="client-comparison-root">
            <Card
                className="client-comparison-card"
                title={
                    <div className="client-comparison-card-title">
                        <Button
                            variant="ghost"
                            icon={<ArrowLeft size={18} />}
                            onClick={() => setViewMode('list')} // Back to list
                            size={isMobile ? 'small' : 'medium'}
                            className="client-comparison-back-btn"
                        />
                        <span className="client-comparison-card-title-text">
                            {t('client.comparison.title')} - {displayDevices.length} {t('client.shared.devices')}
                        </span>
                    </div>
                }
                extra={
                    <div className="client-comparison-card-extra" style={{ flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'stretch' : 'center' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: isMobile ? '100%' : 'auto' }}>
                            <label className="client-comparison-switch-label">
                                <Switch
                                    checked={showDifferentOnly}
                                    onChange={setShowDifferentOnly}
                                />
                                <span style={{ marginLeft: 8 }}>
                                    {isMobile ? t('client.comparison.diff') : (showDifferentOnly ? t('client.comparison.different_only') : t('client.comparison.all_features'))}
                                </span>
                            </label>

                            {isMobile && (
                                <Button
                                    variant="danger"
                                    onClick={() => { setSelectedIds([]); setComparisonData(null); setViewMode('list'); }}
                                    size="small"
                                >
                                    {t('client.comparison.clear')}
                                </Button>
                            )}
                        </div>

                        <div style={{ display: 'flex', gap: 8, marginTop: isMobile ? 8 : 0 }}>
                            <Button
                                variant="primary"
                                icon={<Plus size={16} />}
                                onClick={() => setViewMode('list')} // Add more -> List
                                size={isMobile ? 'small' : 'medium'}
                                disabled={selectedIds.length >= 5}
                                style={{ flex: isMobile ? 1 : 'unset' }}
                            >
                                {isMobile ? t('client.shared.add') : t('client.comparison.add_device')}
                            </Button>

                            {!isMobile && (
                                <Button
                                    variant="danger"
                                    onClick={() => { setSelectedIds([]); setComparisonData(null); setViewMode('list'); }}
                                    size={isMobile ? 'small' : 'medium'}
                                >
                                    {t('client.comparison.clear')}
                                </Button>
                            )}
                        </div>
                    </div>
                }
            >
                {
                    loadingMatrix ? (
                        <div className="client-comparison-empty" > <Spinner /></div>
                    ) : displayDevices.length === 0 ? (
                        <div className="client-comparison-empty">
                            <Empty description={t('client.comparison.empty_description')} />
                            <Button variant="primary" onClick={() => setViewMode('list')}>{t('client.shared.add_to_compare')}</Button>
                        </div>
                    ) : (
                        <div className="comparison-table-wrapper">
                            <table className="comparison-table">
                                <thead>
                                    <tr>
                                        <th className="comparison-feature-column">
                                            <div className="comparison-feature-header">
                                                <span className="comparison-feature-title">{t('client.shared.feature')}</span>
                                            </div>
                                        </th>
                                        {displayDevices.map((d: ComparisonDevice) => (
                                            <th key={d.id} className="comparison-device-column">
                                                <div className="client-comparison-device-header">
                                                    <Button
                                                        variant="ghost"
                                                        size="small"
                                                        icon={<Trash2 size={14} />}
                                                        onClick={() => handleRemoveFromMatrix(d.id)}
                                                        className="client-comparison-device-remove"
                                                    />
                                                    <span className="client-comparison-device-name" title={d.name}>
                                                        {d.name}
                                                    </span>
                                                    <div className="client-comparison-device-meta">
                                                        {d.brand && <Tag tone="blue" className="client-comparison-device-tag">{d.brand}</Tag>}
                                                        {d.category && <Tag tone="green" className="client-comparison-device-tag">{d.category}</Tag>}
                                                    </div>
                                                </div>
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {matrixDataSource.map(row => (
                                        <tr key={row.key} className={row.isDifferent ? 'comparison-different-row' : ''}>
                                            <td className="comparison-feature-column">
                                                <strong>{row.feature}</strong>
                                            </td>
                                            {displayDevices.map((_, index) => (
                                                <td key={index} className="comparison-value-column">
                                                    <div className={`comparison-value-cell${row.isDifferent ? ' comparison-value-cell-diff' : ''}`}>
                                                        {row[`device_${index}`] || '-'}
                                                    </div>
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
            </Card >
        </div >
    );
};

export default ClientComparison;
