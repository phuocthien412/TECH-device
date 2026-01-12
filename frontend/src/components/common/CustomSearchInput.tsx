import React from 'react';
import { Search } from 'lucide-react';

interface CustomSearchInputProps {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    style?: React.CSSProperties;
    className?: string;
}

const CustomSearchInput: React.FC<CustomSearchInputProps> = ({
    value,
    onChange,
    placeholder,
    style,
    className
}) => {
    return (
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', ...style }} className={className}>
            <input
                type="text"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                style={{
                    width: '100%',
                    padding: '8px 12px 8px 36px',
                    borderRadius: '6px',
                    border: '1px solid #d9d9d9',
                    fontSize: '14px',
                    outline: 'none',
                    transition: 'border-color 0.2s'
                }}
                onFocus={(e) => e.target.style.borderColor = '#1890ff'}
                onBlur={(e) => e.target.style.borderColor = '#d9d9d9'}
            />
            <Search
                size={16}
                style={{
                    position: 'absolute',
                    left: '10px',
                    color: '#bfbfbf',
                    pointerEvents: 'none'
                }}
            />
        </div>
    );
};

export default CustomSearchInput;
