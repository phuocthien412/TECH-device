/**
 * Utility functions for date parsing and device expiry calculation.
 */

/**
 * Robustly parses a date string into a Date object.
 * Supports ISO strings and D/M/Y or Y-M-D formats.
 */
export const parseDateSafe = (value?: string): Date | null => {
    if (!value) return null;
    const iso = new Date(value);
    if (!Number.isNaN(iso.getTime())) return iso;

    // Handle fallback for common formats like 25/12/2024 or 2024-12-25
    const parts = value.split(/[/-]/).map((p) => Number(p));
    if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
        const [a, b, c] = parts;
        // Determine year/month/day based on values
        let day, month, year;
        if (a > 31) { // Y-M-D
            year = a; month = b; day = c;
        } else { // D/M/Y
            day = a; month = b; year = c;
        }
        const parsed = new Date(Date.UTC(year, month - 1, day));
        if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return null;
};

/**
 * Calculates the number of days remaining from today until the target end date.
 * Returns negative values for past dates (expired).
 */
export const getDaysRemaining = (endDateValue?: string): number | null => {
    if (!endDateValue) return null;
    const end = parseDateSafe(endDateValue);
    if (!end) return null;
    
    const today = new Date();
    // Normalize to start of day UTC
    const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    const targetUTC = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
    
    const diffMs = targetUTC - todayUTC;
    return Math.floor(diffMs / (1000 * 60 * 60 * 24));
};

export interface ExpiringMilestoneCounts {
    within30: number;
    within90: number;
    within180: number;
    expired: number;
    warningTotal: number;
}

export const createEmptyExpiringMilestones = (): ExpiringMilestoneCounts => ({
    within30: 0,
    within90: 0,
    within180: 0,
    expired: 0,
    warningTotal: 0,
});

export const getExpiringMilestoneCounts = (daysValues: Array<number | null>): ExpiringMilestoneCounts => {
    return daysValues.reduce<ExpiringMilestoneCounts>((acc, days) => {
        if (days === null) return acc;
        if (days < 0) {
            acc.expired += 1;
            return acc;
        }
        if (days <= 30) {
            acc.within30 += 1;
            acc.warningTotal += 1;
            return acc;
        }
        if (days <= 90) {
            acc.within90 += 1;
            acc.warningTotal += 1;
            return acc;
        }
        if (days <= 180) {
            acc.within180 += 1;
            acc.warningTotal += 1;
        }
        return acc;
    }, createEmptyExpiringMilestones());
};

/**
 * PyMongo returns naive UTC datetimes — FastAPI serializes them without 'Z'.
 * JavaScript then treats the string as local time instead of UTC, causing off-by-timezone display.
 * This helper forces correct UTC parsing regardless of whether 'Z' is present.
 */
export const parseUTC = (ts: string) => {
    if (!ts) return new Date();
    return new Date(ts.endsWith('Z') ? ts : ts + 'Z');
};
