# 📘 AI Workflow Guide

This guide explains how to effectively use the AI Workflows in `workflows_ai/` to manage the Nexus Core project.

## 📂 Workflow Overview

| ID | File Name | Purpose | When to Use |
| :--- | :--- | :--- | :--- |
| **00** | `00_context_loader.md` | **Context Loading** | Start of every session. Helps AI understand the project structure, rules, and current status. |
| **01** | `01_feature_dev_flow.md` | **Feature Dev** | When implementing a new feature. **Creates a Checklist in Progress Logs.** |
| **02** | `02_progress_check_flow.md` | **Progress Check** | **Start of Session**. Checks logs for active/pending tasks. |
| **03** | `03_doc_gen_flow.md` | **Doc Generation** | When architecture changes. **Logs the update in Progress Logs.** |
| **04** | `04_system_maintenance_flow.md` | **Maintenance** | "Deep Clean". Syncs code <-> docs and refactors. |

---

## 🚀 How to Use

### 1. Starting a New Session
> "AI, please load context using workflow 00 and check progress with 02."

**Action**:
1.  **Context**: AI reads `00_context_loader.md` (Architecture & Rules).
2.  **Progress**: AI runs `02_progress_check_flow.md` to see what you were working on last (Pending Tasks in Logs).

### 2. Building a Feature
> "I want to implement the 'Forgot Password' feature. Follow workflow 01."

**Action**:
1.  **Plan**: AI appends a new entry to `BACKEND_PROGRESS_LOG.md` (or Frontend).
    *   **Goal**: "Implement Forgot Password".
    *   **Changes**: List of files to edit.
    *   **Test Plan**: How to verify.
2.  **Execute**: AI writes code and ticks `[x]` items in the log as it goes.
3.  **Finalize**: AI updates Roadmaps and Walkthrough.

### 3. Updating Documentation
> "I just refactored the Backend. Run workflow 03."

**Action**:
1.  **Log**: AI appends "Documentation Update" to Progress Logs.
2.  **Generate**: AI re-writes `README.md`, `backend/README.md`, `frontend/README.md`.
3.  **Complete**: AI ticks `[x]` in the log.

### 4. System Cleanup
> "The project plans are getting messy. Run workflow 04."

**Action**:
1.  AI deletes old logs/temp files.
2.  AI updates Architecture docs.
3.  AI triggers Workflow 03 to regenerate READMEs.
