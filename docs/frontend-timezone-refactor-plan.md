# Frontend Timezone Refactor Plan

## Overview
Refactor 6 files (4 critical, 2 secondary) để sử dụng centralized `timeZoneUtils` thay vì hardcoded timezone logic.

---

## 🔴 Critical Changes (WITH TIMEZONE)

### 1. AdminLayout.tsx
**Location**: `frontend/src/components/layout/AdminLayout.tsx`

**Current Issues**:
- Line 154, 176: `new Date(notif.created_at).toLocaleString()` 
  - Missing local timezone conversion
  - Doesn't handle ISO timestamp without 'Z'
- Line 346: `new Date(notif.created_at).toLocaleString(language === 'vi' ? 'vi-VN' : 'en-US')`
  - Language-dependent but no timezone specified

**Refactor**:
```typescript
// Before
time: new Date(notif.created_at).toLocaleString(),

// After
import { formatToVietnamTime } from '../../../utils/timeZoneUtils';
time: formatToVietnamTime(notif.created_at),
```

**Note**: Lines 154 & 176 use same format, Line 346 has i18n check - needs handling

---

### 2. EmailHistory.tsx
**Location**: `frontend/src/modules/admin/email/EmailHistory.tsx`

**Current Code** (lines 40-47):
```typescript
const formatTimestamp = (value?: string): string => {
  if (!value) return '-';
  try {
    return new Date(value).toLocaleString('vi-VN');
  } catch {
    return value;
  }
};
```

**Issues**:
- Doesn't parse ISO timestamp with/without 'Z' safely
- Inline function duplicates logic

**Refactor**:
```typescript
// Remove inline function
import { formatToVietnamTime } from '../../../utils/timeZoneUtils';

// Replace all formatTimestamp() calls
{formatToVietnamTime(item.created_at)}
```

---

### 3. NotificationItem.tsx
**Location**: `frontend/src/modules/admin/NotificationList/components/NotificationItem.tsx`

**Current Code** (lines 177-182):
```typescript
{new Date(item.created_at).toLocaleString(
    i18n.language === 'vi' ? 'vi-VN' : 'en-US',
    { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }
)}
```

**Issues**:
- No timezone specified despite UI showing timestamps
- Locale-dependent but not timezone-aware

**Refactor**:
```typescript
import { formatToVietnamTime } from '../../../../utils/timeZoneUtils';

// For consistent behavior, always use Vietnam timezone for consistency
{formatToVietnamTime(item.created_at, true)}

// OR if multi-language needed:
{formatToTimezone(item.created_at, {
  locale: i18n.language === 'vi' ? 'vi-VN' : 'en-US',
  timezone: 'Asia/Ho_Chi_Minh',
})}
```

---

### 4. MaintenancePage.tsx
**Location**: `frontend/src/modules/admin/MaintenancePage.tsx`

**Current Issues** (4 locations):
- Line 285: `parseUTC(config.lockdown_enabled_at).toLocaleString('vi-VN')`
- Line 465: `lastSync.toLocaleTimeString('vi-VN')`
- Line 497: `parseUTC(log.ts).toLocaleDateString('vi-VN', {...})`
- Line 500: `parseUTC(log.ts).toLocaleTimeString('vi-VN')`

Already uses `parseUTC()` but mixing with raw `.toLocaleString()` - not consistent.

**Refactor**:
```typescript
import { formatToVietnamTime, formatDateOnly } from '../../../utils/timeZoneUtils';

// Line 285: full datetime
{formatToVietnamTime(config.lockdown_enabled_at)}

// Line 465: time only (currently .toLocaleTimeString)
{formatToVietnamTime(lastSync, false)}  // false = no time, but need time-only option

// Line 497: date only
{formatDateOnly(log.ts)}

// Line 500: time only
{formatToVietnamTime(log.ts, false)} // or add formatTimeOnly()
```

**Note**: May need to add `formatTimeOnly()` utility if needed for consistency.

---

## 🟡 Secondary Changes (DATE-ONLY, NO TIMEZONE)

### 5. BrandManager.tsx
**Location**: `frontend/src/modules/cmp/BrandManager.tsx`

**Current Code** (lines 252-259):
```typescript
brand.created_at ? new Date(brand.created_at).toLocaleDateString() : '-'
brand.updated_at ? new Date(brand.updated_at).toLocaleDateString() : '-'
```

**Refactor**:
```typescript
import { formatDateOnly } from '../../../utils/commonHelpers'; // or from timeZoneUtils

brand.created_at ? formatDateOnly(brand.created_at) : '-'
brand.updated_at ? formatDateOnly(brand.updated_at) : '-'
```

---

### 6. CategoryManager.tsx
**Location**: `frontend/src/modules/cmp/CategoryManager.tsx`

**Current Code** (lines 293-299):
```typescript
record.created_at ? new Date(record.created_at).toLocaleDateString() : '-'
record.updated_at ? new Date(record.updated_at).toLocaleDateString() : '-'
```

**Refactor**:
```typescript
import { formatDateOnly } from '../../../utils/timeZoneUtils';

record.created_at ? formatDateOnly(record.created_at) : '-'
record.updated_at ? formatDateOnly(record.updated_at) : '-'
```

---

## ⚪ NO CHANGES NEEDED

### System Report (NOT datetime)
`frontend/src/modules/admin/SystemReport.tsx` - Lines 541, 546, 586, 604, 623
- All use `.toLocaleString()` on **NUMBERS**, not dates
- Example: `comparison.currentSrl.toLocaleString()` formats number as "1,234"
- **Action**: SKIP

### Data Backup (Console logging)
`frontend/src/modules/admin/DataBackup.tsx` - Line 143
- Used in console.log: `${new Date().toLocaleTimeString()}`
- **Action**: SKIP (not user-facing)

---

## Implementation Priority

| Priority | Files | Count | Impact |
|----------|-------|-------|--------|
| **HIGH** | AdminLayout, EmailHistory, NotificationItem | 3 | User-facing, all notifications |
| **MEDIUM** | MaintenancePage | 1 | Admin feature, maintenance logs |
| **LOW** | BrandManager, CategoryManager | 2 | Settings pages, low visibility |

---

## Q&A

**Q: Should we update commonHelpers.ts formatDate/formatDateTime?**
A: No. Keep them as-is. They're used for SRL device list which doesn't need timezone conversion. The new `timeZoneUtils` is the source of truth for timezone-aware formatting.

**Q: What about formatDateTime in commonHelpers?**
A: It doesn't handle timezone or ISO parsing safely. New code should use `timeZoneUtils.formatToVietnamTime()` instead.

**Q: Do we need formatTimeOnly()?**
A: Optional. If MaintenancePage needs time-only format, add it. Otherwise use `formatToVietnamTime(value, false)` and adjust to exclude date part, or create a separate utility.

**Example addition to timeZoneUtils.ts**:
```typescript
export const formatTimeOnly = (
  value?: string | Date,
  options: DateTimeFormatOptions = {}
): string => {
  return formatToTimezone(value, {
    ...options,
    includeTime: true,
  });
};
```

---

## Summary

- **Total files to refactor**: 6
- **Total refactor points**: 16
- **Estimated impact**: High (all user-facing notifications/timestamps)
- **Risk level**: Low (localized changes, well-tested utility)
