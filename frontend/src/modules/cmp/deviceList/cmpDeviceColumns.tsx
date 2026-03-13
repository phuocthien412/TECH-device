import React from 'react';
import type { TFunction } from 'i18next';
import type { NavigateFunction } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import Button from '../../../components/ui/Button';
import Tag from '../../../components/ui/Tag';
import { type ColumnType } from '../../../components/common/SimpleTable';
import type { CmpDevice } from '../../../types/cmp';
import { detectBrandFromModel } from '../../../utils/analyticsConstants';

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
    navigate: NavigateFunction;
    setPreviewImage: (src: string) => void;
    toggleSelect: (id: string) => void;
    handleSelectAll: (e: React.ChangeEvent<HTMLInputElement>) => void;
    confirmDelete: (args: { title: string; content: string; onConfirm: () => void }) => void;
    handleDelete: (id: string) => void;
};

export const buildCmpDeviceColumns = ({
    t,
    isMobile,
    isAllSelected,
    selectedDevices,
    navigate,
    setPreviewImage,
    toggleSelect,
    handleSelectAll,
    confirmDelete,
    handleDelete,
}: BuildCmpDeviceColumnsParams): ColumnType<CmpDevice>[] => {
    return [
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
    ];
};
