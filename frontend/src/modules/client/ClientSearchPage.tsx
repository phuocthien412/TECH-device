import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Search, X } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import '../../styles/client/search/client-search.css';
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
import LayoutSwitcher, { useLayoutPreference } from '../../components/common/LayoutSwitcher';
import HighlightText from '../../components/common/HighlightText';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

type DeviceSource = 'srl' | 'cmp';

type TaggedDevice = ClientDevice & { _source: DeviceSource };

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

/** Apply keyword + brand + category filter to a list of tagged devices */
const matchesFilters = (
    device: TaggedDevice,
    keyword: string,
    brand: string | undefined,
    category: string | undefined,
): boolean => {
    // Keyword filter
    if (keyword) {
        const searchTerms = keyword.toLowerCase().trim().split(/\s+/).filter(t => t.length > 0);
        const displayValues = device.display
            ? Object.entries(device.display).flatMap(([k, v]) => [
                  String(k || '').toLowerCase(),
                  String(v || '').toLowerCase(),
              ])
            : [];

        const searchableFields = [
            device.name?.toLowerCase() || '',
            device.brand?.toLowerCase() || '',
            device.category?.toLowerCase() || '',
            device.service_status?.toLowerCase() || '',
            ...displayValues,
        ];

        const matched = searchTerms.every(term =>
            searchableFields.some(field => field.includes(term)),
        );
        if (!matched) return false;
    }

    // Brand filter
    if (brand) {
        const b = brand.toLowerCase();
        const deviceBrand =
            device.brand?.toLowerCase() ||
            String(device.display?.Brand || '').toLowerCase();
        if (deviceBrand !== b) return false;
    }

    // Category filter
    if (category) {
        const c = category.toLowerCase();
        const deviceCategory =
            device.category?.toLowerCase() ||
            String(device.display?.Category || '').toLowerCase();
        if (deviceCategory !== c) return false;
    }

    return true;
};

