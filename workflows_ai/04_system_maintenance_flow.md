---
description: Comprehensive workflow for System Maintenance, Architecture Refinement, and Documentation Updates.
---

# System Maintenance Workflow

Use this workflow for "Deep Cleaning", "Architectural Synchronization", and "Version Bumping" of the project.

## 1. Context & Analysis
1.  **Load Context**: Execute `workflows_ai/00_context_loader.md`.
2.  **Audit**: Check for obsolete files in `*_plan` folders (e.g., logs, temp files).
3.  **Version Check**: Check current version in `README.md` vs `package.json` / `main.py`.

## 2. Plan & Architecture Refinement
1.  **Clean Up**: Delete redundant files (e.g., `PROGRESS_LOG.txt` if migrated to `.md`).
2.  **Update Architecture**:
    -   Read current code structure.
    -   Update `backend_plan/BACKEND_ARCHITECTURE.md` and `frontend_plan/FRONTEND_ARCHITECTURE.md` to match reality.
    -   Ensure "Military Standards" (Headers, Typing, Error Handling) are documented.

## 3. Documentation Regeneration
1.  **Execute**: `workflows_ai/03_doc_gen_flow.md`.
    -   This will re-write `README.md`, `backend/README.md`, and `frontend/README.md`.
    -   **CRITICAL**: Ensure all READMEs have the **Version Header** at the top.

## 4. Final Verification
1.  **Automated Check**:
    *   **Frontend**: Run `npm run build` to catch TypeScript/Linter errors.
    *   **Backend**: Verify server startup (if possible) or check syntax.
2.  **Manual Verification**:
    *   **Consistency Check**: Ensure `MASTER_PLAN.md` aligns with the new READMEs.
    *   **Sanity Check**: Verify basic system functionality after maintenance.
3.  **Notify User**: Report the maintenance summary and new Version number.

