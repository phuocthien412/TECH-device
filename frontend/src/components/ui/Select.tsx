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
    disabled = false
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

    return (
        <div 
            ref={containerRef}
            className={`ui-select-container ${className}`}
            style={style}
        >
            <div
                className={`ui-select-trigger ${isOpen ? 'is-open' : ''} ${disabled ? 'is-disabled' : ''}`}
                onClick={() => !disabled && setIsOpen(!isOpen)}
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
                <div className="ui-select-dropdown">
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
