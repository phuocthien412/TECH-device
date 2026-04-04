export type ValueMap = Record<string, unknown>;

const isFormulaLike = (value: string): boolean => value.trim().startsWith('=');

export const normalizeText = (value?: unknown): string => {
    if (value === undefined || value === null) return '';
    const text = String(value).trim();
    if (!text || isFormulaLike(text)) return '';
    return text;
};

export const createValueGetter = (disp: ValueMap) => (keys: readonly string[]): string => {
    for (const key of keys) {
        const value = disp[key];
        if (value !== undefined && value !== null) {
            return String(value);
        }
    }
    return '';
};

export const parseDateSafe = (value?: string): Date | null => {
    if (!value) return null;
    const iso = new Date(value);
    if (!Number.isNaN(iso.getTime())) return iso;
    const parts = value.split(/[/-]/).map((part) => Number(part));
    if (parts.length === 3 && parts.every((num) => !Number.isNaN(num))) {
        const [a, b, c] = parts;
        const day = a > 12 ? a : b;
        const month = a > 12 ? b : a;
        const year = c;
        const parsed = new Date(Date.UTC(year, month - 1, day));
        if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return null;
};

export const getDaysRemaining = (endDateValue?: string): number | null => {
    if (!endDateValue) return null;
    const end = parseDateSafe(endDateValue);
    if (!end) return null;
    const today = new Date();
    const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    return Math.floor((end.getTime() - todayUTC) / (1000 * 60 * 60 * 24));
};

export const formatDate = (value?: string): string => {
    if (!value) return '';
    if (!Number.isNaN(Number(value))) {
        const serial = Number(value);
        const date = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
        if (!Number.isNaN(date.getTime())) return date.toISOString().slice(0, 10);
    }
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
    return value;
};

export const formatDateDMY = (value?: string): string => {
    if (!value) return '';
    let date: Date;
    if (!Number.isNaN(Number(value))) {
        const serial = Number(value);
        date = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
    } else {
        date = new Date(value);
    }
    if (Number.isNaN(date.getTime())) return value;
    const day = String(date.getUTCDate()).padStart(2, '0');
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const year = date.getUTCFullYear();
    return `${day}/${month}/${year}`;
};

export const getCustomerRequestNote = (disp: ValueMap): string => {
    const candidates = [
        'customer_note',
        'Customer Note',
        'request_note',
        'Request Note',
        'remarks',
        'Remarks',
        'comment',
        'Comment',
        'comments',
        'Comments',
        'notes',
        'Notes',
    ];
    for (const key of candidates) {
        const note = normalizeText(disp[key]);
        if (note) return note;
    }
    return '';
};
