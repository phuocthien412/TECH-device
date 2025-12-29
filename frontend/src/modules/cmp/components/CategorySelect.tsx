// src/modules/cmp/components/CategorySelect.tsx
import React, { useEffect, useState } from 'react';
import { Select } from 'antd';
import axiosClient from '../../../api/axiosClient';

interface CategorySelectProps {
    value?: string;
    onChange?: (value: string) => void;
    placeholder?: string;
    style?: React.CSSProperties;
}

const CategorySelect: React.FC<CategorySelectProps> = ({ value, onChange, placeholder = "Select Category", style }) => {
    const [options, setOptions] = useState<{ label: string; value: string }[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchCategories();
    }, []);

    const fetchCategories = async () => {
        setLoading(true);
        try {
            const response = await axiosClient.get('/categories', { params: { is_active: true } });
            // @ts-ignore - backend wraps data under `.data`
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
                value: c.name // We are saving the Name, not ID, based on current DeviceList implementation. 
                // Ideally should save ID, but keeping consistency with current data.
                // Wait, user asked to sync. If I save Name, it might be ambiguous if names are dupes.
                // But DeviceList uses 'category' string.
                // Let's stick to Name for now to avoid breaking existing data, but use the Path as Label.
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
            placeholder={placeholder}
            value={value}
            onChange={onChange}
            loading={loading}
            showSearch
            optionFilterProp="label"
            options={options}
        />
    );
};

export default CategorySelect;
