// src/modules/cmp/components/BrandSelect.tsx
import React, { useEffect, useState } from 'react';
import Select from '../../../components/ui/Select';
import axiosClient from '../../../api/axiosClient';

interface BrandSelectProps {
    value?: string;
    onChange?: (value: string) => void;
    placeholder?: string;
    style?: React.CSSProperties;
    className?: string;
}

const BrandSelect: React.FC<BrandSelectProps> = ({ value, onChange, placeholder = "Select Brand", style, className }) => {
    const [brands, setBrands] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const hasInitialized = React.useRef(false);

    useEffect(() => {
        if (hasInitialized.current) return;
        hasInitialized.current = true;
        fetchBrands();
    }, []);

    const fetchBrands = async () => {
        setLoading(true);
        try {
            const response = await axiosClient.get('/brands', { params: { is_active: true } }); const brandData = response.data?.data || response.data || [];
            setBrands(brandData.filter((b: any) => b.is_active !== false));
        } catch (error) {
            console.error('Failed to fetch brands', error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Select
            style={style}
            className={className}
            placeholder={placeholder}
            value={value}
            onChange={onChange}
            loading={loading}
            showSearch
            allowClear
            options={brands.map((b) => ({ label: b.name, value: b.name }))}
        />
    );
};

export default BrandSelect;
