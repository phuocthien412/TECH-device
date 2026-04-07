# Timezone Handling Architecture

## Overview

The TECH-device system requires proper timezone conversion for timestamps displayed to users in Vietnam (UTC+7). This document describes the standardized approach for handling timezones across frontend and backend.

## Design Principles

1. **All internal timestamps are UTC**: Database, APIs, and backend services use UTC
2. **Convert on display**: Only convert to local timezone when displaying to users
3. **Centralized utilities**: Reusable functions prevent duplicate logic
4. **Configuration-driven**: Backend timezone is configurable via `EXPIRY_EMAIL_TIMEZONE` setting

## Backend Implementation

### Configuration

**File**: `backend/app/core/config.py`

```python
EXPIRY_EMAIL_TIMEZONE: str = "Asia/Bangkok"  # UTC+7, defaults to Bangkok
```

Can be overridden via environment variable: `EXPIRY_EMAIL_TIMEZONE=Asia/Ho_Chi_Minh`

### Utilities

**File**: `backend/app/services/expiry_email_service.py`

#### `_get_business_timezone() -> ZoneInfo`

Returns the configured timezone for business logic. Handles invalid timezone names gracefully by falling back to "Asia/Bangkok".

```python
def _get_business_timezone() -> ZoneInfo:
    timezone_name = settings.EXPIRY_EMAIL_TIMEZONE or "Asia/Bangkok"
    try:
        return ZoneInfo(timezone_name)
    except Exception:
        logger.warning("Invalid EXPIRY_EMAIL_TIMEZONE=%s, fallback to Asia/Bangkok", timezone_name)
        return ZoneInfo("Asia/Bangkok")
```

#### `_to_business_now(now: Optional[datetime] = None) -> datetime`

Converts a UTC datetime (or current time) to the business timezone.

```python
def _to_business_now(now: Optional[datetime] = None) -> datetime:
    tz = _get_business_timezone()
    if now is None:
        return datetime.now(tz)
    if now.tzinfo is None:
        return now.replace(tzinfo=ZoneInfo("UTC")).astimezone(tz)
    return now.astimezone(tz)
```

**Usage**:
- Passed to email rendering functions for display timestamps
- Used for business logic (checking if email should be sent based on local hour/day)

### API Response Format

All datetime fields in API responses are returned as ISO8601 strings in UTC:

```json
{
  "last_sent_at": "2026-04-07T10:30:45Z",
  "created_at": "2026-04-07T09:15:30Z"
}
```

**Note**: PyMongo may return naive UTC datetimes (without 'Z' suffix) which FastAPI serializes as `"2026-04-07T10:30:45"`. The frontend must handle both formats.

### Template Rendering

**File**: `backend/app/services/expiry_email_renderer.py`

Email templates display timestamps using UTC times converted by `_to_business_now()`:

```python
def render_srl_export_email_html(
    recipient: str,
    file_name: str,
    version: str,
    row_count: int,
    generated_at: datetime,  # Already converted to business TZ by caller
) -> str:
    template = _SRL_EXPORT_TEMPLATE.read_text(encoding="utf-8")
    return (
        template
        .replace("{{generated_at}}", escape(generated_at.strftime("%Y-%m-%d %H:%M:%S")))
    )
```

## Frontend Implementation

### Timezone Utilities

**File**: `frontend/src/utils/timeZoneUtils.ts`

Provides reusable functions for timestamp parsing and formatting in Vietnam timezone.

#### `parseISOTimestamp(value?: string): Date | null`

Robustly parses ISO timestamp strings, handling missing 'Z' suffix:

```typescript
// Both formats are handled correctly:
parseISOTimestamp("2026-04-07T10:30:45Z")     // with Z
parseISOTimestamp("2026-04-07T10:30:45")      // without Z (from PyMongo)
```

#### `formatToVietnamTime(value?: string | Date, includeSeconds = true): string`

Primary function for displaying timestamps in Vietnam timezone:

```typescript
formatToVietnamTime("2026-04-07T10:30:45Z")
// Returns: "07/04/2026 17:30:45" (Vietnam time, UTC+7)

formatToVietnamTime("2026-04-07T10:30:45Z", false)
// Returns: "07/04/2026 17:30" (without seconds)
```

#### `formatToTimezone(value?: string | Date, options): string`

Generic timezone formatter with customizable options:

