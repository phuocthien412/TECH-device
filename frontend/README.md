# 🎨 NEXUS CORE - Frontend Client

> **Version**: 4.2
> **Last Updated**: 2025-11-28

> **Status:** Active Development
> **Framework:** React 19 (Vite)
> **UI Library:** Ant Design v6
> **Language:** TypeScript

This is the frontend application for **Nexus Core**, providing a unified interface for both the **Admin Portal** (Management) and **Client Portal** (Consumer Experience).

---

## 1. 🏗️ Architecture

The frontend is structured by **Domain Modules** to ensure scalability and separation of concerns.

### Directory Structure
```text
frontend/
├── src/
│   ├── api/               # Axios Client & API Endpoints
│   ├── assets/            # Static Resources (Images, Icons)
│   ├── components/        # Reusable UI Components
│   │   ├── common/        # Generic (Loading, ErrorBoundary)
│   │   ├── layout/        # Layouts (AdminLayout, ClientLayout)
│   │   └── auth/          # ProtectedRoute
│   ├── hooks/             # Custom Hooks (useNotify, useAuth)
│   ├── modules/           # Feature Modules (Domain Specific)
│   │   ├── auth/          # Login Page
│   │   ├── admin/         # Admin Features (PromptManager)
│   │   ├── client/        # Client Portal (Dashboard, Product Catalog)
│   │   ├── cmp/           # Device Management (Editors, Lists)
│   │   └── hrm/           # Employee Management
│   ├── router/            # Route Definitions
│   ├── store/             # Global State (Zustand)
│   ├── types/             # TypeScript Interfaces
│   ├── App.tsx            # Root Component
│   └── main.tsx           # Entry Point
```

### Key Modules
1.  **Client Portal (`/client`)**:
    *   **Consumer-Grade UI**: Modern, visual-first design with glassmorphism effects.
    *   **Product Catalog**: Grid/List views for browsing devices.
    *   **Comparison Matrix**: Dynamic side-by-side comparison of up to 3 devices.
2.  **Admin Portal (`/admin`)**:
    *   **High-Density UI**: Ant Design Pro style for efficient management.
    *   **Visual Spec Editor**: Drag-and-drop interface for managing complex device specifications (`@dnd-kit`).
    *   **Smart Import**: Interface for uploading and mapping bulk data.

---

## 2. 🚀 Getting Started

### Prerequisites
*   **Node.js v20+**
*   **npm** or **yarn**

### Installation

1.  **Navigate to the frontend directory**:
    ```bash
    cd frontend
    ```

2.  **Install Dependencies**:
    ```bash
    npm install
    ```

3.  **Configuration**:
    Create a `.env` file (optional, defaults are usually set in code or `.env.development`):
    ```env
    VITE_API_URL="http://localhost:8000/api/v1"
    ```

4.  **Run Development Server**:
    ```bash
    npm run dev
    ```
    The application will be available at `http://localhost:5173`.

---

## 3. 📜 Development Guidelines

### Code Standards
*   **TypeScript**: Use strict typing. Define interfaces in `src/types` that match Backend Pydantic schemas.
*   **Components**: Keep components small and focused. Use `src/components/common` for generic UI elements.
*   **State Management**: Use **Zustand** for global state (e.g., Auth, Theme). Use local state for component-specific logic.

### UI/UX Rules
*   **Notifications**: Use `notificationService` (SweetAlert2) for user feedback. Do NOT use `alert()`.
*   **Loading States**: Always display a Skeleton or Spinner while fetching data.
*   **Responsiveness**: Ensure layouts work on both Desktop and Mobile (especially the Client Portal).

---

## 4. 📦 Build & Deploy

To build the application for production:

```bash
npm run build
```

The output will be in the `dist` directory, ready to be served by Nginx or any static file server.
