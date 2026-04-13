# Kiến trúc Frontend

**Framework:** React 19 + Vite + TypeScript | **Styling:** TailwindCSS | **Port:** 44001

## Tổng quan Công nghệ

### Core Technologies
- **React 19**: UI framework với Concurrent Features, Suspense, Server Components support
- **Vite**: Build tool siêu nhanh (dùng esbuild), hot module replacement
- **TypeScript**: Type-safe JavaScript, compile-time error detection
- **TailwindCSS**: Utility-first CSS framework, responsive design
- **Zustand**: Minimal state management (không boilerplate như Redux)
- **Axios**: HTTP client với interceptors, retry logic
- **React Router v7**: Client-side routing, lazy loading
- **i18next**: Internationalization (EN, VI)
- **Day.js**: Xử lý ngày giờ nhẹ, thay thế moment.js

### Lợi ích kiến trúc
- **Type-safe**: Catch errors tại build time
- **Fast builds**: Vite build trong milliseconds
- **Small bundle**: Tree-shaking + code splitting giảm bundle size 90%
- **Great DX**: Hot reload, clear error messages
- **Scalable state**: Zustand store dễ test, không magic
- **SEO-friendly**: SSG/SSR possible with Astro/Next.js later

---

## Cấu trúc thư mục

```
frontend/src/
├── main.tsx                  # Entry point, React.createRoot
├── App.tsx                   # Root component, router setup
├── api/
│   ├── axiosClient.ts        # Axios instance + interceptors
│   │                         # - Auto-refresh tokens on 401
│   │                         # - Request deduplication
│   │                         # - Maintenance lockdown handling (503)
│   ├── departmentApi.ts      # API methods for departments
│   └── notificationApi.ts    # API methods for notifications
├── types/                    # TypeScript interfaces
│   ├── auth.ts               # AuthResponse, User, UserRole, Token
│   ├── device.ts             # DeviceRecord, ServiceStatus, etc
│   ├── brand.ts, category.ts, cmp.ts
│   ├── employee.ts, customer.ts, client.ts
│   ├── admin.ts              # Admin-specific types
│   └── common.ts             # ApiResponse, Pagination, etc
├── store/
│   └── useAppStore.ts        # Zustand store (global state)
│                             # - theme, language, user, permissions
│                             # - adminStats, clientStats, expiring counts
│                             # - Persisted with localStorage
├── components/
│   ├── ui/                   # Reusable UI components
│   │   ├── Button.tsx        # Styled button with variants
│   │   ├── Modal.tsx         # Dialog/Modal component
│   │   ├── Input.tsx         # Form input with validation
│   │   ├── Card.tsx          # Container component
│   │   ├── Badge.tsx         # Status/tag badges
│   │   ├── Select.tsx        # Dropdown selector
│   │   └── ... (TextField, Spinner, etc)
│   ├── auth/                 # Authentication wrappers
│   │   ├── ProtectedRoute.tsx     # Require login
│   │   ├── AdminProtectedRoute.tsx    # Require admin role
│   │   └── ManagerProtectedRoute.tsx  # Require admin or manager
│   ├── layout/               # Page layout components
│   │   ├── AdminLayout.tsx       # Layout với sidebar, header
│   │   ├── ClientLayout.tsx      # Layout khách hàng
│   │   ├── Sidebar.tsx           # Navigation menu
│   │   ├── Header.tsx            # Top bar
│   │   ├── Footer.tsx            # Bottom
│   │   └── Breadcrumb.tsx        # Breadcrumb navigation
│   ├── common/               # Shared components
│   │   ├── ConfirmPopup.tsx      # Confirmation dialog
│   │   ├── Toast.tsx             # Notification toast
│   │   ├── ImageUploader.tsx     # Image upload component
│   │   ├── SearchInput.tsx       # Search bar
│   │   ├── AppPagination.tsx     # Pagination controls
│   │   ├── EmptyData.tsx         # Empty state display
│   │   ├── HighlightText.tsx     # Highlight search terms
│   │   └── ... (others)
│   ├── chart/                # Chart components (Recharts)
│   │   ├── CustomerPieChart.tsx
│   │   ├── DeviceGrowthChart.tsx
│   │   └── ... (other charts)
│   ├── comparison/           # Comparison feature
│   │   └── SharedComparisonMatrix.tsx
│   ├── guards/               # Route guards
│   │   └── AdminRouteGuard.tsx
│   └── context/              # React Context (for shared state within subtree)
│       └── SearchContext.tsx
├── modules/                  # Feature pages (route-level components)
│   ├── admin/                # Admin dashboard pages
│   │   ├── Dashboard.tsx          # Dashboard overview
│   │   ├── UserList.tsx           # User management
│   │   ├── RolePermissions.tsx    # Permission editor
│   │   ├── NotificationList.tsx   # Notifications
│   │   ├── PromptManager.tsx      # AI prompt management
│   │   ├── SystemReport.tsx       # Analytics + export
│   │   ├── ExpiringDevices.tsx    # Warranty expiry tracking
│   │   ├── ServiceCalendar.tsx    # Service schedule
│   │   └── AdminContractOverview.tsx
│   ├── client/               # Client portal
│   │   ├── ClientDashboard.tsx
│   │   ├── ClientProductList.tsx
│   │   ├── ClientDeviceDetail.tsx
│   │   ├── ClientComparison.tsx
│   │   └── ClientContractOverview.tsx
│   ├── auth/                 # Authentication pages
│   │   ├── LoginPage.tsx
│   │   └── RegisterPage.tsx
│   ├── srl/                  # Device management
│   │   ├── deviceList/
│   │   │   └── useSrlDeviceListData.ts  # Custom hook for data
│   │   ├── DeviceList.tsx
│   │   ├── DeviceDetail.tsx
│   │   ├── DeviceEdit.tsx
│   │   └── ManualDeviceForm.tsx
│   ├── cmp/                  # Comparison module
│   │   ├── BrandManager.tsx
│   │   ├── CategoryManager.tsx
│   │   ├── ComparisonMatrix.tsx
│   │   └── ... (other CMP features)
│   └── hrm/                  # Human resources
│       ├── EmployeeList.tsx
│       └── DepartmentList.tsx
├── hooks/                    # Custom React hooks
│   ├── useNotify.ts              # Toast notification hook
│   ├── usePermissions.ts         # Check user permissions
│   ├── useAsyncInit.ts           # Initialize data on mount
│   ├── useBreakpoints.ts         # Responsive breakpoints
│   ├── useOptimizedSearch.ts     # Hybrid search (local/server)
│   ├── useCountUp.ts             # Number animation
│   ├── useStream.ts              # Server-sent events
│   └── ... (other custom hooks)
├── services/                 # Business logic services
│   ├── notificationService.ts    # Notification handling
│   └── ... (other services)
├── store/                    # State management
│   ├── useAppStore.ts            # Zustand store
│   └── useNotificationStore.ts
├── i18n/                     # Internationalization
│   ├── config.ts                 # i18next configuration
│   └── locales/
│       ├── en.json               # English translations
│       └── vi.json               # Vietnamese translations
├── utils/                    # Utility functions
│   ├── auth.ts                   # Auth helpers (clearAppCaches)
│   ├── timeZoneUtils.ts          # Timezone conversion
│   ├── dateUtils.ts              # Date formatting
│   ├── categoryHelper.ts         # Category utilities
│   ├── commonHelpers.ts          # General helpers
│   ├── filterUtils.ts            # Filter data functions
│   ├── excelParser.ts            # Parse Excel files
│   ├── excelSampleData.ts        # Sample Excel data
│   ├── smartImportConfig.ts      # Smart import configuration
│   └── validators/               # Validation functions
│       └── ... (various validators)
├── styles/                   # CSS styles (TailwindCSS + custom)
│   ├── ui-components.css
│   ├── ui-tooltip-help.css
│   ├── ui.css
│   ├── admin/
│   ├── client/
│   └── common/
├── theme/
│   └── themeConfig.ts            # Dark/light theme configuration
├── constants/                # Constant values
├── assets/                   # Static images, files
└── index.css                 # Global styles
```

