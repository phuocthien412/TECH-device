# BE vs FE: Timezone Formatting Strategy

## Question
**Nên format timestamp ở Backend (BE) hay Frontend (FE)?**

---

## Current Architecture

### Backend (Hiện tại)
- ✅ Dùng `_to_business_now()` để convert UTC → Business TZ cho **logic** (scheduling mails)
- ✅ Email templates dùng converted time cho **display** (trong email HTML/text)
- ❌ **API responses trả UTC ISO8601**: `"2026-04-07T10:30:45Z"` hoặc `"2026-04-07T10:30:45"`
- ❌ Database stores: UTC only

### Frontend (Hiện tại)
- ❌ Nhận UTC ISO timestamp từ API
- ❌ Tự format về Vietnam TZ để display
- ✅ Sử dụng `formatToVietnamTime()` utility (sau refactor)

---

## Two Approaches

### ❌ Approach 1: Format ở Backend (NOT RECOMMENDED)

**Backend does**:
```python
# In API response
response = {
    "id": "123",
    "created_at": "07/04/2026 17:30:45",  # Already formatted!
    "name": "..."
}
```

**Frontend does**:
```typescript
// Just display directly
<span>{item.created_at}</span>
```

#### Ưu điểm:
- ✅ FE code đơn giản hơn (không cần format logic)
- ✅ Không cần unit tests ở FE cho formatting

#### Nhược điểm:
- ❌ **Mất flexibility**: Nếu FE muốn format khác (time-only, date-only, etc.), phải request BE
- ❌ **Không standard**: REST API nên trả ISO8601 timestamps (JSON spec)
- ❌ **Không reusable**: Format string là one-way, không thể parse lại
- ❌ **Khó sort/filter**: FE không thể sort or filter được vì string format
- ❌ **Multiple formats**: Khi có nhiều endpoints, khó maintain consistency
- ❌ **Timezone lock-in**: Nếu sau này thay timezone, phải update BE
- ❌ **i18n khó**: Nếu support multiple languages, BE phải tuỳ biến format

**Example vấn đề**:
```python
# BE format cho Vietnamese
"created_at": "07/04/2026 17:30:45"

# User muốn English format
# → Phải ask BE: API mới cho EN? Hay dùng một param format=en?
# → Phức tạp!
```

---

### ✅ Approach 2: Format ở Frontend (RECOMMENDED)

**Backend does**:
```python
# API response returns standard ISO8601
response = {
    "id": "123",
    "created_at": "2026-04-07T17:30:45Z",  # Standard ISO!
    "name": "..."
}
```

**Frontend does**:
```typescript
import { formatToVietnamTime } from '../utils/timeZoneUtils';

// Format khi display
<span>{formatToVietnamTime(item.created_at)}</span>
// Output: "07/04/2026 17:30:45"
```

#### Ưu điểm:
- ✅ **Standard API design**: ISO8601 là industry standard cho APIs
- ✅ **Flexible**: FE có thể format nhiều cách (date-only, time-only, different TZ, etc.)
  ```typescript
  formatToVietnamTime(ts)        // "07/04/2026 17:30:45"
  formatDateOnly(ts)             // "07/04/2026"
  formatToTimezone(ts, {tz: 'UTC'})  // "10:30:45 UTC"
  ```
- ✅ **Reusable**: Timestamp có thể dùng ở nhiều lugar
  ```typescript
  // Sort theo timestamp
  data.sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
  
  // Filter (e.g., last 24h)
  const recent = data.filter(x => 
    Date.now() - new Date(x.created_at).getTime() < 24*60*60*1000
  )
  ```
- ✅ **i18n-friendly**: FE có full control
  ```typescript
  formatToVietnamTime(ts)  // Vietnamese
  formatToTimezone(ts, { locale: 'en-US' })  // English
  ```
- ✅ **Easy to test**: FE unit tests cover all formats
- ✅ **No timezone lock-in**: Change `DEFAULT_TIMEZONE` once, applies everywhere
- ✅ **Matches REST convention**: Consumers expect ISO timestamps

#### Nhược điểm:
- FE cần formatting logic (nhưng đã centralized trong `timeZoneUtils.ts`)

