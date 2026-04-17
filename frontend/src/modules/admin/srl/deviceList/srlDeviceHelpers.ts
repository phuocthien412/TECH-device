import { useEffect, useState } from 'react';
import type { Device } from '../../../../types/device';
import { detectBrandFromModel, detectCategoryFromModel, KEY_ALIASES } from '../../../../utils/analyticsConstants';

export type NamedOptionEntity = {
    name?: string;
};

export type Breakpoints = {
    sm: boolean;
    md: boolean;
};

export const toUniqueSortedStrings = (values: Array<string | undefined | null>): string[] => {
    return Array.from(
        new Set(values.map((value) => (String(value ?? '')).trim()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));
};

export const hasSelectedFilters = (filters: Record<string, string[]>): boolean => {
    return Object.values(filters).some((values) => values?.length > 0);
};

export const useBreakpoints = (): Breakpoints => {
    const [state, setState] = useState<Breakpoints>({
        sm: false,
        md: false,
    });

    useEffect(() => {
        const smQuery = window.matchMedia('(min-width: 576px)');
        const mdQuery = window.matchMedia('(min-width: 768px)');

        const update = () => {
            setState({
                sm: smQuery.matches,
                md: mdQuery.matches,
            });
        };

        update();

        smQuery.addEventListener?.('change', update);
        mdQuery.addEventListener?.('change', update);

        return () => {
            smQuery.removeEventListener?.('change', update);
            mdQuery.removeEventListener?.('change', update);
        };
    }, []);

    return state;
};

export const getImageUrl = (fileBaseUrl: string | undefined, path?: string): string => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${fileBaseUrl ?? ''}${path}`;
};

export const getSpecValue = (record: Device, key: string): string => {
    // 1. Exact match
    const rawValue = record.display?.[key];
    
    // 2. Try aliases if not found and key is known (brand, category, customer, model)
    if ((rawValue === null || rawValue === undefined || rawValue === '') && key) {
        const lowerKey = key.toLowerCase();
        let aliasList: string[] = [];
        
        if (lowerKey === 'brand') aliasList = KEY_ALIASES.brand;
        else if (lowerKey === 'category') aliasList = KEY_ALIASES.category;
        else if (lowerKey === 'customer') aliasList = KEY_ALIASES.customer;
        else if (lowerKey === 'model') aliasList = KEY_ALIASES.model;

        if (aliasList.length > 0) {
            for (const alias of aliasList) {
                const aliasValue = record.display?.[alias];
                if (aliasValue !== null && aliasValue !== undefined && aliasValue !== '') {
                    return String(aliasValue);
                }
            }
        }
    }

    if (rawValue === null || rawValue === undefined) return '';
    if (typeof rawValue === 'string') return rawValue;
    if (typeof rawValue === 'number') return String(rawValue);
    if (Array.isArray(rawValue)) return rawValue.join(', ');
    return String(rawValue);
};

export const parseDateSafe = (value: string): Date | null => {
    if (!value) return null;
    const iso = new Date(value);
    if (!Number.isNaN(iso.getTime())) return iso;

    const parts = value.split(/[/-]/).map((p) => Number(p));
    if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
        const [a, b, c] = parts;
        const day = a > 12 ? a : b;
        const month = a > 12 ? b : a;
        const year = c;
        const parsed = new Date(Date.UTC(year, month - 1, day));
        if (!Number.isNaN(parsed.getTime())) return parsed;
    }

    return null;
};

export const getDaysRemaining = (endDateValue: string): number | null => {
    if (!endDateValue) return null;
    const end = parseDateSafe(endDateValue);
    if (!end) return null;
    const today = new Date();
    const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    const diffMs = end.getTime() - todayUTC;
    return Math.floor(diffMs / (1000 * 60 * 60 * 24));
};

export const getDeviceBrand = (record: Device): string => {
    // 1. Try explicit fields (including aliases via getSpecValue)
    const rawBrand = (record.brand || getSpecValue(record, 'Brand') || '').trim();
    if (rawBrand) {
        return (detectBrandFromModel(rawBrand) || rawBrand).trim();
    }

    // 2. Fallback: detect from name
    return detectBrandFromModel(record.name) || '';
};

export const getDeviceCategory = (record: Device): string => {
    // 1. Try explicit fields (including aliases via getSpecValue)
    const rawCategory = (record.category || getSpecValue(record, 'Category') || getSpecValue(record, 'Product Type') || '').trim();
    if (rawCategory) {
        return rawCategory;
    }

    // 2. Fallback: detect from name
    return detectCategoryFromModel(record.name) || '';
};