---

## HTTP Client Architecture (Axios)

### Axios Instance Setup

File: `src/api/axiosClient.ts`

```typescript
const axiosClient = axios.create({
    baseURL: import.meta.env.VITE_FILE_BASE_URL + '/api/v1',
    headers: { 'Content-Type': 'application/json' },
    withCredentials: true  // BẮT BUỘC: gửi/nhận HttpOnly cookies
});
```

**withCredentials: true** → Browser tự động:
- Gửi cookies kèm request (access_token, refresh_token)
- Nhận Set-Cookie headers từ response
- Cập nhật cookies

### Request Deduplication

**Problem**: React 18 Strict Mode, multiple components mounting cùng lúc → gửi duplicate requests

**Solution**: In-memory cache của identical requests:

```typescript
const inflightRequests = new Map<string, Promise<any>>();

const originalGet = axiosClient.get.bind(axiosClient);

axiosClient.get = (url: string, config?: any) => {
    const key = `${url}?${JSON.stringify(config?.params || {})}`;
    
    if (inflightRequests.has(key)) {
        return inflightRequests.get(key);  // Return existing promise
    }

    const promise = originalGet(url, config).finally(() => {
        setTimeout(() => inflightRequests.delete(key), 100);
    });

    inflightRequests.set(key, promise);
    return promise;
};
```

