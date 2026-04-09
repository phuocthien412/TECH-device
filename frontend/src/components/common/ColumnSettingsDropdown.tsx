import React, { useState } from 'react';
import { Settings } from 'lucide-react';
import '../../styles/admin/admin-contract-overview.css';

export interface ColumnDef {
    key: string;
    title: React.ReactNode;
}

interface ColumnSettingsDropdownProps {
    columns: ColumnDef[];
    visibleColumns: Set<string>;
    onChange: (key: string, checked: boolean) => void;
    onSelectAll: () => void;
    onDeselectAll: () => void;
    label?: React.ReactNode;
    selectAllLabel?: React.ReactNode;
    deselectAllLabel?: React.ReactNode;
    triggerClassName?: string;
    title?: string;
}

const ColumnSettingsDropdown: React.FC<ColumnSettingsDropdownProps> = ({
    columns,
    visibleColumns,
    onChange,
    onSelectAll,
    onDeselectAll,
    label,
    selectAllLabel = 'Select all',
    deselectAllLabel = 'Deselect all',
    triggerClassName,
    title,
}) => {
    const [open, setOpen] = useState(false);
    const scopedColumnKeys = new Set(columns.map((col) => col.key));
    const visibleCountInScope = Array.from(visibleColumns).filter((key) => scopedColumnKeys.has(key)).length;

    return (
        <div className="admin-contract-overview-settings-wrapper">
            <button
                type="button"
                title={title}
                className={`admin-contract-overview-settings-btn ${triggerClassName ?? ''}`}
                onClick={() => setOpen(o => !o)}
            >
                <Settings size={16} />
                {label}
                <span className="admin-contract-col-count-badge">
                    {visibleCountInScope}/{columns.length}
                </span>
            </button>

            {open && (
                <>
                    <div
                        style={{ position: 'fixed', inset: 0, zIndex: 1040 }}
                        onClick={() => setOpen(false)}
                    />
                    <div className="admin-contract-dropdown admin-contract-col-dropdown">
                        <div className="admin-contract-dropdown-header">
                            <div className="admin-contract-dropdown-header-left">
                                <span className="admin-contract-dropdown-title">{label ?? 'Columns'}</span>
                                <span className="admin-contract-dropdown-count">
                                    {visibleCountInScope}/{columns.length}
                                </span>
                            </div>
                            <div className="admin-contract-dropdown-actions">
                                <button
                                    type="button"
                                    onClick={onSelectAll}
                                    className="admin-contract-dropdown-action-btn is-select"
                                >
                                    {selectAllLabel}
                                </button>
                                <span className="admin-contract-dropdown-action-sep">·</span>
                                <button
                                    type="button"
                                    onClick={onDeselectAll}
                                    className="admin-contract-dropdown-action-btn is-deselect"
                                >
                                    {deselectAllLabel}
                                </button>
                            </div>
                        </div>
                        <div className="admin-contract-dropdown-grid">
                            {columns.map(col => {
                                const isChecked = visibleColumns.has(col.key);
                                return (
                                    <label
                                        key={col.key}
                                        className={`admin-contract-dropdown-item${isChecked ? ' is-checked' : ''}`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={isChecked}
                                            onChange={(e) => onChange(col.key, e.target.checked)}
                                            style={{ display: 'none' }}
                                        />
                                        <span className="admin-contract-col-checkbox">
                                            {isChecked && (
                                                <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                                                    <path d="M1 4L3.5 6.5L9 1" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                                                </svg>
                                            )}
                                        </span>
                                        <span className="admin-contract-col-label">{col.title}</span>
                                    </label>
                                );
                            })}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default ColumnSettingsDropdown;