---

## When to Format in Backend

**Use case 1: Email HTML templates** ✅
- Email nên hiển thị local time ngay
- User không thể interact với timestamp trong email
- **Current approach**: Correct! Templates format using `_to_business_now()`

**Use case 2: Export files (Excel, PDF)** ✅
- Static files, không cần FE formatting
- **Action**: Format ở BE trước export

**Use case 3: Logs/Audit trail** ✅
- Store formatted string ở database for readability
- **Action**: Format ở BE trước store

**Use case 4: Internal backend processing** (Not exposed to FE) ✅
- E.g., cron jobs generating reports
- **Action**: Format as needed, don't matter to FE

---

## Best Practice Architecture

```
┌─────────────────────────────────────────┐
│ Backend (Python/FastAPI)                │
├─────────────────────────────────────────┤
│ Database: Always UTC, no formatting     │
│                                         │
│ Business Logic:                         │
│  • Use _to_business_now() for logic     │
│  • Timezone-aware calculations         │
│                                         │
│ Email Templates:                        │
│  • Format using _to_business_now()      │
│  • Display local time in emails        │
│                                         │
│ API Response:                           │
│  • Return ISO8601 UTC ALWAYS           │
│  • Example: "2026-04-07T17:30:45Z"     │
│  • No formatting!                      │
│                                         │
│ File Export (Excel, PDF):               │
│  • Format before export                │
│  • Use _to_business_now()              │
└─────────────────────────────────────────┘
                     ↓ ISO8601 UTC
┌─────────────────────────────────────────┐
│ Frontend (React/TypeScript)             │
├─────────────────────────────────────────┤
│ Receive from API: ISO8601 UTC timestamp │
│                                         │
│ In components:                          │
│  • Parse: parseISOTimestamp()          │
│  • Format: formatToVietnamTime()       │
│  • Display: <span>{formatted}</span>   │
│                                         │
│ Utilities (src/utils/timeZoneUtils.ts):│
│  • formatToVietnamTime()               │
│  • formatDateOnly()                    │
│  • formatToTimezone()                  │
│  • formatDuration()                    │
│  • parseISOTimestamp()                 │
│                                         │
│ Store in state: Keep original ISO      │
│  • Sort/filter/transform on ISO        │
│  • Only format for display             │
└─────────────────────────────────────────┘
```

---

## Code Examples

### Example 1: Notification Timestamp

**❌ WRONG (BE formats)**
```python
# Backend
@app.get("/notifications")
def get_notifications():
    notifications = db.find()
    return [{
        "id": notif["_id"],
        "created_at": notif["created_at"].strftime("%d/%m/%Y %H:%M:%S"),
        ...
    }]
```

```typescript
// Frontend - just display
<span>{notif.created_at}</span>
```

**✅ RIGHT (FE formats)**
```python
# Backend
@app.get("/notifications")
def get_notifications():
    notifications = db.find()
    return [{
        "id": notif["_id"],
        "created_at": notif["created_at"].isoformat(),  # "2026-04-07T17:30:45Z"
        ...
    }]
```

```typescript
// Frontend - format for display
import { formatToVietnamTime } from '../utils/timeZoneUtils';

<span>{formatToVietnamTime(notif.created_at)}</span>
// Renders: "07/04/2026 17:30:45"
```

---

### Example 2: Email (Correctly formatted in BE)

```python
# Backend - CORRECT for emails
def render_expiry_email(generated_at: datetime):
    # Convert to business TZ for display
    local_time = _to_business_now(generated_at)
    
    # Format for email template
    html = template.replace(
        "{{generated_at}}", 
        local_time.strftime("%d/%m/%Y %H:%M:%S")
    )
    
    return html
```

Email trả về text, không cần ISO format - correct approach.

---

### Example 3: Export Excel (Format before export)

```python
# Backend - CORRECT for exports
async def export_devices_to_excel(devices: List[Device]):
    workbook = create_workbook()
    
    for device in devices:
        # Format datetime before putting in Excel
        export_row = {
            "Device": device.name,
            "Created": device.created_at.strftime("%d/%m/%Y"),  # BE formats
            ...
        }
        workbook.append(export_row)
    
    return FileResponse(workbook.path)
```