**Cách hoạt động**:
1. Component A gọi: `GET /devices?page=1` → tạo request, cache key
2. Component B gọi: `GET /devices?page=1` (trong 100ms) → nhận promise same từ cache
3. Server chỉ nhận 1 request, data được share

**Benefits**:
- Giảm API traffic ~70% trong dashboards
- Giảm server load
- Giảm flicker/race conditions
- Transparent - không cần thay code

### Response Interceptor

```typescript
axiosClient.interceptors.response.use(
    (response) => response.data,  // Trả về { success, data, message, error_code }
    async (error) => {
        // 1. Nếu 503 → redirect /503 (maintenance lockdown)
        if (error.response?.status === 503) {
            window.location.href = '/503';
            return Promise.reject(error);
        }

        // 2. Bỏ qua nếu là auth routes (tránh loop)
        if (originalRequest.url.includes('/auth/')) {
            return Promise.reject(error);
        }

        // 3. Xử lý 401 (token hết hạn)
        if (error.response?.status === 401 && !originalRequest._retry) {
            const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
            
            if (!isLoggedIn) {
                window.location.href = '/login';
                return Promise.reject(error);
            }

            if (isRefreshing) {
                // Chờ refresh hiện tại hoàn thành
                return new Promise(resolve => {
                    addRefreshSubscriber(() => {
                        resolve(axiosClient(originalRequest));
                    });
                });
            }

            originalRequest._retry = true;
            isRefreshing = true;

            try {
                await axiosClient.post('/auth/refresh');
                isRefreshing = false;
                onRefreshed();  // Thông báo tất cả pending requests
                return axiosClient(originalRequest);  // Retry
            } catch (refreshError) {
                isRefreshing = false;
                refreshSubscribers = [];
                localStorage.removeItem('isLoggedIn');
                clearAppCaches();
                window.location.href = '/login';
                return Promise.reject(refreshError);
            }
        }

        return Promise.reject(error);
    }
);
```

**Singleton Refresh Pattern**:
- Khi 401 từ request A → set `isRefreshing = true`
- Request B, C, D cũng 401 → thấy `isRefreshing = true` → queue callback
- Refresh thành công → trigger tất cả queued callbacks
- Tất cả requests A, B, C, D retry với token mới cùng lúc

---

## State Management (Zustand)

### Store Structure

File: `src/store/useAppStore.ts`

```typescript
interface AppState {
    // Theme & Language
    theme: 'light' | 'dark';
    clientTheme: 'light' | 'dark';
    language: 'vi' | 'en';
    
    // User & Auth
    user: User | null;
    isAuthenticated: boolean;
    permissions: string[] | null;
    
    // Feature-specific cache
    clientStats: { srlCount, cmpCount, categories, brands, isLoaded };
    adminStats: { data, brands, categories, isLoaded, entitiesLoaded };
    expiringCount: number;
    expiringMilestones: { within30, within90, within180, expired };
    
    // Actions
    setTheme: (theme) => void;
    setLanguage: (lang) => void;
    login: (user: User) => void;
    logout: () => void;
    setClientStats: (stats) => void;
    // ... other actions
}

export const useAppStore = create<AppState>()(
    persist(
        (set) => ({
            // State + actions
        }),
        {
            name: 'app-store',
            storage: localStorage
        }
    )
);
```

