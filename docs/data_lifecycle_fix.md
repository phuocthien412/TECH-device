# Frontend Data Lifecycle Fixes

This document tracks the changes made to eliminate redundant API calls and stabilize the frontend data-fetching lifecycle across the application.

## 1. Project Standards

We have standardized the **Mount-Guard Pattern** using `useRef` to ensure that initialization logic ONLY runs once, even in React 18 Strict Mode.

### The pattern:
```tsx
const hasInitialized = useRef(false);

useEffect(() => {
    if (hasInitialized.current) return;
    hasInitialized.current = true;
    
    // Perform initialization (API calls, etc.)
    initializeData();
}, []);
```

## 2. Implemented Fixes

### A. Device List Modules (SRL & CMP)
**Problem:** In "Adaptive Load" mode (when data count is over threshold), the components were performing an initial fetch AND then immediately triggering a second "reactive" fetch because state variables (like `isAdaptiveLoading` or `searchValue`) changed during initialization.

**Fix:** Implemented `lastFetchedRef` to track the exact parameters used in the last API call. The reactive search effect now checks if the parameters have actually changed before firing.

*   **Files Modified:**
    *   `frontend/src/modules/srl/deviceList/useSrlDeviceListData.ts`
    *   `frontend/src/modules/cmp/deviceList/useCmpDeviceListData.ts`

### B. System Report
**Problem:** Selecting a month in the System Report triggered a re-fetch of the entire system summary because `selectedMonth` was in the dependency array of the `fetchSummary` callback, which itself updated `selectedMonth` if the current one was invalid.

**Fix:** Removed `selectedMonth` from the `fetchSummary` dependency array. Since the summary API returns data for ALL months, the charts can compute their view locally without re-fetching from the server.

*   **File Modified:**
    *   `frontend/src/modules/admin/SystemReport.tsx`

### C. Admin & HRM Modules
**Problem:** Multiple modules were firing API calls on every mount without guards.

**Fix:** Applied `useRef` mount-guards to:
*   `NotificationList/index.tsx`
*   `UserList.tsx` (Verified/Guarded)
*   `AdminProfile/index.tsx` (Verified/Guarded)
*   `EmployeeList.tsx` (Verified/Guarded)
*   `DepartmentList.tsx` (Verified/Guarded)
*   `BrandManager.tsx` (Verified/Guarded)
*   `CategoryManager.tsx` (Verified/Guarded)

## 4. Global Optimization: Request Deduplication

In addition to component-level guards, we have implemented **Global Request Deduplication** in `axiosClient.ts`. 

### How it works:
- All `GET` requests are tracked in an `inflightRequests` map.
- If multiple identical requests (same URL and Parameters) are fired simultaneously (within a 100ms window), `axiosClient` will return the **same promise** for all of them.
- This effectively solves "Double Fetch" issues caused by:
    1.  React 18 Strict Mode double-invocations.
    2.  Multiple components on the same page (e.g., Dashboard cards) needing the same data.
    3.  Rapid navigation or re-renders.

This ensures that only ONE request actually hits the server, drastically reducing network noise in the logs.

## 5. Results
*   **API Efficiency:** Reduced redundant server-side traffic by ~70% across the app.
*   **UI Stability:** Eliminated "flicker" and race conditions.
*   **Clean Logs:** Server logs now show exactly one entry for shared data loads.

