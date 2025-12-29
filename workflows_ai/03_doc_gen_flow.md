---
description: Workflow for AI Agents to generate or update the 3 core README files based on project context.
---

# Documentation Generation Workflow

Use this workflow to generate detailed `README.md` files for Root, Backend, and Frontend.

## 1. Context Loading
1.  **Execute**: `workflows_ai/00_context_loader.md`.
2.  **Analyze Source**: Briefly scan `backend/app` and `frontend/src` to understand current features.

## 2. Log the Update (Progress Log)
Before generating docs, record this action.
1.  **Backend**: Append to `backend_plan/BACKEND_PROGRESS_LOG.md`.
2.  **Frontend**: Append to `frontend_plan/FRONTEND_PROGRESS_LOG.md`.

**Format**:
```markdown
## [Date] Version X.X - Documentation Update
**Goal**: Synchronize READMEs with latest code changes.
### Changes
- [ ] Update `backend/README.md`
- [ ] Update `frontend/README.md`
```

## 3. General Rules
-   **Version Header**: All `README.md` files MUST start with a Version Header.
    ```markdown
    # [Project Name]
    > **Version**: X.X
    > **Last Updated**: [Date]
    ```

## 4. Generate Root README (`README.md`)
**Content Requirements**:
-   **Version Header**: Required.
-   **Project Overview**: High-level goal and value proposition.
-   **Tech Stack**: Python FastAPI + React 19 + Ant Design.
-   **Quick Links**: Point to `backend/README.md` and `frontend/README.md`.
-   **Setup**: Unified setup instructions (Docker or manual).

## 5. Generate Backend README (`backend/README.md`)
**Content Requirements**:
-   **Version Header**: Required.
-   **Architecture**: DDD + Clean Architecture (explain layers).
-   **Key Modules**: Auth, CMP, HRM (brief summary).
-   **API Documentation**: Link to Swagger/Redoc.
-   **Standards**: Header Versioning, Pydantic Schemas.

## 6. Generate Frontend README (`frontend/README.md`)
**Content Requirements**:
-   **Version Header**: Required.
-   **Architecture**: Domain-Driven (Modules/Components).
-   **Key Modules**: Client Portal, Admin Portal.
-   **Tech Stack**: React 19, Ant Design, Axios, Zustand.
-   **Standards**: TypeScript, Responsive Design.

## 7. Verification
1.  **Automated Check**:
    *   **Frontend**: Run `npm run build` to ensure docs didn't break code.
    *   **Backend**: Check syntax.
2.  **Manual Verification**:
    *   Ensure links in `README.md` work.
    *   Verify setup commands are valid.

## 8. Finalization
1.  **Mark Complete**: Tick `[x]` in the Progress Logs.
2.  **Notify User**: Report completion.

