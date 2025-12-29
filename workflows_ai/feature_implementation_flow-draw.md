---
description: Standard workflow for implementing new features or modules in the NEXUS CORE project.
---

# Feature Implementation Workflow

Follow this strict sequence to ensure "Military Standard" quality and prevent errors.

## 1. Analysis & Preparation
1.  **Read Requirements**: Review `project_plan/MASTER_PLAN.md` and specific prompt files (e.g., `MASTER_PROMPT_CMP.md`).
2.  **Check Context**: Read `backend_plan/BACKEND_ARCHITECTURE.md` and `frontend_plan/FRONTEND_ARCHITECTURE.md` to understand the current system state.
3.  **Update Logs**: Add a planned entry to `frontend_plan/PROGRESS_LOG.txt` or `backend_plan/PROGRESS_LOG.txt`.

## 2. Planning (Mandatory)
1.  **Create Task**: Initialize or update `task.md` with a granular checklist.
2.  **Create Implementation Plan**: Write `implementation_plan.md` detailing:
    *   **Goal**: What are we building?
    *   **Proposed Changes**: List specific files to create/modify.
    *   **Verification Plan**: How will we test it?
3.  **Request Review**: Use `notify_user` to get approval on the plan before coding.

## 3. Implementation (Execution)
1.  **Define Types/Schemas First**:
    *   **Backend**: Create Pydantic models in `app/schemas/`.
    *   **Frontend**: Create TypeScript interfaces in `src/types/` (must match Backend).
2.  **Implement Logic/Components**:
    *   **Backend**: Routers -> Services -> Models.
    *   **Frontend**: Components -> Hooks -> API Integration.
3.  **Strict Typing**: Ensure no `any` types (unless absolutely necessary) and handle all edge cases.

## 4. Documentation & Standardization
1.  **Update Architecture**: If new modules/patterns are introduced, update `*_ARCHITECTURE.md`.
2.  **Update README**: Keep `frontend/README.md` and `backend/README.md` in sync.

## 5. Verification
1.  **Automated Check**:
    *   **Frontend**: Run `npm run build` to catch TypeScript/Linter errors.
    *   **Backend**: Verify server startup (if possible) or check syntax.
2.  **Manual Verification**: Verify the feature against the `Verification Plan`.

## 6. Finalization
1.  **Update Walkthrough**: Update `walkthrough.md` with achievements and file structure.
2.  **Notify User**: Report completion with a high confidence score.