const ClientSearchPage: React.FC = () => {
    const [loading, setLoading] = useState(false);
    // All devices from both sources, tagged
    const [allDevices, setAllDevices] = useState<TaggedDevice[]>([]);
    // Counts per source (total, before filtering)
    const [sourceCounts, setSourceCounts] = useState({ srl: 0, cmp: 0 });

    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(12);
    const [searchParams, setSearchParams] = useSearchParams();
    const [filters, setFilters] = useState({
        keyword: searchParams.get('q') || '',
        brand: undefined as string | undefined,
        category: undefined as string | undefined,
    });

    const navigate = useNavigate();
    const { t } = useTranslation();
    const { confirm } = useConfirmPopup();
    const { notify, contextHolder } = useNotify();
    const [layout, setLayout] = useLayoutPreference('client-search-layout', 'grid-3');
    const screens = useBreakpoints();
    const isMobile = !screens.md;

    // Options for Selects
    const [options, setOptions] = useState({
        brands: [] as BrandOption[],
        categories: [] as CategoryOption[],
    });
    const [brandsLoading, setBrandsLoading] = useState(false);
    const [categoriesLoading, setCategoriesLoading] = useState(false);

    /** Fetch both SRL and CMP devices in parallel */
    const fetchDevices = useCallback(async () => {
        try {
            setLoading(true);
            const params: Record<string, any> = { limit: 10000 };

            const [srlRes, cmpRes] = await Promise.allSettled([
                axiosClient.get<ApiResponse<ClientDevice[]>>('/srl/devices', { params }),
                axiosClient.get<ApiResponse<ClientDevice[]>>('/cmp/devices', { params }),
            ]);

            const srlDevices: TaggedDevice[] =
                srlRes.status === 'fulfilled'
                    ? ((srlRes.value as unknown as ApiResponse<ClientDevice[]>).data || []).map(
                          d => ({ ...d, _source: 'srl' as DeviceSource }),
                      )
                    : [];

            const cmpDevices: TaggedDevice[] =
                cmpRes.status === 'fulfilled'
                    ? ((cmpRes.value as unknown as ApiResponse<ClientDevice[]>).data || []).map(
                          d => ({ ...d, _source: 'cmp' as DeviceSource }),
                      )
                    : [];

            setSourceCounts({ srl: srlDevices.length, cmp: cmpDevices.length });
            // SRL first so customer-owned devices appear before catalog
            setAllDevices([...srlDevices, ...cmpDevices]);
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
                axiosClient.get<ApiResponse<CategoryOption[]>>('/categories'),
            ]);
            setOptions(prev => ({
                ...prev,
                brands: ((brandsResponse as unknown as ApiResponse<BrandOption[]>).data || []).filter(
                    b => b.is_active,
                ),
                categories: (
                    (categoriesResponse as unknown as ApiResponse<CategoryOption[]>).data || []
                ).filter(c => c.is_active),
            }));
        } catch {
            notify('error', t('common.error'), t('client.search.fetch_brands_categories_error'));
        } finally {
            setBrandsLoading(false);
            setCategoriesLoading(false);
        }
    }, [notify, t]);

    const handleClearFilters = () => {
        setFilters({ keyword: '', brand: undefined, category: undefined });
        setSearchParams({});
    };

    useEffect(() => {
        fetchDevices();
        fetchBrandsAndCategories();
    }, [fetchDevices, fetchBrandsAndCategories]);

    /** Filtered results (memo, no separate state needed) */
    const filteredDevices = useMemo<TaggedDevice[]>(() => {
        const result = allDevices.filter(d =>
            matchesFilters(d, filters.keyword, filters.brand, filters.category),
        );
        return result;
    }, [allDevices, filters]);

    // Reset page on filter change
    useEffect(() => {
        setCurrentPage(1);
    }, [filters]);

    /** Breakdown of filtered results per source */
    const filteredCounts = useMemo(
        () => ({
            srl: filteredDevices.filter(d => d._source === 'srl').length,
            cmp: filteredDevices.filter(d => d._source === 'cmp').length,
        }),
        [filteredDevices],
    );

    const paginatedDevices = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return filteredDevices.slice(start, start + pageSize);
    }, [currentPage, pageSize, filteredDevices]);

    const getDeviceRoute = (device: TaggedDevice) =>
        device._source === 'cmp'
            ? `/client/cmp-products/${device._id}`
            : `/client/products/${device._id}`;

    const hasActiveFilters =
        !!filters.keyword || !!filters.brand || !!filters.category;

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
                        <div className="client-search-results-title-row">
                            <h3 className="client-search-results-title">
                                {hasActiveFilters
                                    ? t('client.search.results_count', { count: filteredDevices.length })
                                    : t('client.search.results_count', {
                                          count: sourceCounts.srl + sourceCounts.cmp,
                                      })}
                            </h3>
                            {/* Source breakdown chips */}
                            {!loading && (sourceCounts.srl > 0 || sourceCounts.cmp > 0) && (
                                <div className="client-search-source-breakdown">
                                    {filteredCounts.srl > 0 && (
                                        <span className="client-search-source-chip client-search-source-chip--srl">
                                            {filteredCounts.srl} SRL
                                        </span>
                                    )}
                                    {filteredCounts.cmp > 0 && (
                                        <span className="client-search-source-chip client-search-source-chip--cmp">
                                            {filteredCounts.cmp} CMP
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>
                        {/* Layout switcher */}
                        {!isMobile && (
                            <LayoutSwitcher
                                value={layout}
                                onChange={setLayout}
                                modes={['grid-2', 'grid-3', 'grid-4', 'list']}
                            />
                        )}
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
                            {/* ── Grid layouts ──────────────────────────────────── */}
                            {layout !== 'list' ? (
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
                                        const primaryImage =
                                            images.length > 0 ? images[0] : '/images/customer-logo.png';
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
                                                        <HighlightText text={device.name} query={filters.keyword} />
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
                            ) : (
                                /* ── List layout ─────────────────────────────────── */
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
                                        const primaryImage =
                                            images.length > 0 ? images[0] : '/images/customer-logo.png';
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
                                                <div className="client-search-list-row-body">
                                                    <span className="client-search-list-row-name">
                                                        <HighlightText text={device.name} query={filters.keyword} />
                                                    </span>
                                                    <div className="client-search-list-row-meta">
                                                        {device.brand && <Tag tone="blue">{device.brand}</Tag>}
                                                        {device.category && <Tag tone="green">{device.category}</Tag>}
                                                        <span className={`client-search-source-chip client-search-source-chip--${device._source}`}>
                                                            {device._source.toUpperCase()}
                                                        </span>
                                                    </div>
                                                </div>
                                                <svg className="client-search-list-row-arrow" width="16" height="16" viewBox="0 0 16 16" fill="none">
                                                    <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                                                </svg>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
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
