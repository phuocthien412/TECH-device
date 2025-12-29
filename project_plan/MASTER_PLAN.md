# NEXUS CORE - Master Project Plan & Roadmap

> **Context ID:** PROJECT_NEXUS_2025
> **Status:** Active Development (Phase 3/4)
> **Goal:** Unified Admin & Client Portal with "Military Standard" Architecture.

## 1. Project Overview
**Nexus Core** is a unified platform serving two distinct user groups via a single application:
1.  **Admin Portal (`/admin`)**: High-density management interface for internal staff (CMP, HRM, Configs).
2.  **Client Portal (`/client`)**: Premium, consumer-grade interface for customers to browse and compare products.

## 2. Core Architecture Strategy
-   **Single Authentication System**:
    -   One login page (`/login`).
    -   **Remember Me**: Persistent login session (30 days).
    -   Role-based redirection (`admin` -> `/admin/dashboard`, `client` -> `/client/dashboard`).
-   **Separated Interfaces**:
    -   **Admin**: Ant Design Pro style, dense data, complex forms.
    -   **Client**: Glassmorphism, visual-first, responsive.

---

## 3. Implementation Roadmap

### Phase 1: Foundation & Authentication (Completed)
- [x] **Project Setup**: FastAPI (Backend) + React 19 (Frontend).
- [x] **Database**: MongoDB Connection with Beanie ODM.
- [x] **Authentication**:
    -   JWT Implementation with HttpOnly Cookies.
    -   Login Page (`/login`) with "Remember Me" (30 days).
    -   Role-based Routing (Admin vs Client).

### Phase 2: Core Modules (CMP & HRM) (Completed)
- [x] **HRM Module**: Employee Management (CRUD, Dynamic Profiles).
- [x] **CMP Module**:
    -   Device Management (CRUD).
    -   Brand & Category Management.
    -   **Smart Import**: CSV/JSON import with auto-mapping.
    -   **Editors**:
        -   **Visual Editor**: Drag-and-Drop with "Collapse All" & Nested Sorting.
        -   **JSON Editor**: Raw JSON editing with validation.

### Phase 3: Client Experience (In Progress)
- [x] **Client Dashboard**: `/client/dashboard` (Basic implementation).
- [x] **Comparison Matrix**: `/client/compare` (Side-by-side view).
- [x] **Route Standardization**:
    -   All client routes prefixed with `/client`.
    -   Navigation links updated.
- [ ] **UI Overhaul**:
    -   Apply "Glassmorphism" design.
    -   Improve Product Card aesthetics.

### Phase 4: UI/UX Perfection (Next Steps)
**Goal**: Elevate the design to be "Premium" and "State of the Art".

#### 4.1. Client UI Overhaul
-   **Theme**: Dark/Light mode support with premium color palettes.
-   **Components**:
    -   **Product Cards**: Hover animations, quick "Compare" toggle.
    -   **Comparison Table**: Sticky headers, highlighted differences.
    -   **Dashboard**: Interactive widgets (Recent Views, Trending Products).

#### 4.2. Admin UI Refinement
-   **Dashboard**: Analytics widgets (User count, Product views).
-   **Visual Editor**:
    -   [x] "Collapse All" for Categories.
    -   [x] Nested Drag-and-Drop (Attributes within Categories).
    -   [ ] Bulk Actions for Devices.

### Phase 5: Advanced Features
-   **AI Integration**:
    -   AI-powered Product Recommendations.
    -   Chatbot for Client support.
-   **Notification System**:
    -   Real-time alerts for Admins.
    -   Email notifications.

---

## 4. Detailed Execution Plans

### Backend Plan (`backend_plan/BACKEND_ROADMAP.md`)
-   **Auth**: Consolidate role management, add "Forgot Password" flow.
-   **CMP**: Optimize `transform_complex_json`, add Redis Caching.
-   **Analytics**: Create endpoints for tracking user activity.

### Frontend Plan (`frontend_plan/FRONTEND_ROADMAP.md`)
-   **Design System**: Define `theme.ts` with premium tokens.
-   **Client App**:
    -   Refactor `ClientLayout`.
    -   Redesign `ClientProductList` (Grid/List).
    -   Redesign `ClientComparison`.
-   **Admin App**:
    -   Polish `DeviceDetail` (Tabs, Split view).
    -   Add `Dashboard` widgets.

---

## 5. Deployment Strategy
-   **Docker**: Containerize Backend and Frontend.
-   **CI/CD**: GitHub Actions for automated testing and build.
-   **Staging**: Deploy to a staging environment for UAT.
