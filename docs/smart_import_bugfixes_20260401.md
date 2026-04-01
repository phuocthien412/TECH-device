# Smart Import - Bug Fixes & Refinements (01/04/2026)

This document summarizes the critical bugs fixed in the **Smart Import** (SRL Module) and the root causes associated with parsing complex Excel files using `exceljs`.

## 1. Crash `.trim() is not a function`
**Symptom**: The application crashed unexpectedly (Blank white screen or error boundary trigger) when a user attempted to upload an Excel file containing pure numeric data or `null`/`undefined` cells.
**Root Cause**: Attempting to call `.trim()` on non-string data types (e.g., `Number()` or `undefined`). 
**Solution**:
- All potential `String` fields (Note, Category, Brand, etc.) are now safely wrapped with `String(value || '')` or strictly checked before `trim()` is called across `excelParser.ts`, `srlDeviceHelpers.ts`, and `ExportExcel.tsx`.

## 2. Invalid Date Appears in Text Columns (Ghi chú / Note)
**Symptom**: Valid formula results like `"Còn hạn"` or `"Sắp hết hạn"` were incorrectly parsed and displayed as `"Invalid Date"`.
**Root Cause**: `exceljs`'s formula evaluation engine occasionally misinterpreted string results as Date objects, or the results were incorrectly coerced into a JS `Date`, which resulted in an `Invalid Date` object. Calling `.toISOString()` on this object caused errors or printed the literal string `"Invalid Date"`.
**Solution**:
- Added robust `Date` checking to ensure `!isNaN(date.getTime())`.
- Prevented the literal string `"Invalid Date"` from ever surfacing by mapping it back to an empty string `""` in the Note column processor.

## 3. Unrecognized Date Formats (`1-Dec-2025`)
**Symptom**: English text-based abbreviated dates (e.g., `1-Dec-2025`) failed to parse into the standard `YYYY-MM-DD` database format.
**Root Cause**: The built-in regular expression in `normalizeExcelDate` only supported purely numeric dates (e.g., `YYYY-MM-DD` or `DD/MM/YYYY`).
**Solution**:
- Introduced a `MONTH_MAP` dictionary to translate 3-letter English month abbreviations (`Jan`, `Feb`, ..., `Dec`) into numeric values (`01`, `02`, ..., `12`), restoring native support for textual date formulas.

## 4. Date Rendered as `Mon Nov 30 2026 07:00:00 GMT+0700`
**Symptom**: Intermittently, certain Date cells were rendered in the Smart Import preview table as entirely unformatted, long JavaScript string objects.
**Root Cause**: 
1. `instanceof Date` often fails in modern JS frontends when data crosses iframe or memory context boundaries (e.g., Web Workers or deep proxies). This caused actual Date objects to fall back to `cell.text`.
2. `cell.text` produced the long unformatted string. `normalizeExcelDate` didn't recognize this long string with its regex, so it returned it verbatim.
**Solution**:
- Upgraded Date detection from `instanceof Date` to `Object.prototype.toString.call(value) === '[object Date]'`.
- Added a final fallback in `normalizeExcelDate`: If a string is encountered, throw it into `new Date()` natively. If it parses correctly, return the `YYYY-MM-DD` slice.

## 5. Blank `Note` Columns for Formula Cells (`=IF(...)`)
**Symptom**: The Note column evaluating whether a device was "Còn hạn" (Active) or "Hết hạn" (Expired) frequently appeared entirely blank in the preview table despite working fine in Excel.
**Root Cause**: 
The Excel formula was `=IF(K2="","", IF(K2 < TODAY(), "Hết hạn", IF(K2 <= TODAY()+30, "Sắp hết hạn", "Còn hạn")))`. 
`TODAY()` is a **Volatile Function** in Microsoft Excel. Volatile functions change globally and continuously. Because of this, when Excel saves the document, it does not cache the static evaluation result of that cell. When `exceljs` reads the file, it finds `result: undefined`.
**Solution**:
- Implemented heuristic logic to detect this specific pattern. If the Note column comes back empty, but `isFormula` is true (or we can see there is an `End Date`), the Frontend leverages its own `getDaysRemaining()` function to instantly compute and rebuild the "Hết hạn" / "Sắp hết hạn" / "Còn hạn" statuses natively before displaying it to the user.
