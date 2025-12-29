# 🎨 Frontend Architecture & Knowledge Base

> **Status:** Active Development (Phase 3 - Version 4.2)
> **Purpose:** Single Source of Truth for Frontend architecture.
> **Standard:** "Military Standard" (Typed, Modular, Performant).

---

## 1. Tech Stack & Standards

*   **Runtime:** Node.js v25
*   **Build Tool:** Vite
*   **Framework:** React 19
*   **UI Library:** Ant Design v6
*   **Drag & Drop:** @dnd-kit/core (Visual Editor)
*   **State Management:** Zustand
*   **HTTP Client:** Axios (Interceptors & Credentials)
*   **Routing:** React Router v7

---

## 2. Directory Structure (Domain-Driven)

```text
frontend/
├── src/
│   ├── api/               # Axios Client & API Endpoints
│   ├── assets/            # Static Resources
│   ├── components/        # Reusable UI Components
│   │   ├── common/        # Generic (Loading, ErrorBoundary)
│   │   ├── layout/        # Layouts (AdminLayout, ClientLayout)
│   │   └── auth/          # ProtectedRoute
│   ├── hooks/             # Custom Hooks (useNotify, useAuth)
│   ├── modules/           # Feature Modules (Domain Specific)
│   │   ├── auth/          # Login Page
│   │   ├── admin/         # Admin Features
│   │   ├── client/        # Client Portal (Dashboard, Catalog)
│   │   ├── cmp/           # Device Management
│   │   └── hrm/           # Employee Management
│   ├── router/            # Route Definitions
│   ├── store/             # Global State (Zustand)
│   ├── types/             # TypeScript Interfaces (DTOs)
│   ├── App.tsx            # Root Component & Routing
│   └── main.tsx           # Entry Point
```

---

## 3. Integration Strategy

### 3.1. API Communication
*   **Base URL:** `/api/v1` (Proxied in Vite).
*   **Credentials:** `withCredentials: true` (HttpOnly Cookies).
*   **Error Handling:** Global interceptor for 401 (Redirect to Login).

### 3.2. Authentication Flow
1.  **Login:** `POST /auth/login` -> Cookie.
2.  **Session:** Check `localStorage` flag + API call.
3.  **Logout:** `POST /auth/logout` -> Clear Cookie.

---

## 4. Module Specifications

### 4.1. Client Portal (`/client`)
*   **Layout:** `ClientLayout` (Modern, Glassmorphism).
*   **Routes:**
    *   `/client/dashboard`: Dashboard.
    *   `/client/products`: Product Catalog (Grid/List).
    *   `/client/products/:id`: Read-only Detail.
    *   `/client/compare`: Comparison Matrix.

### 4.2. Admin Portal (`/admin`)
*   **Layout:** `AdminLayout` (Responsive: Sider on Desktop, Drawer on Mobile).
*   **Routes:**
    *   `/admin/cmp/devices`: Device List (Responsive Table).
    *   `/admin/cmp/devices/:id`: **Editable** Device Detail.
        *   **Visual Editor:** Drag & Drop (`@dnd-kit`) with **Auto-ID Sanitization**.
        *   **JSON Editor:** Raw JSON.
    *   `/admin/hrm/employees`: Employee List.

---

## 5. Development Guidelines

1.  **No `alert()`:** Use `notificationService` (SweetAlert2 + Flash Messages).
2.  **Strict Types:** Define interfaces in `src/types` matching Backend Pydantic schemas.
3.  **Clean Code:** Modularize components; avoid monolithic files.
4.  **Separation of Concerns:** Keep Client (Consumer) and Admin (Manager) logic separate.

### 5.1. File Header Standard
Every code file (TS/TSX) must start with a version header:
```typescript
// src/components/Example.tsx
// Version: 1.0 - Initial Component
```
