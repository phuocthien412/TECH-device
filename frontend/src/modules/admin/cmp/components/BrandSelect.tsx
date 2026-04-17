// src/modules/cmp/components/BrandSelect.tsx
import React from 'react';
import Select from '../../../../components/ui/Select';
import { useBrands } from '../../../../hooks/useBrands';

interface BrandSelectProps {
    value?: string;
    onChange?: (value: string) => void;
    placeholder?: string;
    style?: React.CSSProperties;
    className?: string;
}

const BrandSelect: React.FC<BrandSelectProps> = ({ value, onChange, placeholder = "Select Brand", style, className }) => {
    const { data: brands, isLoading } = useBrands();
    
    // Default format expected by Select: { label: string, value: string }
    // Ensure data is mapped properly
    const options = React.useMemo(() => {
        if (!brands) return [];
        return brands
            .filter((b: any) => b.is_active !== false)
            .map((b: any) => ({ label: b.name, value: b.name }));
    }, [brands]);

    return (
        <Select
            style={style}
            className={className}
            placeholder={placeholder}
            value={value}
            onChange={onChange}
            loading={isLoading}
            showSearch
            allowClear
            options={options}
        />
    );
};

export default BrandSelect;
