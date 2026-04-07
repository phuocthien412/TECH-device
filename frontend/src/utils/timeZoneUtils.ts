/**
 * Timezone utility functions for formatting timestamps across the application.
 * 
 * Handles conversion from UTC/ISO timestamps to localized display format.
 * Uses Vietnam timezone (Asia/Ho_Chi_Minh, UTC+7) by default.
 * 
 * Backend Context:
 * - Backend uses `EXPIRY_EMAIL_TIMEZONE` setting (defaults to "Asia/Bangkok")
 * - Backend has `_get_business_timezone()` and `_to_business_now()` utilities in expiry_email_service.py
 * - All datetime values returned from API are in ISO8601 format
 * 
 * Frontend Strategy:
 * - Parse ISO timestamps (with optional 'Z' suffix for UTC)
 * - Convert to Vietnam timezone for display
 * - Maintain readable format: dd/MM/yyyy HH:mm:ss
 */

const DEFAULT_TIMEZONE = 'Asia/Ho_Chi_Minh';
const DEFAULT_LOCALE = 'vi-VN';

interface DateTimeFormatOptions {
  timezone?: string;
  locale?: string;
  includeTime?: boolean;
  includeSeconds?: boolean;
}

/**
 * Robustly parses ISO timestamp string, handling missing 'Z' suffix.
 * PyMongo/FastAPI returns naive UTC datetimes without 'Z', causing JS to treat them as local time.
 * 
 * @param value - ISO timestamp string (with or without 'Z' suffix)
 * @returns Parsed Date object in UTC
 */
export const parseISOTimestamp = (value?: string): Date | null => {
  if (!value) return null;
  try {
    const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
    const normalized = hasZone ? value : `${value}Z`;
    const parsed = new Date(normalized);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  } catch {
    return null;
  }
};

/**
 * Formats a timestamp to localized string in specified timezone.
 * Default: Vietnam timezone (Asia/Ho_Chi_Minh)
 * 
 * @param value - ISO timestamp string or Date object
 * @param options - Formatting options
 * @returns Formatted datetime string
 * 
 * @example
 * formatToTimezone('2026-04-07T10:30:45Z')
 * // Returns: "07/04/2026 17:30:45" (Vietnam time)
 * 
 * @example
 * formatToTimezone('2026-04-07T10:30:45Z', { includeSeconds: false })
 * // Returns: "07/04/2026 17:30" (Vietnam time, no seconds)
 */
export const formatToTimezone = (
  value?: string | Date,
  options: DateTimeFormatOptions = {}
): string => {
  if (!value) return '-';

  const {
    timezone = DEFAULT_TIMEZONE,
    locale = DEFAULT_LOCALE,
    includeTime = true,
    includeSeconds = true,
  } = options;

  let parsed: Date | null = null;
  if (typeof value === 'string') {
    parsed = parseISOTimestamp(value);
  } else if (value instanceof Date) {
    parsed = value;
  }

  if (!parsed) return value && typeof value === 'string' ? value : '-';

  try {
    const dateTimeFormat: Intl.DateTimeFormatOptions = {
      timeZone: timezone,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    };

    if (includeTime) {
      dateTimeFormat.hour = '2-digit';
      dateTimeFormat.minute = '2-digit';
      if (includeSeconds) {
        dateTimeFormat.second = '2-digit';
      }
    }

    return parsed.toLocaleString(locale, dateTimeFormat);
  } catch {
    return '-';
  }
};

/**
 * Alias for formatToTimezone() with default Vietnam timezone.
 * Used in displays where timezone conversion is needed.
 * 
 * @param value - ISO timestamp string or Date object
 * @param includeSeconds - Whether to include seconds in output (default: true)
 * @returns Formatted datetime string in Vietnam timezone
 * 
 * @example
 * formatToVietnamTime('2026-04-07T10:30:45Z')
 * // Returns: "07/04/2026 17:30:45"
 */
export const formatToVietnamTime = (
  value?: string | Date,
  includeSeconds = true
): string => {
  return formatToTimezone(value, {
    timezone: 'Asia/Ho_Chi_Minh',
    locale: 'vi-VN',
    includeTime: true,
    includeSeconds,
  });
};

/**
 * Formats a date-only string (no time component).
 * Useful for displaying expiry dates without time information.
 * 
 * @param value - ISO timestamp string or Date object
 * @returns Formatted date string (dd/MM/yyyy)
 * 
 * @example
 * formatDateOnly('2026-04-07T10:30:45Z')
 * // Returns: "07/04/2026"
 */
export const formatDateOnly = (value?: string | Date): string => {
  return formatToTimezone(value, {
    timezone: 'Asia/Ho_Chi_Minh',
    locale: 'vi-VN',
    includeTime: false,
  });
};

/**
 * Formats duration in seconds to human-readable format.
 * Used for cooldown displays like "1h 30m" or "45m"
 * 
 * @param seconds - Duration in seconds
 * @returns Formatted duration string
 * 
 * @example
 * formatDuration(3661)
 * // Returns: "1h 1m"
 * 
 * @example
 * formatDuration(1800)
 * // Returns: "30m"
 */
export const formatDuration = (seconds = 0): string => {
  const safe = Math.max(0, Number(seconds) || 0);
  const h = Math.floor(safe / 3600);
  const m = Math.ceil((safe % 3600) / 60);
  
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
};