Export là static file, BE nên format - correct approach.

---

## Current System Assessment

| Component | Current | Assessment | Fix |
|-----------|---------|------------|-----|
| API responses | ISO8601 UTC ✅ | Correct | None needed |
| BE business logic | `_to_business_now()` ✅ | Correct | None needed |
| Email templates | Formatted by BE ✅ | Correct | None needed |
| FE timestamp display | Custom format logic 🔴 | Should centralize | → Use `timeZoneUtils` |
| FE notification display | `new Date().toLocaleString()` 🔴 | Should use utils | → Use `timeZoneUtils` |

**Conclusion**: Current architecture is ALMOST CORRECT. Just need to use centralized FE utilities instead of scattered `toLocaleString()` calls.

---

## Recommendation

### **Use Approach 2: Format in Frontend (✅ RECOMMENDED)**

1. **BE always returns ISO8601 UTC**
   - No changes needed, already doing this

2. **BE formats only for:**
   - Email templates (already doing ✅)
   - File exports (already doing ✅)  
   - Non-API contexts (logs, audit, etc.)

3. **FE centralizes formatting in `timeZoneUtils.ts`**
   - Replace 6 files of scattered `.toLocaleString()` calls
   - Use `formatToVietnamTime()` everywhere for consistency
   - Maintain in one place, easy to update timezone config

### Summary Table

| Where | What | Who | Current |
|-------|------|-----|---------|
| API response | ISO8601 UTC | BE | ✅ Correct |
| Email display | Formatted string | BE | ✅ Correct |
| File export| Formatted string | BE | ✅ Correct |
| Web UI display | Formatted string | FE | 🔴 Scattered, needs refactor |

---

## Q&A

**Q: Vậy BE không cần chỉnh gì?**
A: Đúng! BE đã đúng rồi. Chỉ cần:
- Tiếp tục return ISO8601 UTC từ API ✅
- Tiếp tục format email templates ✅
- Không cần thay đổi gì

**Q: Thế tại sao còn có `_to_business_now()` ở BE?**
A: Dùng cho 2 purposes:
1. **Email templates** - format để display
2. **Business logic** - e.g., check if "now is Monday 8 AM Vietnam time?" để schedule emails

Không dùng cho API responses.

**Q: Nếu sau này BE timezone thay đổi (Bangkok → Ho Chi Minh)?**
A: 
- **BE**: Update `EXPIRY_EMAIL_TIMEZONE` setting - emails tự update
- **FE**: Update `DEFAULT_TIMEZONE` trong `timeZoneUtils.ts` - UI tự update
- **No breaking changes** ✅

**Q: Còn sorting/filtering timestamps ở FE?**
A: Keep ISO format ở state, sort theo ISO:
```typescript
// ✅ Correct
const sorted = notifications.sort((a, b) => 
  new Date(a.created_at) - new Date(b.created_at)
);

// Display khi render
{formatToVietnamTime(notif.created_at)}
```

**Q: BE có nên thêm formatter helper?**
A: Optional. Hiện tại:
```python
# BE chỉ cần khi cần format (email, export)
local_time = _to_business_now(utc_time)
formatted = local_time.strftime("%d/%m/%Y %H:%M:%S")
```

Không cần centralize nếu dùng không nhiều. Nếu nhiều, có thể tạo:
```python
def format_to_local_time(dt: datetime) -> str:
    """Format datetime to Vietnam local time string for display."""
    local = _to_business_now(dt)
    return local.strftime("%d/%m/%Y %H:%M:%S")
```

---

## Final Architecture Decision

**CHOOSE: FE Formatting ([Approach 2](#-approach-2-format-ở-frontend-recommended))**

✅ Industry standard  
✅ Flexible & maintainable  
✅ Supports i18n  
✅ Allows sorting/filtering  
✅ Easy to test  
✅ No lock-in  

**Implementation**:
- ✅ BE: Keep returning ISO8601 UTC (no change)
- 🔄 FE: Refactor 6 files to use `timeZoneUtils` (see refactor-plan)
- ✅ BE: Keep formatting for emails & exports (no change)
