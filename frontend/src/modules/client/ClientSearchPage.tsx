import React, { useState, useEffect, useMemo } from 'react';
import { Search, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSrlAllDevices } from '../../hooks/useSrlDevices';
import { useCmpAllDevices } from '../../hooks/useCmpDevices';
import { useBrands } from '../../hooks/useBrands';
import { useCategories } from '../../hooks/useCategories';
import type { Brand } from '../../types/brand';
import type { Category } from '../../types/category';
import '../../styles/client/search/client-search.css';
import type { BrandOption, CategoryOption, ClientDevice } from '../../types/client';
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
import ClientSearchGrid from './components/ClientSearchGrid';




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

    const { t } = useTranslation();
    const { confirm } = useConfirmPopup();
    const { contextHolder } = useNotify();
    const [layout, setLayout] = useLayoutPreference('client-search-layout', 'grid-3');
    const screens = useBreakpoints();
    const isMobile = !screens.md;

    const { data: srlDevicesResult = [], isLoading: isSrlLoading } = useSrlAllDevices();
    const { data: cmpDevicesResult = [], isLoading: isCmpLoading } = useCmpAllDevices();
    const { data: brandsResult = [], isLoading: isBrandsLoading } = useBrands();
    const { data: categoriesResult = [], isLoading: isCategoriesLoading } = useCategories();

    const loading = isSrlLoading || isCmpLoading;
    const brandsLoading = isBrandsLoading;
    const categoriesLoading = isCategoriesLoading;

    const options = useMemo(() => ({
        brands: brandsResult.filter((b: Brand) => b.is_active) as BrandOption[],
        categories: categoriesResult.filter((c: Category) => c.is_active) as CategoryOption[],
    }), [brandsResult, categoriesResult]);

    useEffect(() => {
        const srlTagged = srlDevicesResult.map(d => ({ ...d, _source: 'srl' as DeviceSource }));
        const cmpTagged = cmpDevicesResult.map(d => ({ ...d, _source: 'cmp' as DeviceSource }));
        setAllDevices([...srlTagged, ...cmpTagged] as TaggedDevice[]);
        setSourceCounts({ srl: srlTagged.length, cmp: cmpTagged.length });
    }, [srlDevicesResult, cmpDevicesResult]);

    const handleClearFilters = () => {
        setFilters({ keyword: '', brand: undefined, category: undefined });
        setSearchParams({});
    };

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
                            <ClientSearchGrid
                                paginatedDevices={paginatedDevices}
                                layout={layout}
                                keyword={filters.keyword}
                                getDeviceRoute={getDeviceRoute}
                            />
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
