import React from 'react';
import type { TFunction } from 'i18next';
import type { NavigateFunction } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Tag from '../../../../components/ui/Tag';
import HighlightText from '../../../../components/common/HighlightText';
import { type ColumnType } from '../../../../components/common/SimpleTable';
import type { CmpDevice } from '../../../../types/cmp';
import type { PermissionKey } from '../../../../types/admin';
import { detectBrandFromModel } from '../../../../utils/analyticsConstants';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

type BuildCmpDeviceColumnsParams = {
    t: TFunction;
    isMobile: boolean;
    isAllSelected: boolean;
    selectedDevices: string[];
    visibleColumns: string[];
    navigate: NavigateFunction;
    setPreviewImage: (src: string) => void;
    toggleSelect: (id: string) => void;
    handleSelectAll: (e: React.ChangeEvent<HTMLInputElement>) => void;
    confirmDelete: (args: { title: string; content: string; onConfirm: () => void }) => void;
    handleDelete: (id: string) => void;
    hasPermission: (permission?: PermissionKey) => boolean;
    searchValue: string;
};

export const buildCmpDeviceColumns = ({
    t,
    isMobile,
    isAllSelected,
    selectedDevices,
    visibleColumns,
    navigate,
    setPreviewImage,
    toggleSelect,
    handleSelectAll,
    confirmDelete,
    handleDelete,
    hasPermission,
    searchValue,
}: BuildCmpDeviceColumnsParams): ColumnType<CmpDevice>[] => {
    const allColumns: ColumnType<CmpDevice>[] = [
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
                    <div className="device-list-item-name">
                        <HighlightText text={record.name || ''} query={searchValue} />
                    </div>
                    {isMobile && (
                        <div className="device-list-item-tags">
                            {record.brand && (
                                <Tag tone="blue" className="device-list-item-tag">
                                    {detectBrandFromModel(record.brand) || record.brand}
                                </Tag>
                            )}
                            {record.category && <Tag tone="green" className="device-list-item-tag">{record.category}</Tag>}
                        </div>
                    )}
                </div>
            )
        },
        {
            title: t('cmp.device_list.brand') || 'Brand',
            key: 'brand',
            render: (_val, record) => record.brand ? (
                <Tag tone="blue">{detectBrandFromModel(record.brand) || record.brand}</Tag>
            ) : '-'
        },
        {
            title: t('cmp.device_list.category') || 'Category',
            key: 'category',
            render: (_val, record) => record.category ? (
                <Tag tone="green">{record.category}</Tag>
            ) : '-'
        },
        {
            title: t('cmp.device_list.part_number') || 'Part Number',
            key: 'part_number',
            render: (_val, record) => record.part_number ? (
                <HighlightText text={record.part_number} query={searchValue} />
            ) : '-'
        },
        {
            title: t('cmp.device_list.description') || 'Description',
            key: 'description',
            width: 250,
            render: (_val, record) => {
                const desc = record.display?.['Description'] || record.description;
                return desc ? (
                    <div className="device-list-info-desc" title={String(desc)}>{String(desc)}</div>
                ) : '-';
            }
        },
        {
            title: t('cmp.device_list.price') || 'Price',
            key: 'price',
            render: (_val, record) => String(record.display?.['Price'] || '-')
        },
        {
            title: t('cmp.device_list.type') || 'Type',
            key: 'type',
            render: (_val, record) => String(record.display?.['Type'] || record.display?.['Device Type'] || '-')
        },
        {
            title: t('cmp.device_list.wifi_standard') || 'WiFi Standard',
            key: 'wifi_standard',
            render: (_val, record) => String(record.display?.['WiFi Standard'] || record.display?.['WiFi Standard'] || '-')
        },
        {
            title: t('cmp.device_list.mimo') || 'MIMO',
            key: 'mimo',
            render: (_val, record) => String(record.display?.['MIMO'] || '-')
        },
        {
            title: t('cmp.device_list.spatial_streams') || 'Spatial Streams',
            key: 'spatial_streams',
            render: (_val, record) => String(record.display?.['Spatial Streams'] || '-')
        },
        {
            title: t('cmp.device_list.power_source') || 'Power Source',
            key: 'power_source',
            render: (_val, record) => String(record.display?.['Power Source'] || record.display?.['Power Sources'] || '-')
        },
        {
            title: t('cmp.device_list.antenna') || 'Antenna',
            key: 'antenna',
            render: (_val, record) => {
                const internal = record.display?.['Internal Antenna'];
                const external = record.display?.['External Antenna'];
                if (internal && external) return t('cmp.device_list.antenna_both') || 'Internal & External';
                if (internal) return t('cmp.device_list.antenna_internal') || 'Internal';
                if (external) return t('cmp.device_list.antenna_external') || 'External';
                return '-';
            }
        },
        {
            title: t('common.actions'),
            key: 'actions',
            width: 100,
            render: (_val, record) => (
                <div className="device-list-actions-wrapper">
                    {hasPermission('cmp.devices.delete') && (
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
                    )}
                </div>
            )
        }
    ];

    // Filter by visibleColumns or return defaults
    const filteredColumns = allColumns.filter(column => {
        if (column.key === 'select' || column.key === 'actions' || column.key === 'image' || column.key === 'name') return true;
        return visibleColumns.includes(column.key as string);
    });

    return filteredColumns;
};

export const getCmpAvailableColumns = (t: TFunction) => [
    { key: 'brand', title: t('cmp.device_list.brand') || 'Brand' },
    { key: 'category', title: t('cmp.device_list.category') || 'Category' },
    { key: 'part_number', title: t('cmp.device_list.part_number') || 'Part Number' },
    { key: 'description', title: t('cmp.device_list.description') || 'Description' },
    { key: 'price', title: t('cmp.device_list.price') || 'Price' },
    { key: 'type', title: t('cmp.device_list.type') || 'Type' },
    { key: 'wifi_standard', title: t('cmp.device_list.wifi_standard') || 'WiFi Standard' },
    { key: 'mimo', title: t('cmp.device_list.mimo') || 'MIMO' },
    { key: 'spatial_streams', title: t('cmp.device_list.spatial_streams') || 'Spatial Streams' },
    { key: 'power_source', title: t('cmp.device_list.power_source') || 'Power Source' },
    { key: 'antenna', title: t('cmp.device_list.antenna') || 'Antenna' },
];
