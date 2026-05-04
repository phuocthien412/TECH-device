// Common utility functions and constants
import { KEY_ALIASES } from './analyticsConstants';
export const RESPONSIVE_BREAKPOINTS = {
    xs: 480,
    sm: 576,
    md: 768,
    lg: 992,
    xl: 1200,
    xxl: 1600,
};

export const COMMON_COLORS = {
    success: '#52c41a',
    error: '#ff4d4f',
    warning: '#faad14',
    info: '#1890ff',
    primary: '#1890ff',
};

export const TAG_COLORS = {
    active: 'green',
    inactive: 'red',
    blue: 'blue',
    green: 'green',
    purple: 'purple',
    orange: 'orange',
    cyan: 'cyan',
    magenta: 'magenta',
    default: 'default',
};

// Truncate text helper
export const truncateText = (text: string, maxLength: number): string => {
    if (!text || text.length <= maxLength) return text;
    return `${text.substring(0, maxLength)}...`;
};

// Format date helper
export const formatDate = (date: string | Date | undefined, locale: string = 'en-US'): string => {
    if (!date) return '-';
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return dateObj.toLocaleDateString(locale);
};

export const formatDateTime = (date: string | Date | undefined, locale: string = 'en-US'): string => {
    if (!date) return '-';
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return dateObj.toLocaleString(locale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

// Extract ID suffix for display (last 6 chars)
export const getDisplayId = (id: string): string => {
    if (!id || id.length <= 6) return id;
    return id.substring(id.length - 6);
};

// Check if value is empty
export const isEmpty = (value: unknown): boolean => {
    if (value === null || value === undefined) return true;
    if (typeof value === 'string') return value.trim() === '';
    if (Array.isArray(value)) return value.length === 0;
    if (typeof value === 'object') return Object.keys(value).length === 0;
    return false;
};

// Safely extract a value from the dynamic 'display' object of a device/record
export const getSpecValue = (record: { display?: Record<string, unknown> } | null | undefined, key: string): string => {
    const display = record?.display;
    if (!display) return '';
    const val = display[key];
    if (val === null || val === undefined) return '';
    if (typeof val === 'string') return val.trim();
    if (typeof val === 'number') return String(val);
    if (Array.isArray(val)) return val.join(', ');
    if (typeof val === 'object') return JSON.stringify(val);
    return String(val);
};

/**
 * Get customer name using multiple fallback fields:
 * End User (and aliases) -> Deal Name -> SI
 */
export const getCustomerName = (record: { display?: Record<string, unknown> } | null | undefined): string => {
    if (!record?.display) return '';

    // 1. Try common Customer aliases (End User, customer_name, etc.)
    const customerAliases = KEY_ALIASES.customer || [];
    for (const key of customerAliases) {
        const val = getSpecValue(record, key);
        if (val) return val;
    }

    // 2. Try Deal Name
    const dealName = getSpecValue(record, 'Deal Name');
    if (dealName) return dealName;

    // 3. Try SI
    const si = getSpecValue(record, 'SI');
    if (si) return si;

    return '';
};
