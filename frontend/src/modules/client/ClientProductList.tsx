import React, { useEffect, useMemo, useState } from 'react';
import { Laptop, Search } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import '../../styles/client-product-list.css';
import '../../styles/simple-table.css';
import type { ApiResponse, ClientDevice } from '../../types/client';
import Card from '../../components/ui/Card';
import Tag from '../../components/ui/Tag';
import Button from '../../components/ui/Button';
import Spinner from '../../components/ui/Spinner';
import Empty from '../../components/ui/Empty';
import AppPagination from '../../components/common/AppPagination';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

type Breakpoints = {
    sm: boolean;
    md: boolean;
};

const useBreakpoints = (): Breakpoints => {
    const [state, setState] = useState<Breakpoints>({
        sm: false,
        md: false,
    });

    useEffect(() => {
        const smQuery = window.matchMedia('(min-width: 576px)');
        const mdQuery = window.matchMedia('(min-width: 768px)');

        const update = () => {
            setState({
                sm: smQuery.matches,
                md: mdQuery.matches,
            });
        };

        update();

        smQuery.addEventListener?.('change', update);
        mdQuery.addEventListener?.('change', update);

        return () => {
            smQuery.removeEventListener?.('change', update);
            mdQuery.removeEventListener?.('change', update);
        };
    }, []);

    return state;
};

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const ClientProductList: React.FC = () => {
    const [loading, setLoading] = useState(false);
    const [devices, setDevices] = useState<ClientDevice[]>([]);
    const [pagination, setPagination] = useState({ current: 1, pageSize: 10 });
    const navigate = useNavigate();
    const { t } = useTranslation();
    const screens = useBreakpoints();
    const isMobile = !screens.md;
    const { confirm } = useConfirmPopup();

    const fetchDevices = async () => {
        try {
            setLoading(true);
            const response = await axiosClient.get<ApiResponse<ClientDevice[]>>('/cmp/devices');
            const apiResponse = response as unknown as ApiResponse<ClientDevice[]>;
            setDevices((apiResponse.success && Array.isArray(apiResponse.data)) ? apiResponse.data : []);
        } catch {
            setDevices([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDevices();
    }, []);

    const pagedDevices = useMemo(() => {
        const start = (pagination.current - 1) * pagination.pageSize;
        return devices.slice(start, start + pagination.pageSize);
    }, [devices, pagination.current, pagination.pageSize]);

    const getSpecValue = (record: ClientDevice, key: string): string => {
        const rawValue = record.specs?.[key];
        if (rawValue === null || rawValue === undefined) return '';
        if (typeof rawValue === 'string') return rawValue;
        if (typeof rawValue === 'number') return String(rawValue);
        if (Array.isArray(rawValue)) return rawValue.join(', ');
        return String(rawValue);
    };

    return (
        <div className={`client-product-list-container ${isMobile ? 'client-product-list-container-mobile' : ''}`}>
            <Card className="client-product-list-card">
                <div className={`client-product-list-header ${isMobile ? 'client-product-list-header-mobile' : ''}`}>
                    <div className="client-product-list-title-row">
                        <div className="client-product-list-title-block">
                            <h2 className="client-product-list-title">
                                <Laptop className="client-product-list-title-icon" />
                                {t('client.product_list.title')}
                            </h2>
                            <p className="client-product-list-subtitle">
                                {t('client.product_list.subtitle')}
                            </p>
                        </div>
                        <div className="client-product-list-actions">
                            <Button
                                variant="secondary"
                                icon={<Search size={16} />}
                                onClick={() =>
                                    confirm({
                                        title: t('common.confirm', 'Confirm'),
                                        content: t('client.product_list.search_confirm', 'Go to advanced search?'),
                                        onConfirm: () => navigate('/client/search'),
                                    })
                                }
                            >
                                {t('client.product_list.advanced_search')}
                            </Button>
                        </div>
                    </div>
                </div>

                <div className="client-product-list-table">
                    <table className="simple-table">
                        <thead>
                            <tr>
                                <th>{t('client.shared.product')}</th>
                                <th>{t('cmp.device_list.contract')}</th>
                                <th>{t('cmp.device_list.serial')}</th>
                                {!isMobile && <th>{t('cmp.device_list.sla')}</th>}
                                {!isMobile && <th>{t('cmp.device_list.timeline')}</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={isMobile ? 3 : 5} className="simple-table-loading">
                                        <Spinner size={28} label={t('client.shared.loading_devices')} />
                                    </td>
                                </tr>
                            ) : pagedDevices.length === 0 ? (
                                <tr>
                                    <td colSpan={isMobile ? 3 : 5} className="simple-table-empty">
                                        <Empty description={t('client.product_list.empty_state')} />
                                    </td>
                                </tr>
                            ) : (
                                pagedDevices.map((record) => {
                                    const images: string[] = [];
                                    if (record.raw_data?.images && Array.isArray(record.raw_data.images)) {
                                        record.raw_data.images.forEach((img: string) => {
                                            if (img) images.push(getImageUrl(img));
                                        });
                                    } else if (record.raw_data?.image) {
                                        images.push(getImageUrl(record.raw_data.image));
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
                                    const timelineValue = start && end ? `${start} → ${end}` : start || end || '-';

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
                                                            {record.name}
                                                        </button>
                                                        <div className={isMobile ? 'client-product-list-product-tags client-product-list-product-tags-mobile' : 'client-product-list-product-tags'}>
                                                            {record.brand && (
                                                                <Tag tone="blue" className="client-product-list-product-tag">
                                                                    {record.brand}
                                                                </Tag>
                                                            )}
                                                            {record.category && (
                                                                <Tag tone="green" className="client-product-list-product-tag">
                                                                    {record.category}
                                                                </Tag>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="whitespace-nowrap font-medium">{contractValue || '-'}</td>
                                            <td className="whitespace-nowrap">{serialValue || '-'}</td>
                                            {!isMobile && <td>{slaValue || '-'}</td>}
                                            {!isMobile && <td className="whitespace-nowrap font-medium">{timelineValue}</td>}
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                <AppPagination
                    current={pagination.current}
                    pageSize={pagination.pageSize}
                    total={devices.length}
                    showSizeChanger={!isMobile}
                    showQuickJumper={!isMobile}
                    showTotal={(total, range) =>
                        isMobile ? `${total} ${t('client.product_list.items') || 'items'}` : `${range[0]}-${range[1]} of ${total} ${t('client.product_list.items') || 'items'}`}
                    onChange={(page, pageSize) => {
                        setPagination({
                            current: page,
                            pageSize: pageSize || pagination.pageSize,
                        });
                    }}
                    size={isMobile ? 'small' : 'default'}
                    align={isMobile ? 'center' : 'right'}
                />
            </Card>
        </div>
    );
};

export default ClientProductList;
