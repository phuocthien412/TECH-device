import React, { useState, useEffect, useCallback } from 'react';
import {
    Card,
    Input,
    Row,
    Col,
    Button,
    Typography,
    Spin,
    Empty,
    Tag,
    Space,
    message,
    Select,
    Avatar,
    Pagination
} from 'antd';
import {
    SearchOutlined,
    ClearOutlined,
    EyeOutlined
} from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import '../../styles/client-search.css';
import type { ApiResponse, BrandOption, CategoryOption, ClientDevice } from '../../types/client';

const { Title, Text } = Typography;

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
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
            message.error(t('client.search.fetch_error'));
        } finally {
            setLoading(false);
        }
    }, [t]);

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
            message.error(t('client.search.fetch_brands_categories_error'));
        } finally {
            setBrandsLoading(false);
            setCategoriesLoading(false);
        }
    }, [t]);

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

    const paginatedDevices = filteredDevices.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    return (
        <div className="client-search-container">
            <div className="client-search-wrapper">

                <Card className="client-search-header-card">
                    <Title level={2} className="client-search-title">
                        <SearchOutlined className="client-search-title-icon" />
                        {t('client.search.title')}
                    </Title>
                    <Text type="secondary" className="client-search-subtitle">{t('client.search.subtitle')}</Text>

                    <Row gutter={[16, 16]} className="client-search-filters-row">
                        <Col xs={24} md={24} lg={24}>
                            <Input
                                placeholder={t('client.search.keyword_placeholder')}
                                prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
                                value={filters.keyword}
                                onChange={(e) => {
                                    const newKeyword = e.target.value;
                                    setFilters({ ...filters, keyword: newKeyword });
                                    // Update URL parameters when user types
                                    if (newKeyword.trim()) {
                                        setSearchParams({ q: newKeyword.trim() });
                                    } else {
                                        setSearchParams({});
                                    }
                                }}
                                allowClear
                                size="middle"
                                className="client-search-keyword-input"
                            />
                            <Text type="secondary" className="client-search-keyword-hint">
                                {t('client.search.multi_field_hint')}
                            </Text>
                        </Col>
                        <Col xs={24} md={12} lg={6}>
                            <Select
                                placeholder={t('client.search.brand_placeholder')}
                                value={filters.brand}
                                onChange={(value) => setFilters({ ...filters, brand: value })}
                                allowClear
                                loading={brandsLoading}
                                className="client-search-select"
                                options={options.brands.map(brand => ({
                                    label: (
                                        <div className="client-search-select-option">
                                            <Avatar
                                                size={24}
                                                src={brand.logo ? getImageUrl(brand.logo) : undefined}
                                                className="client-search-select-avatar"
                                            >
                                                {brand.name.substring(0, 1).toUpperCase()}
                                            </Avatar>
                                            <span>{brand.name}</span>
                                        </div>
                                    ),
                                    value: brand.name
                                }))}
                            />
                        </Col>
                        <Col xs={24} md={12} lg={6}>
                            <Select
                                placeholder={t('client.search.category_placeholder')}
                                value={filters.category}
                                onChange={(value) => setFilters({ ...filters, category: value })}
                                allowClear
                                loading={categoriesLoading}
                                className="client-search-select"
                                options={options.categories.map(category => ({
                                    label: (
                                        <div className="client-search-select-option">
                                            <Avatar
                                                size={24}
                                                src={category.image ? getImageUrl(category.image) : undefined}
                                                className="client-search-select-avatar"
                                            >
                                                {category.name.substring(0, 1).toUpperCase()}
                                            </Avatar>
                                            <span>{category.name}</span>
                                        </div>
                                    ),
                                    value: category.name
                                }))}
                            />
                        </Col>
                        <Col span={24} style={{ textAlign: 'right' }}>
                            <Button icon={<ClearOutlined />} onClick={handleClearFilters}>
                                {t('client.search.clear_filters')}
                            </Button>
                        </Col>
                    </Row>
                </Card>

                <Spin spinning={loading}>
                    <Title level={4} className="client-search-results-title">{t('client.search.results_count', { count: filteredDevices.length })}</Title>

                    {filteredDevices.length === 0 ? (
                        <Empty description={t('client.search.empty_state')} />
                    ) : (
                        <>
                            <Row gutter={[16, 16]} className="client-search-results-grid">
                                {paginatedDevices.map(device => {
                                    // Image logic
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
                                        <Col xs={24} sm={12} md={8} lg={6} key={device._id}>
                                            <Card
                                                hoverable
                                                className="client-search-device-card"
                                                cover={
                                                    <div className="client-search-device-card-cover">
                                                        <div className="client-search-device-cover-overlay" />
                                                        <img
                                                            alt={device.name}
                                                            src={primaryImage}
                                                            className="client-search-device-card-image"
                                                            onError={(e) => {
                                                                const target = e.target as HTMLImageElement;
                                                                if (target.src !== window.location.origin + "/images/customer-logo.png") {
                                                                    target.src = "/images/customer-logo.png";
                                                                }
                                                            }}
                                                        />
                                                    </div>
                                                }
                                                actions={[
                                                    <Button
                                                        type="link"
                                                        icon={<EyeOutlined />}
                                                        onClick={() => navigate(`/client/products/${device._id}`)}
                                                    >
                                                        {t('client.shared.view_details')}
                                                    </Button>
                                                ]}
                                            >
                                                <Card.Meta
                                                    title={device.name}
                                                    className="client-search-device-card-meta"
                                                    description={
                                                        <Space orientation="vertical" size={4} className="client-search-device-card-tags">
                                                            <div className="client-search-device-card-tags-row">
                                                                {device.brand && <Tag color="blue">{device.brand}</Tag>}
                                                                {device.category && <Tag color="green">{device.category}</Tag>}
                                                            </div>
                                                        </Space>
                                                    }
                                                />
                                            </Card>
                                        </Col>
                                    );
                                })}
                            </Row>
                            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 24 }}>
                                <Pagination
                                    current={currentPage}
                                    pageSize={pageSize}
                                    total={filteredDevices.length}
                                    showSizeChanger
                                    pageSizeOptions={['8', '12', '16', '24']}
                                    onChange={(page, size) => {
                                        setCurrentPage(page);
                                        setPageSize(size);
                                    }}
                                    showTotal={(total, range) => `${range[0]}-${range[1]} / ${total}`}
                                />
                            </div>
                        </>
                    )}
                </Spin>
            </div>
        </div>
    );
};

export default ClientSearchPage;
