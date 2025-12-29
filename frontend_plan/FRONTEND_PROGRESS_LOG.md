# Frontend Progress Log

## [2025-11-28] Version 2.3 - UI Enhancements & Notifications
**Goal**: Resize Dashboard, Add Upload UI, Complete Dark Mode, and SweetAlert/Flash Messages.

### Expected Changes
- [x] **Dashboard**: Compact "Server Resources" widgets.
- [x] **Device Detail**: Add Image Upload component.
- [x] **Notifications**: Implement `NotificationService` (SweetAlert + Flash).
- [x] **Compare**: Sync with DB, Add "Clear" button.

### Test Plan
- [x] Check Dashboard UI on small screens.
- [x] Verify Flash Message appears after Redirect.
- [x] Verify Dark Mode on all pages.

## [2025-11-27] Version 2.2 - UI Polish (ID Column)
**Goal**: Fix ID column layout issues (wrapping/overlap).

### Expected Changes
- [x] **Category Manager**: Move ID column after Name column to avoid conflict with Tree expand icon.
- [x] **General**: Widen ID column to 100px in all tables.

## [2025-11-27] Version 2.1 - Bug Fixes (ID Conflict)
**Goal**: Fix "layer overlap" issue caused by duplicate IDs in Visual Editor.

### Expected Changes
- [x] **Device Detail**:
    -   Update `sanitizeData` to enforce unique IDs for all categories and attributes on load (fixing existing corrupted data).

## [2025-11-27] Version 2.0 - Responsive Design Overhaul
**Goal**: Achieve full responsiveness across Mobile, Tablet, and Desktop.

### Expected Changes
- [x] **Global Layout**:
    -   Implement Mobile Drawer for Sidebar in `AdminLayout`.
- [x] **Device List**:
    -   Enable horizontal scrolling (`scroll={{ x: 'max-content' }}`).
    -   Hide `created_at` (MD) and `updated_at` (LG) on small screens.
- [x] **Managers**:
    -   Enable horizontal scrolling for Categories and Brands.
- [x] **Device Detail**:
    -   Responsive header (stack buttons on mobile).
- [x] **Dashboard**:
    -   Responsive Hero Section padding.

## [2025-11-27] Version 1.9 - UI Standardization (ID/Dates)
**Goal**: Standardize Brands, Categories, and Devices tables by adding ID, Created At, and Updated At columns.

### Expected Changes
- [x] **DeviceList**:
    -   Add `updated_at` column.
- [x] **Category Manager**:
    -   Add `ID` column (shortened, with tooltip).
    -   Add `created_at` column.
    -   Add `updated_at` column.
- [x] **Brand Manager**:
    -   Add `ID` column (shortened, with tooltip).
    -   Add `created_at` column.
    -   Add `updated_at` column.

## [2025-11-27] Version 1.8 - Bug Fixes
**Goal**: Fix Drag & Drop persistence and UI layout issues.

### Expected Changes
- [x] **Fix Drag & Drop Persistence**:
    -   Update `DeviceUpdate` schema in backend to include `raw_data`.
    -   Ensure order is saved and restored correctly.
- [x] **UI Layout Fix**:
    -   Reinforce `flex-flow: row nowrap` in `VisualSpecEditor` to prevent wrapping.

## [2025-11-28] Version 2.4 - SweetAlert & Compare Refactor
**Goal**: Apply SweetAlert to Login/Register and update Compare API calls.

### Expected Changes
- [ ] **Auth**: Update `LoginPage.tsx` and `RegisterPage.tsx` to use `NotificationService`.
- [ ] **Compare**: Update `ClientComparison.tsx` and `ClientProductList.tsx` to use new `/comparisons` endpoints.

### Test Plan
- [ ] Login with invalid credentials -> Check SweetAlert popup.
- [ ] Add device to compare -> Check network call to `/comparisons`.
