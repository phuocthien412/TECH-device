import React, { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import Input from '../ui/Input';
import Button from '../ui/Button';
import Spinner from '../ui/Spinner';
import { useConfirmPopup } from './ConfirmPopup';
import '../../styles/common/input/search-input.css';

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
    suffix?: React.ReactNode;
    variant?: 'default' | 'simple'; // New prop for simple native input style
}

type Breakpoints = {
    md: boolean;
};

const useBreakpoints = (): Breakpoints => {
    const [state, setState] = useState<Breakpoints>({ md: false });

    useEffect(() => {
        const mdQuery = window.matchMedia('(min-width: 768px)');
        const update = () => setState({ md: mdQuery.matches });
        update();
        mdQuery.addEventListener?.('change', update);
        return () => mdQuery.removeEventListener?.('change', update);
    }, []);

    return state;
};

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
    suffix,
    variant = 'default',
}) => {
    useConfirmPopup();
    const screens = useBreakpoints();
    const isMobile = !screens.md;
    const derivedSize = size || (isMobile ? 'small' : 'middle');

    const handleChange: React.ChangeEventHandler<HTMLInputElement> = (e) => {
        onChange(e.target.value);
    };

    const handleSearch = () => {
        onSearch?.(value);
    };

    const showButton = Boolean(enterButton) || typeof enterButton === 'string';
    const buttonContent =
        typeof enterButton === 'boolean' || enterButton === undefined
            ? 'Search'
            : enterButton;
    if (variant === 'simple') {
        return (
            <div 
                style={{ position: 'relative', display: 'flex', alignItems: 'center', ...style }} 
                className={className}
            >
                <input
                    type="text"
                    value={value}
                    onChange={handleChange}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                            handleSearch();
                        }
                    }}
                    placeholder={placeholder}
                    style={{
                        width: '100%',
                        padding: '10px 40px 10px 38px',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                        fontSize: '14px',
                        outline: 'none',
                        transition: 'all 0.2s ease',
                        backgroundColor: '#f8fafc'
                    }}
                    onFocus={(e) => {
                        e.target.style.borderColor = '#2563eb';
                        e.target.style.backgroundColor = '#ffffff';
                        e.target.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)';
                    }}
                    onBlur={(e) => {
                        e.target.style.borderColor = '#e2e8f0';
                        e.target.style.backgroundColor = '#f8fafc';
                        e.target.style.boxShadow = 'none';
                    }}
                />
                <Search
                    size={16}
                    style={{
                        position: 'absolute',
                        left: '12px',
                        color: '#94a3b8',
                        pointerEvents: 'none',
                        transition: 'color 0.2s ease'
                    }}
                />
                {allowClear && value && (
                    <button
                        type="button"
                        onClick={() => onChange('')}
                        style={{
                            position: 'absolute',
                            right: '10px',
                            background: '#cbd5e1',
                            border: 'none',
                            borderRadius: '50%',
                            width: '20px',
                            height: '20px',
                            cursor: 'pointer',
                            padding: '0',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#ffffff',
                            transition: 'all 0.2s ease'
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.background = '#94a3b8';
                            e.currentTarget.style.transform = 'scale(1.1)';
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.background = '#cbd5e1';
                            e.currentTarget.style.transform = 'scale(1)';
                        }}
                    >
                        <X size={12} />
                    </button>
                )}
            </div>
        );
    }

    // Default variant (original SearchInput)
    return (
        <div
            className={`search-input ${derivedSize ? `search-input-${derivedSize}` : ''} ${className || ''}`.trim()}
            style={style}
        >
            <Input
                value={value}
                placeholder={placeholder}
                onChange={handleChange}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                        handleSearch();
                    }
                }}
                prefix={<Search size={16} />}
                suffix={
                    suffix || (allowClear && value ? (
                        <button
                            type="button"
                            className="search-input-clear"
                            onClick={() => onChange('')}
                        >
                            <X size={14} />
                        </button>
                    ) : undefined)
                }
                className="search-input-control"
            />
            {loading && (
                <div className="search-input-loading">
                    <Spinner size={16} />
                </div>
            )}
            {showButton && (
                <Button
                    variant="primary"
                    size={derivedSize === 'large' ? 'large' : derivedSize === 'small' ? 'small' : 'medium'}
                    onClick={handleSearch}
                    className="search-input-button"
                >
                    {buttonContent}
                </Button>
            )}
        </div>
    );
};

export default SearchInput;