```typescript
interface DateTimeFormatOptions {
  timezone?: string;           // default: 'Asia/Ho_Chi_Minh'
  locale?: string;             // default: 'vi-VN'
  includeTime?: boolean;       // default: true
  includeSeconds?: boolean;    // default: true
}

// Example: format in UTC with English locale
formatToTimezone("2026-04-07T10:30:45Z", {
  timezone: "UTC",
  locale: "en-US",
  includeSeconds: false
})
// Returns: "04/07/2026 10:30" (UTC, English format)
```

#### `formatDateOnly(value?: string | Date): string`

Format date without time component:

```typescript
formatDateOnly("2026-04-07T10:30:45Z")
// Returns: "07/04/2026"
```

#### `formatDuration(seconds: number): string`

Format duration in seconds as human-readable string:

```typescript
formatDuration(3661)   // Returns: "1h 1m"
formatDuration(1800)   // Returns: "30m"
formatDuration(45)     // Returns: "1m"
```

### Usage in Components

**Example**: `frontend/src/modules/admin/email/SendMail.tsx`

```typescript
import { formatToVietnamTime, formatDuration } from '../../../utils/timeZoneUtils';

// Display last sent timestamp
<span>{formatToVietnamTime(item.last_sent_at)}</span>

// Display duration remaining
<span>{formatDuration(item.cooldown_remaining_seconds)}</span>
```

## Data Flow

```
┌─────────────────────────────────────────────────────────────┐
│ Backend (UTC)                                               │
├─────────────────────────────────────────────────────────────┤
│ • MongoDB stores all times in UTC                            │
│ • PyMongo returns naive UTC datetimes                        │
│ • FastAPI serializes to ISO8601 (with or without 'Z')       │
│ • Business logic uses _to_business_now() for scheduling     │
│ • Email templates use converted time for display            │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           │ API Response (ISO8601, UTC)
                           │ "2026-04-07T10:30:45Z"
                           │
┌──────────────────────────▼──────────────────────────────────┐
│ Frontend (Display)                                          │
├─────────────────────────────────────────────────────────────┤
│ • parseISOTimestamp() handles both formats                  │
│ • formatToVietnamTime() converts to Vietnam timezone        │
│ • Displayed as: "07/04/2026 17:30:45" (dd/MM/yyyy HH:mm:ss)│
└─────────────────────────────────────────────────────────────┘
```

## Common Pitfalls to Avoid

### ❌ Don't: Assume 'Z' suffix exists

```typescript
// Bad - fails if 'Z' is missing
const date = new Date("2026-04-07T10:30:45");  // May be treated as local time
```

### ✅ Do: Use the utility functions

```typescript
// Good - handles both formats
const date = parseISOTimestamp("2026-04-07T10:30:45");
const formatted = formatToVietnamTime(date);
```

### ❌ Don't: Use local timezone in backend

```python
# Bad - uses server's local timezone (unpredictable)
now = datetime.now()  # Could be any timezone
```

### ✅ Do: Always use UTC or converted timezone

```python
# Good - explicit UTC
now = datetime.now(timezone.utc)

# Good - converted to business timezone
now = _to_business_now()
```

### ❌ Don't: Duplicate formatting logic

```typescript
// Bad - duplicated in multiple components
const formatted = new Date(ts).toLocaleString('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  // ... more options
});
```

### ✅ Do: Use centralized utilities

```typescript
// Good - single source of truth
const formatted = formatToVietnamTime(ts);
```

## Maintenance Notes

### When to update timezone settings

1. **Business timezone changes**: Update `EXPIRY_EMAIL_TIMEZONE` in backend config
2. **Frontend timezone changes**: Update `DEFAULT_TIMEZONE` in `timeZoneUtils.ts`
3. **Date format changes**: Update format options in utility functions

### Testing timezone handling

- Test with UTC input timestamps ending in 'Z'
- Test with naive UTC timestamps (no 'Z' suffix)
- Test with invalid/malformed timestamps (should return '-')
- Verify backend emails show correct local time
- Verify frontend displays match backend timestamps

## References

- Backend: `app/services/expiry_email_service.py` - `_get_business_timezone()`, `_to_business_now()`
- Backend: `app/services/expiry_email_renderer.py` - Email template rendering
- Frontend: `src/utils/timeZoneUtils.ts` - All formatting utilities
- Frontend: `src/modules/admin/email/SendMail.tsx` - Example usage
