import React from 'react';
import { useNavigate } from 'react-router-dom';
import Tag from '../../../components/ui/Tag';
import HighlightText from '../../../components/common/HighlightText';

// Utility helper
const getImageUrl = (path?: string) => {
    const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

import type { ClientDevice } from '../../../types/client';

export type TaggedDevice = ClientDevice & {
    _source: 'srl' | 'cmp';
};

export interface ClientSearchGridProps {
    paginatedDevices: TaggedDevice[];
    layout: 'grid-2' | 'grid-3' | 'grid-4' | 'list';
    keyword?: string;
    getDeviceRoute: (device: TaggedDevice) => string;
}

const ClientSearchGrid: React.FC<ClientSearchGridProps> = ({
    paginatedDevices,
    layout,
    keyword,
    getDeviceRoute,
}) => {
    const navigate = useNavigate();

    if (layout !== 'list') {
        return (
            <div className={`client-search-results-grid client-search-grid-${layout}`}>
                {paginatedDevices.map((device) => {
                    const images: string[] = [];
                    if (device.images && Array.isArray(device.images)) {
                        device.images.forEach((img: string) => {
                            if (img) images.push(getImageUrl(img));
                        });
                    } else if (device.image) {
                        images.push(getImageUrl(device.image));
                    }
                    const primaryImage = images.length > 0 ? images[0] : '/images/customer-logo.png';
                    const route = getDeviceRoute(device);

                    return (
                        <div
                            className="client-search-device-card"
                            key={`${device._source}-${device._id}`}
                            role="button"
                            tabIndex={0}
                            onClick={() => navigate(route)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter' || event.key === ' ') {
                                    event.preventDefault();
                                    navigate(route);
                                }
                            }}
                        >
                            <div className="client-search-device-card-cover">
                                <div className="client-search-device-cover-overlay" />
                                <img
                                    alt={device.name}
                                    src={primaryImage}
                                    className="client-search-device-card-image"
                                    onError={(e) => {
                                        const target = e.target as HTMLImageElement;
                                        if (target.src !== window.location.origin + '/images/customer-logo.png') {
                                            target.src = '/images/customer-logo.png';
                                        }
                                    }}
                                />
                                <span className={`client-search-source-badge client-search-source-badge--${device._source}`}>
                                    {device._source.toUpperCase()}
                                </span>
                            </div>
                            <div className="client-search-device-card-body">
                                <div className="client-search-device-card-title">
                                    <HighlightText text={device.name || ''} query={keyword || ''} />
                                </div>
                                <div className="client-search-device-card-tags">
                                    {device.brand && <Tag tone="blue">{device.brand}</Tag>}
                                    {device.category && <Tag tone="green">{device.category}</Tag>}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        );
    }

    return (
        <div className="client-search-results-list">
            {paginatedDevices.map((device) => {
                const images: string[] = [];
                if (device.images && Array.isArray(device.images)) {
                    device.images.forEach((img: string) => {
                        if (img) images.push(getImageUrl(img));
                    });
                } else if (device.image) {
                    images.push(getImageUrl(device.image));
                }
                const primaryImage = images.length > 0 ? images[0] : '/images/customer-logo.png';
                const route = getDeviceRoute(device);

                return (
                    <div
                        className="client-search-list-row"
                        key={`${device._source}-${device._id}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => navigate(route)}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                navigate(route);
                            }
                        }}
                    >
                        <div className="client-search-list-row-thumb">
                            <img
                                alt={device.name}
                                src={primaryImage}
                                className="client-search-list-row-img"
                                onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    if (target.src !== window.location.origin + '/images/customer-logo.png') {
                                        target.src = '/images/customer-logo.png';
                                    }
                                }}
                            />
                        </div>
                        <div className="client-search-list-row-content">
                            <h4 className="client-search-list-row-title">
                                <HighlightText text={device.name || ''} query={keyword || ''} />
                            </h4>
                            <div className="client-search-list-row-tags">
                                <span className={`client-search-source-chip client-search-source-chip--${device._source}`}>
                                    {device._source.toUpperCase()}
                                </span>
                                {device.brand && <Tag tone="blue">{device.brand}</Tag>}
                                {device.category && <Tag tone="green">{device.category}</Tag>}
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export default ClientSearchGrid;
