import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, X } from 'lucide-react';

export interface SelectOption {
    label: string;
    value: string;
}

interface SelectProps {
    value?: string;
    onChange?: (value: string) => void;
    placeholder?: string;
    style?: React.CSSProperties;
    className?: string;
    options?: SelectOption[];
    loading?: boolean;
    showSearch?: boolean;
    allowClear?: boolean;
    disabled?: boolean;
    size?: 'small' | 'medium' | 'large';
    bordered?: boolean;
}

const Select: React.FC<SelectProps> = ({
    value,
    onChange,
    placeholder = 'Select...',
    style,
    className = '',
    options = [],
    loading = false,
    showSearch = false,
    allowClear = false,
    disabled = false,
    size = 'medium',
    bordered = false
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchText, setSearchText] = useState('');
    const containerRef = useRef<HTMLDivElement>(null);

    const selectedOption = options.find(opt => opt.value === value);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
                setSearchText('');
            }
        };

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen]);

    const filteredOptions = showSearch && searchText
        ? options.filter(opt =>
            opt.label.toLowerCase().includes(searchText.toLowerCase())
        )
        : options;

    const handleSelect = (optionValue: string) => {
        onChange?.(optionValue);
        setIsOpen(false);
        setSearchText('');
    };

    const handleClear = (e: React.MouseEvent) => {
        e.stopPropagation();
        onChange?.('');
        setSearchText('');
    };

    const heightMap: Record<'small' | 'medium' | 'large', number> = {
        small: 32,
        medium: 40,
        large: 48,
    };
    const paddingMap: Record<'small' | 'medium' | 'large', string> = {
        small: '4px 10px',
        medium: '6px 12px',
        large: '10px 14px',
    };

    return (
        <div
            ref={containerRef}
            className={`ui-select-container ${className}`}
            style={style}
        >
            <div
                className={`ui-select-trigger ${isOpen ? 'is-open' : ''} ${disabled ? 'is-disabled' : ''}`}
                onClick={() => !disabled && setIsOpen(!isOpen)}
                style={{
                    border: bordered ? '1px solid var(--border-color)' : '1px solid transparent',
                    borderRadius: 8,
                    height: heightMap[size], // Use height instead of minHeight for strict sizing
                    padding: paddingMap[size],
                    boxSizing: 'border-box',
                    display: 'flex',
                    alignItems: 'center',
                    color: 'var(--text-primary)',
                    background: 'var(--bg-surface)'
                }}
            >
                {showSearch && isOpen ? (
                    <input
                        type="text"
                        className="ui-select-search"
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        placeholder={placeholder}
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                    />
                ) : (
                    <span className={`ui-select-value ${!selectedOption ? 'is-placeholder' : ''}`}>
                        {loading ? 'Loading...' : (selectedOption?.label || placeholder)}
                    </span>
                )}
                <div className="ui-select-suffix">
                    {allowClear && value && !disabled && (
                        <X
                            size={14}
                            className="ui-select-clear"
                            onClick={handleClear}
                        />
                    )}
                    <ChevronDown
                        size={16}
                        className={`ui-select-arrow ${isOpen ? 'is-open' : ''}`}
                    />
                </div>
            </div>

            {isOpen && !disabled && (
                <div className="ui-select-dropdown" style={{ border: '1px solid #e5e7eb', borderRadius: 8 }}>
                    {filteredOptions.length === 0 ? (
                        <div className="ui-select-empty">No options</div>
                    ) : (
                        filteredOptions.map((option) => (
                            <div
                                key={option.value}
                                className={`ui-select-option ${option.value === value ? 'is-selected' : ''}`}
                                onClick={() => handleSelect(option.value)}
                            >
                                {option.label}
                            </div>
                        ))
                    )}
                </div>
            )}
        </div>
    );
};

export default Select;