### Persistence

**Zustand persist middleware** → tự động lưu state vào localStorage:
```json
{
  "state": {
    "theme": "dark",
    "language": "vi",
    "user": {...}
  },
  "version": 0
}
```

**Khi app tải lại**:
- localStorage restore → state khôi phục
- User không cần login lại (nếu token chưa hết hạn)

---

## Authentication Flow (Frontend)

### 1. Login Page

```tsx
async function handleLogin(email: string, password: string, remember_me: boolean) {
    try {
        const response = await axiosClient.post('/auth/login', {
            email, password, remember_me
        });
        
        if (response.success) {
            const { user, access_token_expires_in, refresh_token_expires_in } = response.data;
            
            useAppStore.setState({ 
                user, 
                isAuthenticated: true,
                permissions: user.permissions
            });
            
            localStorage.setItem('isLoggedIn', 'true');
            localStorage.setItem('userRole', user.role);
            localStorage.setItem('tokenExpiry', Date.now() + (access_token_expires_in * 1000));
            
            // Token sẽ auto-refresh via interceptor
            navigate('/dashboard');
        }
    } catch (error) {
        // Handle login error
    }
}
```

**Cookie setup** (Backend):
- Backend set: `Set-Cookie: access_token=<JWT>; HttpOnly; Secure; SameSite=Lax`
- Browser tự động lưu cookie
- Mỗi request tự động gửi cookie

### 2. Protected Routes

```tsx
function ProtectedRoute() {
    const { isAuthenticated, user } = useAppStore();
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        // Verify user still logged in
        axiosClient.get('/users/me')
            .then((res) => {
                if (!res.success) throw new Error('Unauthorized');
                setIsLoading(false);
            })
            .catch(() => {
                localStorage.removeItem('isLoggedIn');
                navigate('/login');
            });
    }, []);

    if (isLoading) return <Spinner />;
    if (!isAuthenticated) return <Navigate to="/login" />;
    
    return <Outlet />;
}
```

### 3. Token Refresh (Automatic)

**Scenario**: User xem dashboard > 15 phút (token hết hạn) → gọi API

```
API call được gửi
  ↓
Backend → 401 (access token expired)
  ↓
Front axios interceptor catches 401
  ↓
Check localStorage.isLoggedIn:
  - false → directly redirect /login
  - true → proceed with refresh
  ↓
POST /api/v1/auth/refresh (với refresh token cookie)
  ↓
Backend:
  - Decode refresh token
  - Check blacklist
  - Rotate: blacklist old jti, issue new tokens
  - Set new cookies
  ↓
Frontend:
  - isRefreshing = false
  - Retry original request
  - Waiter subscribers get notified
  ↓
Response returned to consumer
```

### 4. Logout

```tsx
async function handleLogout() {
    try {
        await axiosClient.post('/auth/logout');
    } finally {
        localStorage.removeItem('isLoggedIn');
        localStorage.removeItem('userRole');
        useAppStore.setState({ 
            user: null, 
            isAuthenticated: false 
        });
        clearAppCaches();  // Clear tanstack query cache, etc
        navigate('/login');
    }
}
```

Backend set: `Set-Cookie: access_token=; Max-Age=0` → Browser delete cookies

---

## Search Optimization

### Hybrid Local/Server Search Hook

File: `src/hooks/useOptimizedSearch.ts`

