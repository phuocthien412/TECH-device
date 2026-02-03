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

            // Build Server-Side Filter Params
            const params: any = {
                skip,
                limit: pageSize,
                search,
            };

            // Map FilterState to Backend Params
            if (filterState['brand']?.length > 0) params.brands = filterState['brand'];
            if (filterState['category']?.length > 0) params.categories = filterState['category'];

            // Wifi Standard Grouping
            const wifiStandards = filterState['wifi_standard'] || [];
            if (wifiStandards.includes('Wifi 6')) params.wifi6 = true;
            if (wifiStandards.includes('Wifi 6E')) params.wifi6e = true;
            if (wifiStandards.includes('Wifi 7')) params.wifi7 = true;

            if (filterState['mimo']?.length > 0) params.mimo = filterState['mimo'];

            if (filterState['device_type']?.length > 0) params.device_type = filterState['device_type'][0];

            if (filterState['spatial_streams']?.length > 0) {
                params.spatial_streams = parseInt(filterState['spatial_streams'][0]);
            }

            // Power Sources
            if (filterState['power_source']?.length > 0) {
                params.power_sources = filterState['power_source'];
            }

            // Antenna Type Logic (Client UI is Select but backend is 2 booleans)
            const antenna = filterState['antenna_type'] || [];
            if (antenna.includes('Internal')) params.internal_antenna = true;
            if (antenna.includes('External')) params.external_antenna = true;

            const res = await axiosClient.get('/cmp/devices', {
                params,
                paramsSerializer: {
                    indexes: null
                }
            });

            const data = (res.data as CmpDevice[]) || [];
            const countRes = await axiosClient.get('/cmp/devices/count', {
                params,
                paramsSerializer: {
                    indexes: null
                }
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

    // Trigger fetch on params change
    useEffect(() => {
        fetchDevices(pagination.current, pagination.pageSize, searchValue);
    }, [pagination.current, pagination.pageSize, searchValue, filterState]);

    const handleRefresh = () => {
        fetchDevices(pagination.current, pagination.pageSize, searchValue);
    };

    const handleSearch = (value: string) => {
        setSearchValue(value);
        setPagination(prev => ({ ...prev, current: 1 })); // Reset to page 1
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
                const img = record.image || (record.images && record.images.length > 0 ? record.images[0] : null);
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
                const price = record.display && (record.display['Price'] as string | undefined);
                const desc = record.display && (record.display['Description'] as string | undefined);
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
                                type: 'multiple',
                                options: Array.from(new Set(devices.map(d => d.brand).filter(Boolean))).map(b => ({
                                    label: detectBrandFromModel(b || '') || b || 'Unknown',
                                    value: b || ''
                                }))
                            },
                            {
                                key: 'category',
                                label: t('common.category'),
                                type: 'multiple',
                                options: Array.from(new Set(devices.map(d => d.category).filter(Boolean))).map(c => ({
                                    label: c || 'Unknown',
                                    value: c || ''
                                }))
                            },
                            {
                                key: 'device_type',
                                label: 'Type',
                                type: 'select',
                                options: ['Indoor', 'Outdoor', 'Industrial', 'Ruggedized'].map(t => ({ label: t, value: t }))
                            },
                            {
                                key: 'wifi_standard',
                                label: 'Wifi Standard',
                                type: 'multiple',
                                options: [
                                    { label: 'Wifi 6', value: 'Wifi 6' },
                                    { label: 'Wifi 6E', value: 'Wifi 6E' },
                                    { label: 'Wifi 7', value: 'Wifi 7' }
                                ]
                            },
                            {
                                key: 'mimo',
                                label: 'MIMO',
                                type: 'dual_input' as const,
                                inputType: 'number' as const, // Usually mimo uses numbers like 2,4
                                labels: ['Tx', 'Rx'],
                                separator: 'x',
                                options: []
                            },
                            {
                                key: 'antenna_type',
                                label: 'Antenna',
                                type: 'select',
                                options: [
                                    { label: 'Internal', value: 'Internal' },
                                    { label: 'External', value: 'External' }
                                ]
                            },
                            {
                                key: 'spatial_streams',
                                label: 'Spatial Streams',
                                type: 'input' as const,
                                inputType: 'number' as const,
                                placeholder: 'Nhập giá trị (VD: 4)',
                                options: []
                            },
                            {
                                key: 'power_source',
                                label: 'Power Source',
                                type: 'multiple',
                                options: [
                                    { label: 'DC', value: 'DC' },
                                    { label: '802.3af (PoE)', value: '802.3af' },
                                    { label: '802.3at (PoE+)', value: '802.3at' },
                                    { label: '802.3bt (Type 3)', value: '802.3bt, Type 3' },
                                    { label: '802.3bt (Type 4)', value: '802.3bt, Type 4' }
                                ]
                            }
                        ]}
                        selectedFilters={filterState}
                        onFilterChange={(key, values) => {
                            setFilterState(prev => ({ ...prev, [key]: values }));
                            setPagination(prev => ({ ...prev, current: 1 })); // Reset pagination on filter
                        }}
                        onClearFilters={() => {
                            setFilterState({});
                            setPagination(prev => ({ ...prev, current: 1 }));
                        }}
                    />
                </div>

                <SimpleTable
                    columns={columns}
                    dataSource={devices}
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
