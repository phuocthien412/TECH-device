import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { RefreshCw, GitCompare } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import axiosClient from '../../api/axiosClient';
import { areCategoriesCompatible } from '../../utils/categoryHelper';
import { useNotify } from '../../hooks/useNotify';
import type { ComparisonData, CmpDevice } from '../../types/cmp';

import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Tag from '../../components/ui/Tag';
import SearchInput from '../../components/common/SearchInput';
import { SimpleTable, type ColumnType } from '../../components/common/SimpleTable';
import AppPagination from '../../components/common/AppPagination';
import ImagePreviewModal from '../../components/common/ImagePreviewModal';
import SharedComparisonMatrix from '../../components/comparison/SharedComparisonMatrix';

import '../../styles/client/client-comparison/client-comparison.css';
import '../../styles/common/table/simple-table.css';
import '../../styles/admin/cmp/comparison/cmp-comparison.css';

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
                params: {
                    skip,
                    limit: s,
                    search
                }
            });
            const data = (res.data as CmpDevice[]) || [];

            const countRes = await axiosClient.get('/cmp/devices/count', {
                params: {
                    search
                }
            });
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
            title: isMobile ? '' : (
                <input
                    type="checkbox"
                    onChange={handleSelectAll}
                    checked={devices.length > 0 && devices.every(d => selectedIds.includes(d._id))}
                    className="client-comparison-checkbox"
                />
            ),
            key: 'select',
            width: isMobile ? 0 : 40,
            headerClassName: isMobile ? 'mobile-hide-column' : '',
            render: (_, record) => (
                <div className={isMobile ? 'client-comparison-mobile-checkbox' : ''}>
                    <input
                        type="checkbox"
                        checked={selectedIds.includes(record._id)}
                        onChange={() => handleToggleSelect(record)}
                        className="client-comparison-checkbox"
                    />
                </div>
            )
        },
        {
            title: t('cmp.device_list.image'),
            key: 'image',
            width: 80,
            render: (_, record) => {
                const img = record.image || (record.images && record.images.length > 0 ? record.images[0] : null);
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
                const price = record.display?.['Price'];
                const desc = record.display?.['Description'];
                return (
                    <div className="client-comparison-table-info">
                        {price && <div style={{ fontWeight: 500, marginBottom: 2 }}>{price}</div>}
                        {desc && <div className="client-comparison-table-desc" title={String(desc)}>{desc}</div>}
                        {!price && !desc && '-'}
                    </div>
                );
            }
        }
    ], [devices, selectedIds, t, navigate, handleSelectAll, handleToggleSelect, setPreviewImage, isMobile]);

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
                            <div className={`client-comparison-filters ${isMobile ? 'mobile' : ''}`}>
                                <div className={`client-comparison-search-wrapper ${isMobile ? 'mobile' : ''}`}>
                                    <SearchInput
                                        value={searchValue}
                                        onChange={(v) => { setSearchValue(v); setPage(1); }}
                                        placeholder={t('cmp.device_list.search_placeholder_simple')}
                                        size={isMobile ? 'small' : 'middle'}
                                    />
                                </div>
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
    return (
        <SharedComparisonMatrix
            comparisonData={comparisonData}
            loading={loadingMatrix}
            showDifferentOnly={showDifferentOnly}
            onToggleDifferentOnly={setShowDifferentOnly}
            onBack={() => setViewMode('list')}
            onRemoveDevice={handleRemoveFromMatrix}
            onAddDevice={() => setViewMode('list')}
            onClearAll={() => {
                setSelectedIds([]);
                setComparisonData(null);
                setViewMode('list');
            }}
            canAddMore={selectedIds.length < 5}
            isMobile={isMobile}
            showActions={true}
        />
    );
};

export default ClientComparison;
