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
    Avatar
} from 'antd';
import {
    SearchOutlined,
    ClearOutlined,
    LaptopOutlined,
    EyeOutlined
} from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import '../../styles/client-search.css';

const { Title, Text } = Typography;

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

interface Brand {
    _id: string;
    name: string;
    slug: string;
    logo?: string;
    is_active: boolean;
}

interface Category {
    _id: string;
    name: string;
    slug: string;
    parent_id?: string;
    image?: string;
    is_active: boolean;
}

interface Device {
    _id: string;
    name: string;
    brand_id?: string;
    brand?: string;
    category?: string;
    category_id?: string;
    image?: string;
    specs?: Record<string, unknown>;
    raw_data?: {
        image?: string;
        images?: string[];
        general_info?: {
            Product?: string;
            'Part Number'?: string;
            'Switch Type'?: string;
            'Network OS'?: string;
            'Routing / Switching'?: string;
            Description?: string;
            'Product Type'?: string;
            Brand?: string;
            Price?: string;
            [key: string]: unknown;
        };
        specifications?: Array<{
            category: string;
            attributes: Array<{
                key: string;
                value: string;
            }>;
        }>;
    };
}
const ClientSearchPage: React.FC = () => {
    const [loading, setLoading] = useState(false);
    const [devices, setDevices] = useState<Device[]>([]);
    const [filteredDevices, setFilteredDevices] = useState<Device[]>([]);
    const [searchParams, setSearchParams] = useSearchParams();
    const [filters, setFilters] = useState({
        keyword: '',
        brand: undefined as string | undefined,
        category: undefined as string | undefined,
        switchType: undefined as string | undefined,
        productType: undefined as string | undefined,
        specs: ''
    });
    const navigate = useNavigate();
    const { t } = useTranslation();

    // Derived options for Selects
    const [options, setOptions] = useState({
        brands: [] as Brand[],
        categories: [] as Category[],
        switchTypes: [] as string[],
        productTypes: [] as string[]
    });
    const [brandsLoading, setBrandsLoading] = useState(false);
    const [categoriesLoading, setCategoriesLoading] = useState(false);

    const fetchDevices = useCallback(async () => {
        try {
            setLoading(true);
            const response = await axiosClient.get('/cmp/devices');
            setDevices((response as { data: Device[] }).data || []);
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
                axiosClient.get('/brands'),
                axiosClient.get('/categories')
            ]);
            setOptions(prev => ({
                ...prev,
                brands: ((brandsResponse as { data: Brand[] }).data || []).filter(b => b.is_active),
                categories: ((categoriesResponse as { data: Category[] }).data || []).filter(c => c.is_active)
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

        // Enhanced Multi-field Keyword Search
        if (filters.keyword) {
            const searchTerms = filters.keyword.toLowerCase().trim().split(/\s+/).filter(term => term.length > 0);
            
            if (searchTerms.length > 0) {
                result = result.filter(device => {
                    // For each search term, check if it exists in any of the searchable fields
                    return searchTerms.every(term => {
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
                        
                        // Check if the current term exists in any field
                        return searchableFields.some(field => field.includes(term));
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

        // Switch Type Filter
        if (filters.switchType) {
            const switchType = filters.switchType.toLowerCase();
            result = result.filter(d =>
                d.raw_data?.general_info?.['Switch Type'] &&
                (d.raw_data.general_info['Switch Type'] as string).toLowerCase() === switchType
            );
        }

        // Product Type Filter
        if (filters.productType) {
            const productType = filters.productType.toLowerCase();
            result = result.filter(d =>
                d.raw_data?.general_info?.['Product Type'] &&
                (d.raw_data.general_info['Product Type'] as string).toLowerCase() === productType
            );
        }

        // Specs Filter
        if (filters.specs) {
            const specs = filters.specs.toLowerCase();
            result = result.filter(d =>
                (d.specs && Object.entries(d.specs).some(([key, value]) =>
                    key.toLowerCase().includes(specs) ||
                    (value && String(value).toLowerCase().includes(specs))
                )) ||
                (d.raw_data?.specifications && d.raw_data.specifications.some(cat =>
                    cat.attributes.some(attr =>
                        attr.key.toLowerCase().includes(specs) ||
                        attr.value.toLowerCase().includes(specs)
                    )
                ))
            );
        }

        setFilteredDevices(result);
    }, [devices, filters]);

    const handleClearFilters = () => {
        setFilters({
            keyword: '',
            brand: undefined,
            category: undefined,
            switchType: undefined,
            productType: undefined,
            specs: ''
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
        if (devices.length > 0) {
            const switchTypes = new Set<string>();
            const productTypes = new Set<string>();

            devices.forEach(d => {
                if (d.raw_data?.general_info?.['Switch Type']) switchTypes.add(d.raw_data.general_info['Switch Type'] as string);
                if (d.raw_data?.general_info?.['Product Type']) productTypes.add(d.raw_data.general_info['Product Type'] as string);
            });

            setOptions(prev => ({
                ...prev,
                switchTypes: Array.from(switchTypes).sort(),
                productTypes: Array.from(productTypes).sort()
            }));
        }
    }, [devices]);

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
                        <Col xs={24} md={12} lg={6}>
                            <Select
                                placeholder={t('client.search.switch_type_placeholder')}
                                value={filters.switchType}
                                onChange={(value) => setFilters({ ...filters, switchType: value })}
                                allowClear
                                className="client-search-select"
                                options={options.switchTypes.map(s => ({ label: s, value: s }))}
                            />
                        </Col>
                        <Col xs={24} md={12} lg={6}>
                            <Select
                                placeholder={t('client.search.product_type_placeholder')}
                                value={filters.productType}
                                onChange={(value) => setFilters({ ...filters, productType: value })}
                                allowClear
                                className="client-search-select"
                                options={options.productTypes.map(p => ({ label: p, value: p }))}
                            />
                        </Col>
                        <Col xs={24} md={24} lg={24}>
                            <Input
                                placeholder={t('client.search.specs_placeholder')}
                                value={filters.specs}
                                onChange={(e) => setFilters({ ...filters, specs: e.target.value })}
                                allowClear
                                size="middle"
                                style={{ borderRadius: '20px' }}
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
                        <Row gutter={[16, 16]} className="client-search-results-grid">
                            {filteredDevices.map(device => {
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
                                const primaryImage = images.length > 0 ? images[0] : null;

                                return (
                                    <Col xs={24} sm={12} md={8} lg={6} key={device._id}>
                                        <Card
                                            hoverable
                                            className="client-search-device-card"
                                            cover={
                                                <div className="client-search-device-card-cover">
                                                    {primaryImage ? (
                                                        <img
                                                            alt={device.name}
                                                            src={primaryImage}
                                                            className="client-search-device-card-image"
                                                        />
                                                    ) : (
                                                        <LaptopOutlined className="client-search-device-card-icon" />
                                                    )}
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
                    )}
                </Spin>
            </div>
        </div>
    );
};

export default ClientSearchPage;
