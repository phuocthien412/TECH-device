// src/modules/cmp/components/CategorySelect.tsx
import React from 'react';
import Select from '../../../../components/ui/Select';
import { useCategories } from '../../../../hooks/useCategories';
import type { Category } from '../../../../types/category';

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
    const { data: categories, isLoading } = useCategories();

    const options = React.useMemo(() => {
        if (!categories) return [];
        const activeCategories = categories.filter((c: Category) => c.is_active !== false);

        const catMap = new Map<string, Category>();
        activeCategories.forEach((c: Category) => catMap.set(c._id, c));

        const getPath = (cat: Category): string => {
            if (!cat.parent_id || !catMap.has(cat.parent_id)) {
                return cat.name;
            }
            const parent = catMap.get(cat.parent_id);
            return `${getPath(parent!)} / ${cat.name}`;
        };

        return activeCategories.map((c: Category) => ({
            label: getPath(c),
            value: c.name
        })).sort((a, b) => a.label.localeCompare(b.label));
    }, [categories]);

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
            size={size}
            bordered={bordered}
        />
    );
};

export default CategorySelect;