```typescript
interface UseOptimizedSearchArgs<T> {
    endpoint: string;
    threshold?: number;        // When to switch to server mode (default 2000)
    initialLimit?: number;     // Max items to fetch initially
    filterFn: (item: T, query: string) => boolean;  // Local filter function
}

export function useOptimizedSearch<T>({
    endpoint,
    threshold = 2000,
    initialLimit = 10000,
    filterFn,
    onFetchError
}: UseOptimizedSearchArgs<T>) {
    const [allData, setAllData] = useState<T[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [isServerMode, setIsServerMode] = useState(false);
    const [serverResults, setServerResults] = useState<T[]>([]);

    // Initial fetch
    const fetchData = useCallback(async (query: string = '') => {
        const response = await axiosClient.get(endpoint, {
            params: { limit: initialLimit, ...(query && { search: query }) }
        });
        
        if (response.success) {
            if (!query) {
                setAllData(response.data);
                // Switch to server mode if dataset too large
                if (response.data.length >= threshold) {
                    setIsServerMode(true);
                }
            } else {
                setServerResults(response.data);
            }
        }
    }, [endpoint, initialLimit, threshold]);

    // Smart filtering
    const filteredResults = useMemo(() => {
        if (isServerMode) return serverResults;  // Use server results
        
        const q = searchQuery.trim().toLowerCase();
        if (!q) return allData;
        
        return allData.filter(item => filterFn(item, q));  // Local filter
    }, [allData, searchQuery, isServerMode, serverResults, filterFn]);

    // Server-side search (with debounce)
    useEffect(() => {
        if (!isServerMode) return;
        
        const timeout = setTimeout(() => {
            void fetchData(searchQuery);
        }, 400);

        return () => clearTimeout(timeout);
    }, [searchQuery, isServerMode, fetchData]);

    return { results: filteredResults, loading, searchQuery, setSearchQuery, isServerMode };
}
```

**Strategy**:
- Small dataset (<2000 items) → **local filtering** (instant)
- Large dataset (≥2000 items) → **server-side search** (with backend query)
- Automatic switch based on data size
- Debounce server search (400ms) para hiệu năng

---

## Component Optimization: Mount Guards

### Problem: Duplicate API Calls

```tsx
// BAD - gọi API mỗi khi component re-render
function DeviceList() {
    const [devices, setDevices] = useState([]);

    useEffect(() => {
        fetchDevices();  // Called on EVERY mount (React 18 Strict Mode!)
    }, []);
}
```

### Solution: useRef Mount Guard

```tsx
const hasInitialized = useRef(false);

useEffect(() => {
    if (hasInitialized.current) return;  // Skip if already initialized
    hasInitialized.current = true;
    
    fetchDevices();
}, []);
```

Ensures:
- In **development** (Strict Mode): component mounting twice → effect runs once
- In **production**: component mounts once → effect runs once
- Combined with **axios deduplication** → guaranteed single API call

### Applied Across Modules

- `deviceList/useSrlDeviceListData.ts`
- `deviceList/useCmpDeviceListData.ts`
- `admin/NotificationList.tsx`
- `admin/UserList.tsx`
- `admin/EmployeeList.tsx`
- `admin/DepartmentList.tsx`
- `cmp/BrandManager.tsx`
- `cmp/CategoryManager.tsx`
- `admin/SystemReport.tsx`

---

## File/Image Upload

### Image Upload Component

File: `src/components/common/ImageUploader.tsx`

```typescript
interface ImageUploaderProps {
    onUpload: (url: string) => void;
    folder?: string;  // 'admin/profile', 'srl/device', 'cmp/brand'
    maxSize?: number;  // Default 20MB
}

function ImageUploader({ onUpload, folder, maxSize = 20 * 1024 * 1024 }) {
    async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validate type
        if (!file.type.startsWith('image/')) {
            useNotify().error('Chỉ cho phép file ảnh');
            return;
        }

        // Validate size
        if (file.size > maxSize) {
            useNotify().error(`File quá lớn! Tối đa ${maxSize / 1024 / 1024}MB`);
            return;
        }

        const formData = new FormData();
        formData.append('file', file);
        formData.append('folder', folder || 'general');

        try {
            const response = await axiosClient.post('/uploads/images', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            if (response.success) {
                onUpload(response.data.url);  // /uploads/<folder>/YYYY/MM/DD/filename
            }
        } catch (error) {
            useNotify().error('Upload thất bại');
        }
    }

    return (
        <input 
            type="file"
            accept="image/*"
            onChange={handleFileChange}
        />
    );
}
```

### Upload Constraints

```typescript
MAX_FILE_SIZE = 20 * 1024 * 1024  // 20MB
ALLOWED_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"]
```

### Storage Organization (Backend)

```
uploads/
├── admin/profile/2026/04/13/
│   └── 1712973900_a1b2c3d4_avatar_user.png
├── srl/device/2026/04/13/
│   └── 1712973901_b2c3d4e5_specs.jpg
└── cmp/brand/2026/04/13/
    └── 1712973902_c3d4e5f6_logo_dell.png
```

**Filename Format**: `{timestamp}_{random_uuid}_{slug_name}.{ext}`

