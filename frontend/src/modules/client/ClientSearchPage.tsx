import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Search, X } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import '../../styles/client-search.css';
import type { ApiResponse, BrandOption, CategoryOption, ClientDevice } from '../../types/client';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Tag from '../../components/ui/Tag';
import Button from '../../components/ui/Button';
import Spinner from '../../components/ui/Spinner';
import Empty from '../../components/ui/Empty';
import AppPagination from '../../components/common/AppPagination';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { useNotify } from '../../hooks/useNotify';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};
type Breakpoints = {
    sm: boolean;
    md: boolean;
    lg: boolean;
};

const useBreakpoints = (): Breakpoints => {
    const [state, setState] = useState<Breakpoints>({
        sm: false,
        md: false,
        lg: false,
    });

    useEffect(() => {
        const smQuery = window.matchMedia('(min-width: 576px)');
        const mdQuery = window.matchMedia('(min-width: 768px)');
        const lgQuery = window.matchMedia('(min-width: 1024px)');

        const update = () => {
            setState({
                sm: smQuery.matches,
                md: mdQuery.matches,
                lg: lgQuery.matches,
            });
        };

        update();

        smQuery.addEventListener?.('change', update);
        mdQuery.addEventListener?.('change', update);
        lgQuery.addEventListener?.('change', update);

        return () => {
            smQuery.removeEventListener?.('change', update);
            mdQuery.removeEventListener?.('change', update);
            lgQuery.removeEventListener?.('change', update);
        };
    }, []);

    return state;
};

