import React from 'react';
import { Search, X } from 'lucide-react';
import '../../styles/common/input/search-action-input.css';

export interface SearchActionInputProps {
    value: string;
    placeholder?: string;
    onChange: (value: string) => void;
    onSearch: (value: string) => void;
    onClear?: () => void;
    className?: string;
    inputClassName?: string;
    disabled?: boolean;
    size?: 'small' | 'medium';
}

const SearchActionInput: React.FC<SearchActionInputProps> = ({
    value,
    placeholder,
    onChange,
    onSearch,
    onClear,
    className,
    inputClassName,
    disabled = false,
    size = 'medium',
}) => {
    const handleClear = () => {
        if (onClear) {
            onClear();
            return;
        }
        onChange('');
    };

    return (
        <div className={`common-search-action common-search-action-${size} ${className || ''}`.trim()}>
            <input
                className={`common-search-action-input ${inputClassName || ''}`.trim()}
                value={value}
                placeholder={placeholder}
                onChange={(event) => onChange(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                        onSearch(value);
                    }
                }}
                disabled={disabled}
            />
            {!!value && (
                <button
                    type="button"
                    className="common-search-action-clear"
                    onClick={handleClear}
                    disabled={disabled}
                    aria-label="Clear search"
                >
                    <X size={14} />
                </button>
            )}
            <button
                type="button"
                className="common-search-action-btn"
                onClick={() => onSearch(value)}
                disabled={disabled}
                aria-label="Search"
            >
                <Search size={16} />
            </button>
        </div>
    );
};

export default SearchActionInput;