**URL returned**: `/uploads/<folder>/YYYY/MM/DD/{filename}`

---

## Data Lifecycle Optimization

### Issue: Reactive Fetch Cascade

**Problem**: Initial fetch → state updates → dependent state changes → trigger re-fetch

**Example**:
```tsx
// Component mounts → fetch initial data
// Then searchValue changes → auto trigger re-fetch
// Then isAdaptiveLoading changes → trigger another re-fetch
// = 3 requests for 1 component mount!
```

### Solution: Track Last Parameters

```typescript
const lastFetchedRef = useRef<{ filters; searchValue } | null>(null);

useEffect(() => {
    const paramsKey = JSON.stringify({ filters, searchValue });
    const lastKey = JSON.stringify(lastFetchedRef.current);
    
    if (paramsKey === lastKey) return;  // Skip if parameters didn't change
    
    lastFetchedRef.current = { filters, searchValue };
    fetchData();  // Only fetch if parameters actually changed
}, [filters, searchValue]);
```

### Results
- **API Efficiency**: Reduced redundant calls by ~70%
- **UI Stability**: Eliminated flicker and race conditions
- **Clean Logs**: Server logs now show exactly what was fetched
- **Combined with axios deduplication**: Only 1 network request for entire dashboard

---

## Internationalization (i18n)

### Configuration

File: `src/i18n/config.ts`

```typescript
import i18next from 'i18next';
import enTranslations from './locales/en.json';
import viTranslations from './locales/vi.json';

i18next.init({
    resources: {
        en: { translation: enTranslations },
        vi: { translation: viTranslations }
    },
    lng: localStorage.getItem('language') || 'vi',
    fallbackLng: 'en',
    interpolation: { escapeValue: false }
});

export default i18next;
```

### Translation Files

```json
// locales/en.json
{
  "sidebar.dashboard": "Dashboard",
  "sidebar.devices": "Devices",
  "button.save": "Save",
  ...
}

// locales/vi.json
{
  "sidebar.dashboard": "Bảng điều khiển",
  "sidebar.devices": "Thiết bị",
  "button.save": "Lưu",
  ...
}
```

### Usage in Components

```tsx
import { useTranslation } from 'react-i18next';

function Dashboard() {
    const { t, i18n } = useTranslation();

    return (
        <div>
            <h1>{t('sidebar.dashboard')}</h1>
            <select onChange={(e) => i18n.changeLanguage(e.target.value)}>
                <option value="en">English</option>
                <option value="vi">Tiếng Việt</option>
            </select>
        </div>
    );
}
```

### Language Persistence

```typescript
useAppStore also persists language to localStorage
→ User's language preference survives page reload
```

---

## Routing & Code Splitting

### Lazy Loading

```tsx
// App.tsx
const adminDashboard = React.lazy(() => 
    import('./modules/admin/Dashboard').then(m => ({ default: m.Dashboard }))
);
const clientDashboard = React.lazy(() =>
    import('./modules/client/ClientDashboard').then(m => ({ default: m.ClientDashboard }))
);

function App() {
    return (
        <Suspense fallback={<LoadingSpinner />}>
            <Routes>
                <Route path="/admin/dashboard" element={<adminDashboard />} />
                <Route path="/client/dashboard" element={<clientDashboard />} />
            </Routes>
        </Suspense>
    );
}
```

**Benefits**:
- Initial bundle size giảm ~50%
- Chunks loaded on-demand
- CSS/JS split per route
- Better caching (old routes not invalidated)

### Route Guards by Role

```tsx
function AdminOnlyRoute() {
    const { user } = useAppStore();
    
    if (!user || !['admin', 'manager'].includes(user.role)) {
        return <Navigate to="/unauthorized" />;
    }
    
    return <Outlet />;
}

// In routes:
<Route element={<AdminOnlyRoute />}>
    <Route path="/admin/dashboard" element={<Dashboard />} />
    <Route path="/admin/users" element={<UserList />} />
</Route>
```

---

## Timezone Handling

### Frontend Utilities

File: `src/utils/timeZoneUtils.ts`

