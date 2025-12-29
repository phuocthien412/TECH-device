# Frontend Roadmap & UI/UX Strategy

## 1. Design System (The "Premium" Look)
- [ ] **Theme Configuration**:
    -   Define a centralized `theme.ts` using Ant Design 5 Token System.
    -   **Colors**: Deep Blue (`#001529`), Vibrant Accent (`#1890ff`), Success Green (`#52c41a`).
    -   **Typography**: Use `Inter` or `Roboto` for a clean, modern look.
    -   **Shadows**: Soft, diffused shadows for cards (Glassmorphism).
- [ ] **Global Components**:
    -   `PageContainer`: Standardized padding and breadcrumbs.
    -   `LoadingSpinner`: Custom animated loader.
    -   `ErrorBoundaries`: Graceful error handling UI.

## 2. Client Portal (Consumer Experience)
**Goal**: Make it look like an Apple/Samsung product page, not an admin panel.

### 2.1. Route Standardization
- [ ] **Fix Routing**: Ensure all client routes are under `/client` prefix.
    -   `/client/dashboard`
    -   `/client/products`
    -   `/client/products/:id`
    -   `/client/compare`
- [ ] **Navigation**: Update `ClientLayout` to use correct `Link` paths.

### 2.2. Dashboard (`/client/dashboard`)
- [ ] **Hero Section**: "Welcome back, [Name]" with a daily insight or featured product.
- [ ] **Quick Actions**: Large, icon-based cards for "Browse", "Compare", "Support".
- [ ] **Recent Activity**: "You recently viewed..." carousel.

### 2.3. Product Catalog (`/client/products`)
- [ ] **Grid View**: Switch from Table to Grid of Cards.
- [ ] **Product Card**:
    -   Thumbnail image (placeholder if missing).
    -   Key specs badges (e.g., "5G", "OLED").
    -   "Add to Compare" checkbox (absolute positioned).
- [ ] **Filters**: Sidebar with collapsible filters (Brand, Category, Price).

### 2.4. Comparison Matrix (`/client/compare`)
- [ ] **Visual Matrix**:
    -   Sticky Header (Device Names).
    -   Sticky First Column (Feature Names).
    -   Highlight differences (Green/Red text).
- [ ] **Export**: "Download PDF" button.

## 3. Admin Portal (Management Experience)
**Goal**: High density, efficiency, and control.

### 3.1. Device Detail (`/admin/cmp/devices/:id`)
- [ ] **Visual Editor**:
    -   [x] "Collapse All" for Categories.
    -   [x] Nested Drag-and-Drop.
    -   [ ] **Split View**: Left side form, Right side preview.
- [ ] **Bulk Edit**: Ability to edit multiple devices at once (future).
- [ ] **History**: "Audit Log" tab showing who changed what.

### 3.2. Dashboard (`/admin/dashboard`)
- [ ] **Widgets**:
    -   Total Users (Card).
    -   Total Devices (Card).
    -   Most Compared Devices (Bar Chart).

## 4. Technical Improvements
- [ ] **State Management**: Optimize `useAppStore` (Zustand) for larger datasets.
- [ ] **Performance**: Lazy load modules (`React.lazy`).
- [ ] **PWA**: Make the client portal installable (Manifest.json).
