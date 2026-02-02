import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RefreshCw, Smartphone, Trash2 } from 'lucide-react';

import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import SearchInput from '../../components/common/SearchInput';
import { SimpleTable, type ColumnType } from '../../components/common/SimpleTable';
import Tag from '../../components/ui/Tag';
import AppPagination from '../../components/common/AppPagination';
import CmpSmartImport from './cmp_SmartImport';
import DeviceFilter from '../../components/common/DeviceFilter';
import ImagePreviewModal from '../../components/common/ImagePreviewModal';
import type { CmpDevice } from '../../types/cmp';
import { detectBrandFromModel } from '../../utils/analyticsConstants';
import '../../styles/device-list.css';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const CmpDeviceList: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { notify } = useNotify();
    const { confirmDelete } = useConfirmPopup();

    const [devices, setDevices] = useState<CmpDevice[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchValue, setSearchValue] = useState('');
    const [selectedDevices, setSelectedDevices] = useState<string[]>([]);

    // Filter State
    const [filterState, setFilterState] = useState<Record<string, string[]>>({});

    const [total, setTotal] = useState(0);
    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10
    });

    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const fetchDevices = async (page = 1, pageSize = 10, search = '') => {
        try {
            setLoading(true);
            const skip = (page - 1) * pageSize;
            const res = await axiosClient.get('/cmp/devices', {
                params: {
                    skip,
                    limit: pageSize,
                    search
                }
            });

            // Backend returns { data: [...], message: "..." }
            const data = (res.data as CmpDevice[]) || [];

            // Get Total Count
            const countRes = await axiosClient.get('/cmp/devices/count', {
                params: { search }
            });
            const totalCount = (countRes.data as { count: number })?.count || 0;

            setDevices(data);
            setTotal(totalCount);
            setPagination({ current: page, pageSize });
        } catch (error) {
            console.error(error);
            notify('error', t('common.error'), t('cmp.device_list.fetch_failed'));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDevices(pagination.current, pagination.pageSize, searchValue);
    }, []);

    const handleRefresh = () => {
        fetchDevices(pagination.current, pagination.pageSize, searchValue);
    };

    const handleSearch = (value: string) => {
        setSearchValue(value);
        fetchDevices(1, pagination.pageSize, value);
    };

    const handleDelete = async (id: string) => {
        try {
            await axiosClient.delete(`/cmp/devices/${id}`);
            notify('success', t('cmp.device_list.delete_success'));
            fetchDevices(pagination.current, pagination.pageSize, searchValue);
            // Remove from selection if deleted
            setSelectedDevices(prev => prev.filter(d => d !== id));
        } catch (error) {
            notify('error', t('cmp.device_list.delete_failed'));
        }
    };

    const toggleSelect = (id: string) => {
        setSelectedDevices(prev => {
            if (prev.includes(id)) {
                return prev.filter(d => d !== id);
            }
            if (prev.length >= 4) {
                notify('warning', t('common.warning'), t('cmp.device_list.max_compare_limit'));
                return prev;
            }
            return [...prev, id];
        });
    };

    const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
        const checked = e.target.checked;
        if (checked) {
            // Select up to 4 items from the current page
            const visibleIds = devices.slice(0, 4).map(d => d._id);
            if (visibleIds.length < devices.length || devices.length > 4) {
                notify('info', t('common.information'), t('cmp.device_list.max_compare_limit'));
            }
            setSelectedDevices(visibleIds);
        } else {
            const visibleIds = devices.map(d => d._id);
            setSelectedDevices(prev => prev.filter(id => !visibleIds.includes(id)));
        }
    };

    const isAllSelected = devices.length > 0 && devices.every(d => selectedDevices.includes(d._id));

    // Client-side filtering logic for the CURRENT PAGE
    const filteredDevices = useMemo(() => {
        let result = devices;

        // Filter by Brand
        if (filterState['brand'] && filterState['brand'].length > 0) {
            result = result.filter(d => filterState['brand'].includes(d.brand || ''));
        }

        // Filter by Category
        if (filterState['category'] && filterState['category'].length > 0) {
            result = result.filter(d => filterState['category'].includes(d.category || ''));
        }

        // Add more filters here if needed (e.g. Price, Status)

        return result;
    }, [devices, filterState]);

    const columns = useMemo<ColumnType<CmpDevice>[]>(() => [
        {
            title: isMobile ? '' : (
                <input
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={handleSelectAll}
                    className="cursor-pointer"
                />
            ),
            key: 'select',
            width: 40,
            render: (_val, record) => (
                <div className={isMobile ? 'cmp-mobile-checkbox-wrapper' : ''}>
                    <input
                        type="checkbox"
                        checked={selectedDevices.includes(record._id)}
                        onChange={() => toggleSelect(record._id)}
                        className={`cursor-pointer ${isMobile ? 'cmp-mobile-checkbox' : ''}`}
                    />
                </div>
            )
        },
        {
            title: t('cmp.device_list.image') || 'Image',
            key: 'image',
            width: 80,
            render: (_val, record) => {
                const img = record.image || record.raw_data?.image || (record.raw_data?.images?.[0]);
                const imgSrc = img ? getImageUrl(img) : '/images/customer-logo.png';
                return (
                    <img
                        src={imgSrc}
                        alt={record.name}
                        className={`device-list-image-preview ${isMobile ? 'mobile' : 'desktop'} device-list-image-cursor`}
                        onClick={() => setPreviewImage(imgSrc)}
                        onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            if (!target.src.includes('/images/customer-logo.png')) {
                                target.src = '/images/customer-logo.png';
                            }
                        }}
                    />
                );
            }
        },
        {
            title: t('cmp.device_list.device_name') || 'Device Name',
            key: 'name',
            render: (_text, record) => (
                <div
                    onClick={() => navigate(`/admin/cmp/devices/${record._id}`)}
                    className="device-list-name-link cursor-pointer"
                >
                    <div className="device-list-item-name">{record.name}</div>
                    <div className="device-list-item-tags">
                        {record.brand && (
                            <Tag tone="blue" className="device-list-item-tag">
                                {detectBrandFromModel(record.brand) || record.brand}
                            </Tag>
                        )}
                        {record.category && <Tag tone="green" className="device-list-item-tag">{record.category}</Tag>}
                    </div>
                </div>
            )
        },
        {
            title: t('cmp.device_list.information'),
            key: 'info',
            render: (_val, record) => {
                // Show Price and Description
                const price = record.raw_data?.general_info?.['Price'];
                const desc = record.raw_data?.general_info?.['Description'];
                const partNumber = record.part_number;

                return (
                    <div className="device-list-info-wrapper">
                        {partNumber && (
                            <div className="device-list-info-pn">
                                <span className="font-semibold">{partNumber}</span>
                            </div>
                        )}
                        {price && <div className="device-list-info-price">{price}</div>}
                        {desc && <div className="device-list-info-desc" title={String(desc)}>{desc}</div>}
                        {!price && !desc && !partNumber && '-'}
                    </div>
                );
            }
        },
        {
            title: t('common.actions'),
            key: 'actions',
            width: 100,
            render: (_val, record) => (
                <div className="device-list-actions-wrapper">
                    <Button
                        variant="ghost"
                        size="small"
                        icon={<Trash2 size={16} />}
                        className="text-red-500 hover:bg-red-50 hover:text-red-600"
                        onClick={() => {
                            confirmDelete({
                                title: t('common.confirm_delete'),
                                content: t('cmp.device_list.confirm_delete_content', { name: record.name }),
                                onConfirm: () => handleDelete(record._id)
                            });
                        }}
                    />
                </div>
            )
        }
    ], [t, devices, selectedDevices, isAllSelected, isMobile, navigate, confirmDelete]);

    return (
        <div className={isMobile ? 'cmp-device-list-container-mobile' : 'cmp-device-list-container-desktop'}>
            <Card
                title={
                    isMobile ? (
                        <div className="cmp-device-list-header-mobile">
                            {/* Title Section */}
                            <div className="cmp-device-list-title-section">
                                <div className="cmp-device-list-icon">
                                    <Smartphone size={20} />
                                </div>
                                <div className="cmp-device-list-title-text">
                                    <h2>{t('cmp.device_list.cmp_title')}</h2>
                                    <p>
                                        {t('cmp.device_list.cmp_subtitle')}
                                    </p>
                                </div>
                            </div>

                            {/* Buttons Section */}
                            <div className="cmp-device-list-buttons-mobile">
                                {selectedDevices.length >= 2 && (
                                    <Button
                                        variant="primary"
                                        onClick={() => navigate(`/admin/cmp/matrix?ids=${selectedDevices.join(',')}`)}
                                        className="cmp-device-list-compare-btn-mobile"
                                    >
                                        {t('cmp.device_list.compare_btn')} ({selectedDevices.length})
                                    </Button>
                                )}
                                <div className="cmp-device-list-search-mobile">
                                    <SearchInput
                                        value={searchValue}
                                        onChange={handleSearch}
                                        placeholder={t('cmp.device_list.search_placeholder_simple')}
                                        size="middle"
                                    />
                                </div>
                                <Button
                                    variant="outline"
                                    icon={<RefreshCw size={16} />}
                                    onClick={handleRefresh}
                                />
                                <CmpSmartImport onSuccess={handleRefresh} />
                            </div>
                        </div>
                    ) : (
                        <div className="cmp-device-list-header-desktop">
                            <div className="cmp-device-list-icon">
                                <Smartphone size={20} />
                            </div>
                            <div className="cmp-device-list-title-text">
                                <h2>{t('cmp.device_list.cmp_title')}</h2>
                                <p>
                                    {t('cmp.device_list.cmp_subtitle')}
                                </p>
                            </div>
                        </div>
                    )
                }
                extra={
                    !isMobile ? (
                        <div className="cmp-device-list-buttons-desktop">
                            {selectedDevices.length >= 2 && (
                                <Button
                                    variant="primary"
                                    onClick={() => navigate(`/admin/cmp/matrix?ids=${selectedDevices.join(',')}`)}
                                >
                                    {t('cmp.device_list.compare_btn')} ({selectedDevices.length})
                                </Button>
                            )}
                            <div className="cmp-device-list-search-desktop">
                                <SearchInput
                                    value={searchValue}
                                    onChange={handleSearch}
                                    placeholder={t('cmp.device_list.search_placeholder_simple')}
                                    size="middle"
                                />
                            </div>
                            <Button
                                variant="outline"
                                icon={<RefreshCw size={16} />}
                                onClick={handleRefresh}
                            />
                            <CmpSmartImport onSuccess={handleRefresh} />
                        </div>
                    ) : undefined
                }
            >
                {/* Filter Section */}
                <div className="px-5 pb-2">
                    <DeviceFilter
                        filterGroups={[
                            {
                                key: 'brand',
                                label: t('common.brand'),
                                type: 'select',
                                options: Array.from(new Set(devices.map(d => d.brand).filter(Boolean))).map(b => ({
                                    label: detectBrandFromModel(b || '') || b || 'Unknown',
                                    value: b || ''
                                }))
                            },
                            {
                                key: 'category',
                                label: t('common.category'),
                                type: 'select',
                                options: Array.from(new Set(devices.map(d => d.category).filter(Boolean))).map(c => ({
                                    label: c || 'Unknown',
                                    value: c || ''
                                }))
                            }
                        ]}
                        selectedFilters={filterState}
                        onFilterChange={(key, values) => {
                            setFilterState(prev => ({ ...prev, [key]: values }));
                        }}
                        onClearFilters={() => {
                            setFilterState({});
                        }}
                    />
                </div>

                <SimpleTable
                    columns={columns}
                    dataSource={filteredDevices}
                    loading={loading}
                    rowKey="_id"
                    pagination={false}
                    emptyText={t('cmp.device_list.empty_text_cmp')}
                />

                <div className="device-list-pagination-wrapper">
                    <AppPagination
                        current={pagination.current}
                        pageSize={pagination.pageSize}
                        total={total}
                        onChange={(p, s) => {
                            setPagination({ current: p, pageSize: s || 10 });
                            fetchDevices(p, s || 10, searchValue);
                        }}
                        align="right"
                    />
                </div>
            </Card >
            <ImagePreviewModal
                visible={!!previewImage}
                src={previewImage}
                onClose={() => setPreviewImage(null)}
            />
        </div >
    );
};

export default CmpDeviceList;
