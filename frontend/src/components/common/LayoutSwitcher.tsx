/**
 * LayoutSwitcher — Reusable segmented layout-density control
 *
 * Renders a pill-group of icon buttons. Each option shows a micro
 * grid-preview (SVG dots) so users immediately understand the density
 * they're selecting — no tooltip text needed.
 *
 * Usage:
 *   const [layout, setLayout] = useLayoutPreference('my-page-layout', 'grid-3');
 *   <LayoutSwitcher value={layout} onChange={setLayout} />
 */

import React from 'react';
import '../../styles/common/layout-switcher.css';

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export type LayoutMode =
    | 'grid-2'   // 2-column card grid (bự)
    | 'grid-3'   // 3-column card grid (default)
    | 'grid-4'   // 4-column card grid (nhỏ)
    | 'list';    // horizontal list rows

export interface LayoutOption {
    value: LayoutMode;
    label: string;
    /** SVG icon rendered inside button */
    icon: React.ReactNode;
}

interface LayoutSwitcherProps {
    value: LayoutMode;
    onChange: (mode: LayoutMode) => void;
    /** Subset of modes to surface. Defaults to all four. */
    modes?: LayoutMode[];
    className?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Micro-preview SVG icons (grid dots pattern)
// Each SVG is 16×16 and uses a dot-grid motif to show column density visually
// ─────────────────────────────────────────────────────────────────────────────

const IconGrid2: React.FC = () => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        {/* 2×2 large blocks */}
        <rect x="1" y="1" width="6" height="6" rx="1.5" fill="currentColor" opacity="0.9" />
        <rect x="9" y="1" width="6" height="6" rx="1.5" fill="currentColor" opacity="0.9" />
        <rect x="1" y="9" width="6" height="6" rx="1.5" fill="currentColor" opacity="0.45" />
        <rect x="9" y="9" width="6" height="6" rx="1.5" fill="currentColor" opacity="0.45" />
    </svg>
);

const IconGrid3: React.FC = () => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        {/* 3×2 medium blocks */}
        <rect x="1"   y="1" width="4" height="6" rx="1.2" fill="currentColor" opacity="0.9" />
        <rect x="6"   y="1" width="4" height="6" rx="1.2" fill="currentColor" opacity="0.9" />
        <rect x="11"  y="1" width="4" height="6" rx="1.2" fill="currentColor" opacity="0.9" />
        <rect x="1"   y="9" width="4" height="6" rx="1.2" fill="currentColor" opacity="0.45" />
        <rect x="6"   y="9" width="4" height="6" rx="1.2" fill="currentColor" opacity="0.45" />
        <rect x="11"  y="9" width="4" height="6" rx="1.2" fill="currentColor" opacity="0.45" />
    </svg>
);

const IconGrid4: React.FC = () => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        {/* 4×2 small blocks */}
        <rect x="1"   y="1" width="2.5" height="6" rx="0.8" fill="currentColor" opacity="0.9" />
        <rect x="4.5" y="1" width="2.5" height="6" rx="0.8" fill="currentColor" opacity="0.9" />
        <rect x="8"   y="1" width="2.5" height="6" rx="0.8" fill="currentColor" opacity="0.9" />
        <rect x="11.5" y="1" width="3" height="6" rx="0.8" fill="currentColor" opacity="0.9" />
        <rect x="1"   y="9" width="2.5" height="6" rx="0.8" fill="currentColor" opacity="0.45" />
        <rect x="4.5" y="9" width="2.5" height="6" rx="0.8" fill="currentColor" opacity="0.45" />
        <rect x="8"   y="9" width="2.5" height="6" rx="0.8" fill="currentColor" opacity="0.45" />
        <rect x="11.5" y="9" width="3" height="6" rx="0.8" fill="currentColor" opacity="0.45" />
    </svg>
);

const IconList: React.FC = () => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        {/* 3 horizontal rows */}
        <rect x="1" y="2"  width="14" height="3.5" rx="1.2" fill="currentColor" opacity="0.9" />
        <rect x="1" y="6.5" width="14" height="3" rx="1.2" fill="currentColor" opacity="0.6" />
        <rect x="1" y="10.5" width="14" height="3" rx="1.2" fill="currentColor" opacity="0.35" />
    </svg>
);

// ─────────────────────────────────────────────────────────────────────────────
// Option definitions
// ─────────────────────────────────────────────────────────────────────────────

const ALL_OPTIONS: LayoutOption[] = [
    { value: 'grid-2', label: '2 cột',   icon: <IconGrid2 /> },
    { value: 'grid-3', label: '3 cột',   icon: <IconGrid3 /> },
    { value: 'grid-4', label: '4 cột',   icon: <IconGrid4 /> },
    { value: 'list',   label: 'Danh sách', icon: <IconList /> },
];

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

const LayoutSwitcher: React.FC<LayoutSwitcherProps> = ({
    value,
    onChange,
    modes,
    className = '',
}) => {
    const options = modes
        ? ALL_OPTIONS.filter(o => modes.includes(o.value))
        : ALL_OPTIONS;

    return (
        <div
            className={`layout-switcher ${className}`}
            role="group"
            aria-label="Chọn kiểu hiển thị"
        >
            {options.map((opt) => {
                const isActive = opt.value === value;
                return (
                    <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={isActive}
                        aria-label={opt.label}
                        title={opt.label}
                        className={`layout-switcher-btn${isActive ? ' is-active' : ''}`}
                        onClick={() => onChange(opt.value)}
                    >
                        {opt.icon}
                    </button>
                );
            })}
        </div>
    );
};

export default LayoutSwitcher;

// ─────────────────────────────────────────────────────────────────────────────
// Hook: useLayoutPreference — persists layout choice to localStorage
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @param storageKey  unique key per page/section
 * @param defaultMode fallback when no saved preference
 */
export function useLayoutPreference(
    storageKey: string,
    defaultMode: LayoutMode = 'grid-3',
): [LayoutMode, (m: LayoutMode) => void] {
    const [layout, setLayout] = React.useState<LayoutMode>(() => {
        try {
            const saved = localStorage.getItem(storageKey) as LayoutMode | null;
            const valid: LayoutMode[] = ['grid-2', 'grid-3', 'grid-4', 'list'];
            return saved && valid.includes(saved) ? saved : defaultMode;
        } catch {
            return defaultMode;
        }
    });

    const setAndSave = React.useCallback(
        (mode: LayoutMode) => {
            setLayout(mode);
            try {
                localStorage.setItem(storageKey, mode);
            } catch {
                // ignore storage errors (private browsing, quota)
            }
        },
        [storageKey],
    );

    return [layout, setAndSave];
}
