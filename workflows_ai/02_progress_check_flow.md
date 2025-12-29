---
description: Workflow to check the current status of Progress Logs and identify active tasks. Run this at the start of a session.
---

# Progress Check Workflow

Use this workflow to quickly sync with the latest work recorded in the Progress Logs.

## 1. Read Progress Logs
Read the following files to see what was last worked on:
1.  **Backend Log**: `backend_plan/BACKEND_PROGRESS_LOG.md`
2.  **Frontend Log**: `frontend_plan/FRONTEND_PROGRESS_LOG.md`

## 2. Identify Active Tasks
Scan the logs for:
-   **Unchecked Items `[ ]`**: These are your immediate to-do list.
-   **Latest Version Entry**: What was the last goal defined? (e.g., "Version 1.3 - UI Fixes").

## 3. Status Summary
Generate a brief summary for yourself:
-   **Current Backend Goal**: [Goal from Log]
-   **Current Frontend Goal**: [Goal from Log]
-   **Pending Tasks**: [List of unchecked items]

## 4. Verification Check (For Completed Tasks)
Before marking a task as fully done, ensure:
1.  **Automated Check**:
    *   **Frontend**: `npm run build` passes without errors.
    *   **Backend**: Server starts up correctly.
2.  **Manual Verification**: Feature works as described in the Log.

## 5. Action
-   If there are pending tasks, ask the user: "Do you want to continue with [Pending Task]?"
-   If all tasks are checked `[x]`, you are ready for a new feature (Workflow 01).
