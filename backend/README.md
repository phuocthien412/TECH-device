# 🛡️ NEXUS CORE - Backend Service

> **Version**: 4.2
> **Last Updated**: 2025-11-28

> **Status:** Active Development
> **Framework:** FastAPI (Python 3.12+)
> **Database:** MongoDB (Motor Async)

This is the backend service for the **Nexus Core** project, built with a focus on performance, scalability, and strict architectural standards ("Military Standard").

---

## 1. 🏗️ Architecture

The backend follows a **Domain-Driven Design (DDD)** approach combined with **Clean Architecture** principles.

### Directory Structure
```text
backend/
├── app/
│   ├── core/              # Infrastructure: Config, Security, DB, Exceptions
│   ├── models/            # Database Models (Beanie/MongoDB)
│   ├── routers/           # API Endpoints (Controllers)
│   ├── schemas/           # Pydantic Schemas (DTOs)
│   ├── services/          # Business Logic Layer
│   └── main.py            # FastAPI Entry Point
├── scripts/               # Standalone utility scripts
├── .env                   # Environment variables
├── requirements.txt       # Frozen dependencies
└── Dockerfile             # Container configuration
```

### Key Modules
1.  **Auth (`/auth`)**: Handles JWT authentication, login/logout, and role-based access control (RBAC).
2.  **CMP (`/cmp`)**: Device Comparison Module.
    *   **Smart Import**: Parses complex CSV/JSON files using Pandas.
    *   **Dynamic Specs**: Uses schemaless MongoDB documents to store flexible device attributes.
3.  **HRM (`/employees`)**: Human Resource Management with dynamic profile fields.
4.  **Comparisons (`/comparisons`)**: Dedicated collection for storing user comparison lists.

---

## 2. 🚀 Getting Started

### Prerequisites
*   **Python 3.12+**
*   **MongoDB** (Local or Docker)

### Installation

1.  **Clone the repository** and navigate to the backend folder:
    ```bash
    cd backend
    ```

2.  **Create a Virtual Environment**:
    ```bash
    # Windows
    python -m venv venv
    .\venv\Scripts\activate

    # Linux/macOS
    python3 -m venv venv
    source venv/bin/activate
    ```

3.  **Install Dependencies**:
    ```bash
    pip install -r requirements.txt
    ```

4.  **Configuration**:
    Create a `.env` file in the `backend` directory based on the following template:
    ```env
    PROJECT_NAME="Nexus Core"
    API_V1_STR="/api/v1"
    SECRET_KEY="YOUR_SUPER_SECRET_KEY"
    ACCESS_TOKEN_EXPIRE_MINUTES=60
    
    # Database
    MONGODB_URL="mongodb://localhost:27017"
    DB_NAME="nexus_core_db"
    
    # Admin Init
    FIRST_SUPERUSER="admin@nexus.com"
    FIRST_SUPERUSER_PASSWORD="admin"
    ```

5.  **Run the Server**:
    ```bash
    uvicorn app.main:app --reload
    ```
    The API will be available at `http://localhost:8000`.
    Interactive Documentation: `http://localhost:8000/docs`.

---

## 3. 📜 Development Standards

### Dependency Management
*   **Strict Rule**: Always freeze dependencies after installing a new package.
    ```bash
    pip freeze > requirements.txt
    ```

### Code Style
*   **Type Hints**: Mandatory for all functions and arguments.
*   **Pydantic**: Use Pydantic models for all data validation (Request bodies & Response schemas).
*   **File Headers**: Every file must include a version header.
    ```python
    # app/routers/example.py
    # Version: 1.0 - Initial Release
    ```

### API Response Format
All endpoints must return a standardized JSON response:
```json
{
  "success": true,
  "message": "Operation successful",
  "data": { ... },
  "error_code": null
}
```

---

## 4. 🐳 Docker Deployment

To run the backend in a Docker container:

```bash
docker build -t nexus-backend .
docker run -d -p 8000:8000 --env-file .env nexus-backend
```