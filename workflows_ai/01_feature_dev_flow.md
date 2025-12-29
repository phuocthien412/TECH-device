---
description: Standard workflow for implementing new features or modules in the NEXUS CORE project.
---

# Feature Implementation Workflow

Follow this strict sequence to ensure "Military Standard" quality.

## 1. Roadmap Alignment (CRITICAL)
Before starting, check the Roadmap files:
1.  **Backend**: `backend_plan/BACKEND_ROADMAP.md`
2.  **Frontend**: `frontend_plan/FRONTEND_ROADMAP.md`
3.  **Master**: `project_plan/MASTER_PLAN.md`

**Rule**: Do not deviate from the Roadmap order.

## 2. Planning & Logging (The "Progress Log")
Instead of a temporary plan, you MUST append a new entry to the Progress Logs to track your work.

1.  **Backend Task**: Append to `backend_plan/BACKEND_PROGRESS_LOG.md`.
2.  **Frontend Task**: Append to `frontend_plan/FRONTEND_PROGRESS_LOG.md`.

**Format for the Log Entry**:
```markdown
## [Date] Version X.X - [Feature Name]
**Goal**: [What are we doing and Why?]

### Expected Changes
- [ ] Create `app/routers/new_feature.py`
- [ ] Modify `app/main.py` to include router.

### Test Plan
- [ ] Verify endpoint `GET /api/v1/new-feature` returns 200.
```

3.  **Request Review**: Use `notify_user` to get approval on this plan.

## 3. Implementation (Execution)
1.  **Define Types/Schemas First**:
    *   **Backend**: `app/schemas/` (Pydantic).
    *   **Frontend**: `src/types/` (TypeScript).
2.  **Implement Logic**: Follow `*_ARCHITECTURE.md`.
3.  **Strict Typing**: No `any`.
4.  **File Headers**: Add version header to every new file.
5.  **Update Log**: Mark items as `[x]` in the Progress Log as you complete them.

## 4. Documentation & Standardization
1.  **Update Architecture**: Update `*_ARCHITECTURE.md` if needed.
2.  **Update README**: Keep READMEs fresh.

## 5. Verification
1.  **Automated Check (Mandatory)**:
    *   **Frontend**: Run `npm run build` to catch TypeScript/Linter errors.
    *   **Backend**: Verify server startup (if possible) or check syntax.
2.  **Manual Verification**:
    *   Verify the feature against the `Verification Plan` in your Progress Log.
    *   Ensure "Military Standard" quality (no console errors, strict typing).

## 6. Finalization
1.  **Update Walkthrough**: Log achievements in `walkthrough.md`.
2.  **Update Roadmaps**: Mark tasks as `[x]`.
3.  **Notify User**: Report completion.