const ClientSearchPage: React.FC = () => {
    const [loading, setLoading] = useState(false);
    const [devices, setDevices] = useState<ClientDevice[]>([]);
    const [filteredDevices, setFilteredDevices] = useState<ClientDevice[]>([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(12);
    const [searchParams, setSearchParams] = useSearchParams();
    const [filters, setFilters] = useState({
        keyword: '',
        brand: undefined as string | undefined,
        category: undefined as string | undefined
    });
    const navigate = useNavigate();
    const { t } = useTranslation();
    const { confirm } = useConfirmPopup();
    const { notify, contextHolder } = useNotify();
    const screens = useBreakpoints();
    const isMobile = !screens.md;

    // Derived options for Selects
    const [options, setOptions] = useState({
        brands: [] as BrandOption[],
        categories: [] as CategoryOption[],

    });
    const [brandsLoading, setBrandsLoading] = useState(false);
    const [categoriesLoading, setCategoriesLoading] = useState(false);

    const fetchDevices = useCallback(async () => {
        try {
            setLoading(true);
            const response = await axiosClient.get<ApiResponse<ClientDevice[]>>('/cmp/devices');
            setDevices((response as unknown as ApiResponse<ClientDevice[]>).data || []);
        } catch {
            notify('error', t('common.error'), t('client.search.fetch_error'));
        } finally {
            setLoading(false);
        }
    }, [notify, t]);

    const fetchBrandsAndCategories = useCallback(async () => {
        try {
            setBrandsLoading(true);
            setCategoriesLoading(true);
            const [brandsResponse, categoriesResponse] = await Promise.all([
                axiosClient.get<ApiResponse<BrandOption[]>>('/brands'),
                axiosClient.get<ApiResponse<CategoryOption[]>>('/categories')
            ]);
            setOptions(prev => ({
                ...prev,
                brands: ((brandsResponse as unknown as ApiResponse<BrandOption[]>).data || []).filter(b => b.is_active),
                categories: ((categoriesResponse as unknown as ApiResponse<CategoryOption[]>).data || []).filter(c => c.is_active)
            }));
        } catch {
            notify('error', t('common.error'), t('client.search.fetch_brands_categories_error'));
        } finally {
            setBrandsLoading(false);
            setCategoriesLoading(false);
        }
    }, [notify, t]);

    const applyFilters = useCallback(() => {
        let result = devices;

        // Enhanced Multi-field Keyword Search (includes specs)
        if (filters.keyword) {
            const searchTerms = filters.keyword.toLowerCase().trim().split(/\s+/).filter(term => term.length > 0);

            if (searchTerms.length > 0) {
                result = result.filter(device => {
                    return searchTerms.every(term => {
                        // 1. Check General Info & Searchable Fields
                        const searchableFields = [
                            device.name?.toLowerCase() || '',
                            device.brand?.toLowerCase() || '',
                            device.category?.toLowerCase() || '',
                            device.raw_data?.general_info?.Brand?.toString().toLowerCase() || '',
                            device.raw_data?.general_info?.Product?.toString().toLowerCase() || '',
                            device.raw_data?.general_info?.['Product Type']?.toString().toLowerCase() || '',
                            device.raw_data?.general_info?.['Switch Type']?.toString().toLowerCase() || '',
                            device.raw_data?.general_info?.Description?.toString().toLowerCase() || '',
                            device.raw_data?.general_info?.['Part Number']?.toString().toLowerCase() || ''
                        ];

                        if (searchableFields.some(field => field.includes(term))) return true;

                        // 2. Check Specs
                        return (
                            (device.specs && Object.entries(device.specs).some(([key, value]) =>
                                key.toLowerCase().includes(term) ||
                                (value && String(value).toLowerCase().includes(term))
                            )) ||
                            (device.raw_data?.specifications && device.raw_data.specifications.some(cat =>
                                cat.attributes.some(attr =>
                                    attr.key.toLowerCase().includes(term) ||
                                    attr.value.toLowerCase().includes(term)
                                )
                            ))
                        );
                    });
                });
            }
        }

        // Brand Filter
        if (filters.brand) {
            const brand = filters.brand.toLowerCase();
            result = result.filter(d =>
                (d.brand && d.brand.toLowerCase() === brand) ||
                (d.raw_data?.general_info?.Brand && (d.raw_data.general_info.Brand as string).toLowerCase() === brand)
            );
        }

        // Category Filter
        if (filters.category) {
            const category = filters.category.toLowerCase();
            result = result.filter(d =>
                d.category && d.category.toLowerCase() === category
            );
        }

        setFilteredDevices(result);
        setCurrentPage(1);
    }, [devices, filters]);

    const handleClearFilters = () => {
        setFilters({
            keyword: '',
            brand: undefined,
            category: undefined
        });
        // Clear URL parameters as well
        setSearchParams({});
    };

    useEffect(() => {
        fetchDevices();
        fetchBrandsAndCategories();
    }, [fetchDevices, fetchBrandsAndCategories]);

    // Handle URL search parameters on component mount
    useEffect(() => {
        const queryFromUrl = searchParams.get('q');
        if (queryFromUrl) {
            setFilters(prev => ({ ...prev, keyword: queryFromUrl }));
        }
    }, [searchParams]);

    useEffect(() => {
        applyFilters();
    }, [applyFilters]);

    useEffect(() => {
        // Options generation logic removed as it was only for productTypes which is now removed
    }, [devices]);

    const paginatedDevices = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return filteredDevices.slice(start, start + pageSize);
    }, [currentPage, pageSize, filteredDevices]);

    return (
        <div className={`client-search-container ${isMobile ? 'client-search-container-mobile' : ''}`}>
            {contextHolder}
            <div className="client-search-wrapper">
                <Card className="client-search-header-card">
                    <div className="client-search-title-row">
                        <div>
                            <h2 className="client-search-title">
                                <Search className="client-search-title-icon" />
                                {t('client.search.title')}
                            </h2>
                            <p className="client-search-subtitle">{t('client.search.subtitle')}</p>
                        </div>
                        <Button
                            variant="secondary"
                            icon={<X size={16} />}
                            onClick={() =>
                                confirm({
                                    title: t('common.confirm', 'Confirm'),
                                    content: t('client.search.clear_confirm', 'Clear all filters?'),
                                    onConfirm: handleClearFilters,
                                })
                            }
                            className="client-search-clear-button"
                        >
                            {t('client.search.clear_filters')}
                        </Button>
                    </div>

                    <div className="client-search-filters">
                        <div className="client-search-filter-block client-search-filter-keyword">
                            <Input
                                placeholder={t('client.search.keyword_placeholder')}
                                prefix={<Search size={16} />}
                                value={filters.keyword}
                                onChange={(e) => {
                                    const newKeyword = e.target.value;
                                    setFilters({ ...filters, keyword: newKeyword });
                                    if (newKeyword.trim()) {
                                        setSearchParams({ q: newKeyword.trim() });
                                    } else {
                                        setSearchParams({});
                                    }
                                }}
                                className="client-search-keyword-input"
                                suffix={
                                    filters.keyword ? (
                                        <button
                                            type="button"
                                            className="client-search-input-clear"
                                            onClick={() => {
                                                setFilters({ ...filters, keyword: '' });
                                                setSearchParams({});
                                            }}
                                        >
                                            <X size={14} />
                                        </button>
                                    ) : undefined
                                }
                            />
                            <span className="client-search-keyword-hint">
                                {t('client.search.multi_field_hint')}
                            </span>
                        </div>
                        <div className="client-search-filter-block">
                            <Select
                                placeholder={t('client.search.brand_placeholder')}
                                value={filters.brand}
                                onChange={(value) => setFilters({ ...filters, brand: value || undefined })}
                                allowClear
                                loading={brandsLoading}
                                showSearch
                                className="client-search-select"
                                options={options.brands.map((brand) => ({
                                    label: brand.name,
                                    value: brand.name,
                                }))}
                            />
                        </div>
                        <div className="client-search-filter-block">
                            <Select
                                placeholder={t('client.search.category_placeholder')}
                                value={filters.category}
                                onChange={(value) => setFilters({ ...filters, category: value || undefined })}
                                allowClear
                                loading={categoriesLoading}
                                showSearch
                                className="client-search-select"
                                options={options.categories.map((category) => ({
                                    label: category.name,
                                    value: category.name,
                                }))}
                            />
                        </div>
                    </div>
                </Card>

                <div className="client-search-results">
                    <div className="client-search-results-header">
                        <h3 className="client-search-results-title">
                            {t('client.search.results_count', { count: filteredDevices.length })}
                        </h3>
                        <div className="client-search-results-meta">
                            {filters.brand && <Tag tone="blue">{filters.brand}</Tag>}
                            {filters.category && <Tag tone="green">{filters.category}</Tag>}
                        </div>
                    </div>

                    {loading ? (
                        <div className="client-search-loading">
                            <Spinner size={32} label={t('client.search.loading', 'Loading')} />
                        </div>
                    ) : filteredDevices.length === 0 ? (
                        <Empty description={t('client.search.empty_state')} />
                    ) : (
                        <>
                            <div className="client-search-results-grid">
                                {paginatedDevices.map((device) => {
                                    const images: string[] = [];
                                    if (device.raw_data?.images && Array.isArray(device.raw_data.images)) {
                                        device.raw_data.images.forEach((img: string) => {
                                            if (img) images.push(getImageUrl(img));
                                        });
                                    } else if (device.raw_data?.image) {
                                        images.push(getImageUrl(device.raw_data.image));
                                    } else if (device.image) {
                                        images.push(getImageUrl(device.image));
                                    }
                                    const primaryImage = images.length > 0 ? images[0] : '/images/customer-logo.png';

                                    return (
                                        <div
                                            className="client-search-device-card"
                                            key={device._id}
                                            role="button"
                                            tabIndex={0}
                                            onClick={() => navigate(`/client/products/${device._id}`)}
                                            onKeyDown={(event) => {
                                                if (event.key === 'Enter' || event.key === ' ') {
                                                    event.preventDefault();
                                                    navigate(`/client/products/${device._id}`);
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
                                            </div>
                                            <div className="client-search-device-card-body">
                                                <div className="client-search-device-card-title">{device.name}</div>
                                                <div className="client-search-device-card-tags">
                                                    {device.brand && <Tag tone="blue">{device.brand}</Tag>}
                                                    {device.category && <Tag tone="green">{device.category}</Tag>}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                            <AppPagination
                                current={currentPage}
                                pageSize={pageSize}
                                total={filteredDevices.length}
                                showSizeChanger={!isMobile}
                                showQuickJumper={!isMobile}
                                pageSizeOptions={[8, 12, 16, 24]}
                                onChange={(page, size) => {
                                    setCurrentPage(page);
                                    setPageSize(size || pageSize);
                                }}
                                showTotal={(total, range) =>
                                    isMobile
                                        ? `${total} ${t('client.search.items', 'items')}`
                                        : `${range[0]}-${range[1]} / ${total} ${t('client.search.items', 'items')}`
                                }
                                size={isMobile ? 'small' : 'default'}
                                align="center"
                            />
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ClientSearchPage;
