// src/modules/cmp/components/BrandSelect.tsx
import React, { useEffect, useState } from 'react';
import { Select } from 'antd';
import axiosClient from '../../../api/axiosClient';

interface BrandSelectProps {
    value?: string;
    onChange?: (value: string) => void;
    placeholder?: string;
    style?: React.CSSProperties;
}

const BrandSelect: React.FC<BrandSelectProps> = ({ value, onChange, placeholder = "Select Brand", style }) => {
    const [brands, setBrands] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchBrands();
    }, []);

    const fetchBrands = async () => {
        setLoading(true);
        try {
            const response = await axiosClient.get('/brands', { params: { is_active: true } });
            // @ts-ignore - API wraps payload under data
            const brandData = response.data?.data || response.data || [];
            setBrands(brandData.filter((b: any) => b.is_active !== false));
        } catch (error) {
            console.error('Failed to fetch brands');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Select
            style={style}
            placeholder={placeholder}
            value={value}
            onChange={onChange}
            loading={loading}
            showSearch
            optionFilterProp="children"
            filterOption={(input, option) =>
                (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
            }
            options={brands.map((b) => ({ label: b.name, value: b.name }))} // Assuming we save Brand Name, not ID, based on DeviceList
        />
    );
};

export default BrandSelect;
