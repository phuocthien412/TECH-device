# Backend Roadmap & Architecture

## 1. Authentication & Users
- [ ] **Role Management**:
    -   Ensure `role` field in `users` collection is strictly typed (`admin`, `client`, `editor`).
    -   Middleware to enforce role-based access control (RBAC) on specific endpoints.
- [ ] **Profile Management**:
    -   `PUT /api/v1/users/me`: Allow users to update their own profile (Name, Avatar).
    -   `POST /api/v1/auth/forgot-password`: Email recovery flow.

## 2. CMP Module (Content Management)
- [ ] **Performance Optimization**:
    -   Implement **Redis Caching** for `GET /cmp/devices` (Product Catalog).
    -   Optimize MongoDB indexes for `slug`, `brand_id`, `category_id`.
- [ ] **Advanced Search**:
    -   Implement full-text search (Atlas Search or ElasticSearch) for device specifications.
    -   Filter by dynamic attributes (e.g., "RAM > 16GB").
- [ ] **Data Integrity**:
    -   Validation logic for `transform_complex_json` to ensure no data loss.
    -   Versioning for Device specs (keep history of changes).

## 3. Analytics Module (New)
- [ ] **Tracking**:
    -   `POST /api/v1/analytics/event`: Track user actions (View Device, Compare, Search).
- [ ] **Reporting**:
    -   `GET /api/v1/analytics/dashboard`: Aggregated stats for Admin Dashboard.

## 4. System Architecture
- [ ] **Logging**: Centralized logging (Sentry or ELK Stack).
- [ ] **Testing**: Unit tests for all Routers using `pytest`.
- [ ] **Documentation**: Enhance Swagger/OpenAPI docs with examples.
