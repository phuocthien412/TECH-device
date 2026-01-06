import React from 'react';
import { Input, Grid } from 'antd';
import type { SearchProps } from 'antd/es/input';

const { Search } = Input;
const { useBreakpoint } = Grid;

export interface SearchInputProps {
    value: string;
    onChange: (value: string) => void;
    onSearch?: (value: string) => void;
    placeholder?: string;
    loading?: boolean;
    style?: React.CSSProperties;
    className?: string;
    enterButton?: boolean | React.ReactNode;
    allowClear?: boolean;
    size?: 'large' | 'middle' | 'small';
    prefix?: React.ReactNode;
    suffix?: React.ReactNode;
}

const SearchInput: React.FC<SearchInputProps> = ({
    value,
    onChange,
    onSearch,
    placeholder,
    loading,
    style,
    className,
    enterButton,
    allowClear = true,
    size,
    prefix,
    suffix,
}) => {
    const screens = useBreakpoint();
    const isMobile = !screens.md;

    const handleChange: React.ChangeEventHandler<HTMLInputElement> = (e) => {
        onChange(e.target.value);
    };

    const handleSearch: SearchProps['onSearch'] = (value, _e, _info) => {
        onSearch?.(value);
    };

    return (
        <Search
            value={value}
            placeholder={placeholder}
            onChange={handleChange}
            onSearch={handleSearch}
            loading={loading}
            enterButton={enterButton}
            allowClear={allowClear}
            className={className}
            style={style}
            size={size || (isMobile ? 'small' : 'middle')}
            prefix={prefix}
            suffix={suffix}
        />
    );
};

export default SearchInput;
