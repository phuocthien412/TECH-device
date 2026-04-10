// src/modules/cmp/components/CategorySelect.tsx
import React, { useEffect, useState } from 'react';
import Select from '../../../components/ui/Select';
import axiosClient from '../../../api/axiosClient';

interface CategorySelectProps {
    value?: string;
    onChange?: (value: string) => void;
    placeholder?: string;
    style?: React.CSSProperties;
    className?: string;
    size?: 'small' | 'medium' | 'large';
    bordered?: boolean;
}

const CategorySelect: React.FC<CategorySelectProps> = ({ value, onChange, placeholder = "Select Category", style, className = '', size = 'medium', bordered = false }) => {
    const [options, setOptions] = useState<{ label: string; value: string }[]>([]);
    const [loading, setLoading] = useState(false);
    const hasInitialized = React.useRef(false);

    useEffect(() => {
        if (hasInitialized.current) return;
        hasInitialized.current = true;
        fetchCategories();
    }, []);

    const fetchCategories = async () => {
        setLoading(true);
        try {
            const response = await axiosClient.get('/categories', { params: { is_active: true } });
            const categories = response.data?.data || response.data || [];
            const activeCategories = categories.filter((c: any) => c.is_active !== false);

            // Build Map for easy lookup
            const catMap = new Map<string, any>();
            activeCategories.forEach((c: any) => catMap.set(c._id, c));

            // Helper to get full path
            const getPath = (cat: any): string => {
                if (!cat.parent_id || !catMap.has(cat.parent_id)) {
                    return cat.name;
                }
                const parent = catMap.get(cat.parent_id);
                return `${getPath(parent)} / ${cat.name}`;
            };

            // Generate Options
            const opts = activeCategories.map((c: any) => ({
                label: getPath(c),
                value: c.name
            })).sort((a: any, b: any) => a.label.localeCompare(b.label));

            setOptions(opts);
        } catch (error) {
            console.error('Failed to fetch categories');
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
            options={options}
            size={size}
            bordered={bordered}
        />
    );
};

export default CategorySelect;