```typescript
// Parse ISO timestamp (handle missing Z)
export function parseISOTimestamp(value?: string): Date | null {
    if (!value) return null;
    // Handle both: "2026-04-13T10:30:45Z" and "2026-04-13T10:30:45"
    return new Date(value.endsWith('Z') ? value : value + 'Z');
}

// Format to Vietnam time (UTC+7)
export function formatToVietnamTime(
    value?: string | Date, 
    includeSeconds = true
): string {
    const date = typeof value === 'string' ? parseISOTimestamp(value) : value;
    if (!date) return '';
    
    const formatter = new Intl.DateTimeFormat('vi-VN', {
        dateStyle: 'short',
        timeStyle: includeSeconds ? 'medium' : 'short',
        timeZone: 'Asia/Ho_Chi_Minh'
    });
    
    return formatter.format(date);
}

// Generic timezone formatter
export function formatToTimezone(
    value?: string | Date,
    options?: DateTimeFormatOptions
): string {
    // Configurable timezone, locale, format options
}
```

### Usage in Components

```tsx
<div>
    <label>Created:</label>
    <span>{formatToVietnamTime(device.created_at)}</span>
</div>
```

### API Response Handling

Backend trả UTC:
```json
{ "created_at": "2026-04-13T10:30:45Z" }
```

Frontend display Vietnam time:
```
07/04/2026 17:30:45  (UTC+7)
```

---

## Error Handling

### Structured Error Responses

From backend:
```json
{
  "success": false,
  "message": "Validation failed",
  "error_code": "VALIDATION_ERROR",
  "data": {
    "email": "Invalid email format",
    "password": "Too short"
  }
}
```

### UI Toast Notification

```tsx
const useNotify = () => {
    return {
        success: (msg: string) => {
            // Show green toast
        },
        error: (msg: string) => {
            // Show red toast
        },
        warning: (msg: string) => {
            // Show yellow toast
        }
    };
};

// Usage:
try {
    await axiosClient.post('/devices', data);
    useNotify().success('Device created');
} catch (error) {
    useNotify().error(error.response?.data?.message || 'Failed');
}
```

---

## Theme Management

### Light/Dark Mode

```typescript
// useAppStore
const useAppStore = create<AppState>((set) => ({
    theme: 'light',
    setTheme: (theme) => {
        set({ theme });
        localStorage.setItem('theme', theme);
        if (theme === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }
}));
```

### CSS Variables

```css
/* TailwindCSS dark mode */
@media (prefers-color-scheme: dark) {
    :root {
        --bg-primary: #1f2937;
        --text-primary: #f3f4f6;
    }
}

/* Manual dark class */
:root.dark {
    --bg-primary: #1f2937;
    --text-primary: #f3f4f6;
}

:root.light {
    --bg-primary: #ffffff;
    --text-primary: #000000;
}
```

### Persistence

Theme setting persisted in localStorage + Zustand store
→ User preference survives page reload

---

## Form Validation

### Schema Validation

Using Pydantic-style validation functions:

```typescript
export function validateEmail(value: string): string | null {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(value)) {
        return 'Invalid email format';
    }
    return null;
}

export function validatePassword(value: string): string | null {
    if (value.length < 8) {
        return 'Password must be at least 8 characters';
    }
    return null;
}
```

### Form Component Integration

```tsx
function LoginForm() {
    const [email, setEmail] = useState('');
    const [emailError, setEmailError] = useState('');
    
    const handleEmailChange = (e) => {
        const value = e.target.value;
        setEmail(value);
        setEmailError(validateEmail(value));
    };
    
    return (
        <>
            <input value={email} onChange={handleEmailChange} />
            {emailError && <span className="error">{emailError}</span>}
        </>
    );
}
```

---

## Libraries

| Library | Purpose | Version |
|---------|---------|---------|
| React | UI framework | 19.0.0 |
| Vite | Build tool | 5.x |
| TypeScript | Type safety | 5.x |
| TailwindCSS | Styling | 3.x |
| Zustand | State mgmt | 4.x |
| Axios | HTTP client | 1.x |
| React Router | Routing | 7.x |
| i18next | Internationalization | 13.x |
| Day.js | Date handling | 1.x |
| Recharts | Charts | 2.x |
| ExcelJS | Excel export | 4.x |
| React DnD Kit | Drag & drop | 8.x |
| SweetAlert2 | Modals | 11.x |
| Lucide React | Icons | 0.x |


