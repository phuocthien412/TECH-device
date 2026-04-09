import React, { useState, useRef, useEffect } from 'react';
import { Filter, ChevronDown, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '../../styles/common/filter/device-filter.css';

export interface FilterOption {
    label: string;
    value: string;
    count?: number;
}

export interface FilterGroup {
    key: string;
    label: string;
    options: FilterOption[];
    type: 'select' | 'boolean' | 'multiple' | 'input' | 'dual_input';
    inputType?: 'text' | 'number';
    placeholder?: string;
    // For dual input
    labels?: [string, string]; // e.g. ["Tx", "Rx"]
    separator?: string; // e.g. "x"
}

interface DeviceFilterProps {
    filterGroups: FilterGroup[];
    selectedFilters: Record<string, string[]>;
    onFilterChange: (key: string, values: string[]) => void;
    onClearFilters: () => void;
    className?: string;
    mobileMainOnly?: boolean;
}

const DeviceFilter: React.FC<DeviceFilterProps> = ({
    filterGroups,
    selectedFilters,
    onFilterChange,
    onClearFilters,
    className = '',
    mobileMainOnly = false,
}) => {
    const { t } = useTranslation();
    const [activePopup, setActivePopup] = useState<string | null>(null);
    const popupRef = useRef<HTMLDivElement>(null);
    const mainBtnRef = useRef<HTMLDivElement>(null);

    // Close popup when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                popupRef.current &&
                !popupRef.current.contains(event.target as Node) &&
                mainBtnRef.current &&
                !mainBtnRef.current.contains(event.target as Node)
            ) {
                setActivePopup(null);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    const handleChipClick = (group: FilterGroup) => {
        if (group.type === 'boolean') {
            const currentValues = selectedFilters[group.key] || [];
            const newValue = currentValues.length > 0 ? [] : ['true'];
            onFilterChange(group.key, newValue);
        } else {
            setActivePopup(activePopup === group.key ? null : group.key);
        }
    };

    const handleMainFilterClick = () => {
        setActivePopup(activePopup === 'create_main_filter_menu' ? null : 'create_main_filter_menu');
    }

    const handleOptionSelect = (groupKey: string, value: string, type: 'select' | 'multiple') => {
        const currentValues = selectedFilters[groupKey] || [];
        let newValues: string[];

        if (type === 'select') {
            newValues = currentValues.includes(value) ? [] : [value];
        } else {
            if (currentValues.includes(value)) {
                newValues = currentValues.filter(v => v !== value);
            } else {
                newValues = [...currentValues, value];
            }
        }
        onFilterChange(groupKey, newValues);
    };

    const handleInputChange = (groupKey: string, value: string) => {
        onFilterChange(groupKey, value ? [value] : []);
    };

    const handleDualInputChange = (groupKey: string, val1: string, val2: string, separator: string = 'x') => {
        if (!val1 && !val2) {
            onFilterChange(groupKey, []);
            return;
        }
        const v1 = val1 || '';
        const v2 = val2 || '';

        if (v1 || v2) {
            const combined = `${v1}${separator}${v2}`;
            onFilterChange(groupKey, [combined]);
        } else {
            onFilterChange(groupKey, []);
        }
    };

    const totalActiveFilters = Object.values(selectedFilters).flat().length;

    return (
        <div className={`device-filter-container ${mobileMainOnly ? 'device-filter-mobile-main-only' : ''} ${className}`.trim()}>
            <div className="device-filter-scroll-wrapper">
                {/* Main Filter Icon Button - Opens Mega Menu */}
                <div
                    className={`device-filter-main-btn ${activePopup === 'create_main_filter_menu' ? 'active' : ''}`}
                    onClick={handleMainFilterClick}
                    ref={mainBtnRef}
                >
                    <Filter size={18} />
                    <span>{t('common.filter_btn', 'Bộ lọc')}</span>
                    {totalActiveFilters > 0 && <span className="filter-badge">{totalActiveFilters}</span>}
                </div>

                {/* Filter Chips (Quick Filters) */}
                {!mobileMainOnly && filterGroups.map(group => {
                    const isActive = (selectedFilters[group.key] || []).length > 0;

                    // Label generation - always use group label as requested
                    const displayLabel = group.label;

                    return (
                        <div key={group.key} className="device-filter-group-wrapper">
                            <button
                                className={`device-filter-chip ${isActive ? 'active' : ''}`}
                                onClick={() => handleChipClick(group)}
                            >
                                {displayLabel}
                                {group.type !== 'boolean' && <ChevronDown size={14} className="ml-1" />}
                            </button>

                        </div>
                    );
                })}


                {/* Clear All Button (only visible if filters active) */}
                {totalActiveFilters > 0 && !mobileMainOnly && (
                    <button className="device-filter-clear-btn" onClick={onClearFilters}>
                        {t('common.clear_filter', 'Bỏ chọn tất cả')}
                    </button>
                )}
            </div >

            {/* Individual Filter Popup - Rendered here to avoid clipping by scroll-wrapper */}
            {filterGroups.map(group => {
                if (activePopup !== group.key) return null;
                return (
                    <div key={group.key} className="device-filter-popup" ref={popupRef}>
                        <div className="device-filter-mega-title">{group.label}</div>
                        <div className="device-filter-popup-options">
                            {group.type === 'input' ? (
                                <input
                                    type={group.inputType || 'text'}
                                    className="device-filter-input"
                                    placeholder={group.placeholder || t('common.enter_value', 'Enter value')}
                                    value={(selectedFilters[group.key] || [])[0] || ''}
                                    onChange={(e) => handleInputChange(group.key, e.target.value)}
                                    autoFocus
                                />
                            ) : group.type === 'dual_input' ? (
                                <div className="device-filter-dual-input-wrapper">
                                    {(() => {
                                        const currentVal = (selectedFilters[group.key] || [])[0] || '';
                                        const separator = group.separator || 'x';
                                        const [v1, v2] = currentVal.includes(separator)
                                            ? currentVal.split(separator)
                                            : [currentVal, '']; // Simple split

                                        return (
                                            <>
                                                <div className="input-group">
                                                    <span className="input-label">{group.labels?.[0] || 'Value 1'}</span>
                                                    <input
                                                        type={group.inputType || 'text'}
                                                        className="device-filter-input"
                                                        value={v1}
                                                        onChange={(e) => handleDualInputChange(group.key, e.target.value, v2, separator)}
                                                        autoFocus
                                                    />
                                                </div>
                                                <span className="separator">{separator}</span>
                                                <div className="input-group">
                                                    <span className="input-label">{group.labels?.[1] || 'Value 2'}</span>
                                                    <input
                                                        type={group.inputType || 'text'}
                                                        className="device-filter-input"
                                                        value={v2}
                                                        onChange={(e) => handleDualInputChange(group.key, v1, e.target.value, separator)}
                                                    />
                                                </div>
                                            </>
                                        );
                                    })()}
                                </div>
                            ) : (
                                group.options.map(option => {
                                    const isSelected = (selectedFilters[group.key] || []).includes(option.value);
                                    return (
                                        <button
                                            key={option.value}
                                            className={`device-filter-mega-chip ${isSelected ? 'selected' : ''}`}
                                            onClick={() => handleOptionSelect(group.key, option.value, group.type as any)}
                                        >
                                            {option.label}
                                        </button>
                                    );
                                })
                            )}
                        </div>
                        <div className="device-filter-popup-footer">
                            <button
                                className="device-filter-reset-btn"
                                onClick={() => setActivePopup(null)}
                            >
                                {t('common.close_btn', 'Đóng')}
                            </button>
                            <button
                                className="device-filter-apply-btn"
                                onClick={() => setActivePopup(null)}
                            >
                                {t('common.view_result', 'Xem kết quả')}
                            </button>
                        </div>
                    </div>
                );
            })}

            {/* Mega Menu Popup */}
            {
                activePopup === 'create_main_filter_menu' && (
                    <div className="device-filter-mega-menu" ref={popupRef}>
                        <div className="device-filter-mega-content">
                            {filterGroups
                                .filter(g => !['mimo', 'spatial_streams'].includes(g.key))
                                .map(group => (
                                    <div key={group.key} className="device-filter-mega-section">
                                        <div className="device-filter-mega-title">{group.label}</div>
                                        <div className="device-filter-mega-options">
                                            {group.options.map(option => {
                                                const isSelected = (selectedFilters[group.key] || []).includes(option.value);
                                                return (
                                                    <button
                                                        key={option.value}
                                                        className={`device-filter-mega-chip ${isSelected ? 'selected' : ''}`}
                                                        onClick={() => handleOptionSelect(group.key, option.value, group.type as any)}
                                                    >
                                                        {option.label}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))}
                        </div>
                        <div className="device-filter-mega-footer">
                            <button className="device-filter-reset-btn" onClick={onClearFilters}>
                                {t('common.reset', 'Thiết lập lại')}
                            </button>
                            <button className="device-filter-apply-btn" onClick={() => setActivePopup(null)}>
                                {t('common.view_result', 'Xem kết quả')}
                            </button>
                        </div>
                    </div>
                )
            }


            {/* Active Filters Summary */}
            {totalActiveFilters > 0 && !mobileMainOnly && (
                <div className="device-active-filters-row">
                    <span className="label">{t('common.filtering_by', 'Đang lọc theo')}:</span>
                    {Object.entries(selectedFilters).map(([key, values]) => {
                        if (values.length === 0) return null;
                        const group = filterGroups.find(g => g.key === key);
                        if (!group) return null;

                        return values.map(val => {
                            const option = group.options.find(o => o.value === val);
                            const label = option ? option.label : val;
                            return (
                                <div key={`${key}-${val}`} className="active-filter-tag">
                                    {group.type === 'boolean' ? group.label : `${group.label}: ${label}`}
                                    <button onClick={() => handleOptionSelect(key, val, group.type as any)}>
                                        <X size={12} />
                                    </button>
                                </div>
                            )
                        });
                    })}
                </div>
            )}
        </div >
    );
};

export default DeviceFilter;
