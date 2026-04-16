# Goal Description

The objective of Phase 6 is to extend the modularization and file-size optimization strategies applied in Phase 5 to the `cmp` (admin) module. We will reduce overly large files (e.g., `cmp_SmartImport.tsx` and `VisualSpecEditor.tsx`) to fit within the 300-400 line constraint by separating markup and utility logic into smaller, focused sub-components. Furthermore, we will audit the `cmp` module to eliminate any remnant manual `axios` API calls and ensure all data interactions correctly utilize React Query (`useQuery` and `useMutation`).

## Scope & Proposed Changes

### Component Sizing and Code Extraction

1.  **`src/modules/cmp/cmp_SmartImport.tsx` (Currently ~640 lines)**
    *   **Goal:** Extract inner visual components (e.g., File Dropzone, Import Preview Table) into their own sub-component files inside `src/modules/cmp/components/`.
    *   **Actions:**
        *   Extract parsing and file handling logic.
        *   Create `SmartImportDropzone.tsx` and `SmartImportTable.tsx`.
        *   Refactor the main layout to import and use these components.

2.  **`src/modules/cmp/components/VisualSpecEditor.tsx` (Currently ~570 lines)**
    *   **Goal:** Break down the complex visual spec editor logic.
    *   **Actions:**
        *   Extract specific spec card/group rendering into a `SpecGroupEditor.tsx`.
        *   Extract key/value array bindings to child components to minimize the parent file.

3.  **`src/modules/cmp/components/CategoryManager.tsx` and `BrandManager.tsx` (Currently ~400-450 lines)**
    *   **Goal:** Reduce footprint by offloading repetitive UI elements (such as creation/edit forms and tables) into `CategoryForm.tsx`, `BrandForm.tsx`, etc.
    *   **Actions:**
        *   Extract drawer/modal form contents.

### React Query Migration (Finalization)

*   Target: `cmp_SmartImport.tsx` and any related API calls.
*   **Actions:**
    *   Replace direct manual `axios` calls with `useMutation` hooks if they still exist.
    *   Ensure error handling, loading states, and toast notifications perfectly integrate with React Query lifecycle states (`onSuccess`, `onError`, `onSettled`).

## Verification Plan

### Automated/Manual Testing
1.  **Functional:** Verify that Excel file import in the Smart Import component functions normally and accurately binds JSON.
2.  **UI/UX:** Ensure the Visual Spec Editor correctly adds, removes, and shifts array index fields upon extraction.
3.  **State Management:** Confirm all data tables properly refetch fresh data on cache invalidation after an edit, delete, or bulk import operation via React Query.
