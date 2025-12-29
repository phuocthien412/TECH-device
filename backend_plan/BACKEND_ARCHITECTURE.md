# 🛡️ Backend Architecture & Knowledge Base

> **Status:** Active Development (Phase 3 - Version 4.2)
> **Purpose:** Single Source of Truth for Backend architecture.
> **Standard:** "Military Standard" (Robust, Typed, Traceable).

---

## 1. Core Philosophy

1.  **Robustness**: All exceptions must be caught and returned as standard JSON responses.
2.  **Strict Typing**: Python Type Hints and Pydantic Models are mandatory. No `Any`.
3.  **Traceability**:
    *   **Dependency Freezing**: `pip freeze > requirements.txt` after every install.
    *   **File Versioning**: Every file must have a header comment with version info.
4.  **Scalability**: Schemaless MongoDB for dynamic modules (CMP).

---

## 2. Directory Structure (DDD + Clean Architecture)

```text
backend/
├── app/
│   ├── core/              # Infrastructure: Config, Security, DB, Exceptions
│   ├── models/            # Database Models (Beanie/MongoDB)
│   ├── routers/           # API Endpoints (Controllers)
│   ├── schemas/           # Pydantic Schemas (DTOs)
│   ├── services/          # Business Logic Layer
│   └── main.py            # FastAPI Entry Point
├── scripts/               # Standalone scripts
├── .env                   # Environment variables
├── requirements.txt       # Frozen dependencies
└── Dockerfile
```

---

## 3. Development Rules

### 3.1. Library Management
Always run `pip freeze > requirements.txt` after installing new packages.

### 3.2. File Header Standard
```python
# app/routers/example.py
# Version: 1.0 - Initial Release
```

### 3.3. Unified API Response
All endpoints must return:
```json
{
  "success": true,
  "message": "Operation successful.",
  "data": { ... },
  "error_code": null
}
```

---

## 4. Key Modules & Schemas

### 4.1. Authentication (Auth)
*   **Endpoint:** `/api/v1/auth`
*   **Features:**
    *   **Login:** `POST /login` -> HttpOnly Cookie (`access_token`).
    *   **Security:** Bcrypt hashing, JWT (Access/Refresh).
    *   **Roles:** `admin`, `client`, `editor`.

### 4.2. Human Resource Management (HRM)
*   **Endpoint:** `/api/v1/employees`
*   **Features:** Soft delete (`is_active`), dynamic `profile_data` (Schemaless).

### 4.3. Device Comparison (CMP)
*   **Endpoint:** `/api/v1/cmp`
*   **Features:**
    *   **Smart Import:** Parses indented CSV/JSON.
    *   **Dynamic Specs:** `specs` field stores flat key-value pairs for searching.
    *   **Raw Data:** `raw_data` field stores complex JSON for Visual Editor.
    *   **Hierarchy:** Brand -> Category -> Device.

#### Database Schema (CMP)

**`cmp_devices`**
```json
{
  "_id": "ObjectId",
  "brand_id": "Ref(cmp_brands)",
  "category_id": "Ref(cmp_categories)",
  "name": "Aruba AP-505",
  "specs": {
    "Performance.Max Data Rate": "1.2 Gbps"
  },
  "raw_data": {
    "general_info": { ... },
    "specifications": [
      { 
        "_id": "UUID (Sanitized)", 
        "category": "Performance", 
        "attributes": [
           { "_id": "UUID (Sanitized)", "key": "Max Data Rate", "value": "1.2 Gbps" }
        ] 
      }
    ]
  },
  "created_at": "ISO8601",
  "updated_at": "ISO8601"
  "updated_at": "ISO8601"
}
```

**`cmp_comparisons`**
```json
{
  "_id": "ObjectId",
  "user_id": "String (User ID)",
  "device_ids": ["String (Device ID)"],
  "updated_at": "ISO8601"
}
```

---

## 5. Technology Stack

*   **Runtime:** Python 3.12+
*   **Framework:** FastAPI
*   **Database:** MongoDB (Motor Driver - Async)
*   **Validation:** Pydantic
*   **Security:** JWT, OAuth2PasswordBearer
