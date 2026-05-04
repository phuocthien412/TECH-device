// src/utils/excelParser.ts
// Excel Parser for Horizontal Format (Column A = keys, Columns B+ = devices)
// Migrated from xlsx to exceljs

import type { Worksheet, CellValue } from 'exceljs';
import { detectBrandFromModel, detectCategoryFromModel, detectSla } from './analyticsConstants';

// Dynamic import helper
const loadExcelJS = async () => {
    const ExcelJS = await import('exceljs');
    return ExcelJS.default || ExcelJS;
};

interface ExcelRow {
    key: string;
    values: (string | number | null)[];
}

interface DeviceRawData {
    general_info?: Record<string, string>;
    specifications?: Array<{
        category: string;
        attributes: Array<{
            key: string;
            value: string;
        }>;
    }>;
}

export interface ContractTrackingDevice {
    name: string;
    specs: Record<string, unknown>;
    raw_data: Record<string, unknown>;
}

type RowValue = string | number | null | Date;

const CONTRACT_FIELD_MAP: Record<string, string> = {
    contract_id: 'Contract ID',
    deal_name: 'Deal Name',
    enduser: 'End User',
    name_pic: 'Customer PIC',
    email: 'Customer Email',
    phone: 'Customer Phone',
    si: 'SI',
    name_pic_si: 'SI PIC',
    email_si: 'SI Email',
    phone_si: 'SI Phone',
    distributor: 'Distributor',
    email_distributor: 'Distributor Email'
};

const DEVICE_FIELD_MAP: Record<string, string> = {
    contract_id: 'Contract ID',
    deal_name: 'Deal Name',
    si: 'SI',
    ap_branch_cntlr: 'AP Branch Controller',
    product_model: 'Product Model',
    serial_number: 'Serial Number',
    quantity: 'Quantity',
    service_level_agreement_sla: 'Service Level Agreement',
    year: 'Maintenance Year',
    sla: 'SLA',
    start_date: 'Start Date',
    end_date: 'End Date',
    start_date_dd_mm_yyyy: 'Start Date',
    end_date_dd_mm_yyyy: 'End Date',
    note: 'Note'
};

const padNumber = (value: number): string => String(value).padStart(2, '0');

const normalizeHeader = (header: string): string =>
    header
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '');

const getCellValue = (cellValue: CellValue): RowValue => {
    if (cellValue === null || cellValue === undefined) return null;

    if (typeof cellValue === 'object') {
        const obj = cellValue as {
            richText?: Array<{ text: string }>;
            text?: string;
            formula?: string;
            result?: unknown;
        };

        // Rich text
        if ('richText' in cellValue && Array.isArray(obj.richText)) {
            return obj.richText.map(r => r.text).join('');
        }

        // Hyperlink
        if ('text' in cellValue && typeof obj.text === 'string') {
            return obj.text;
        }

        // Formula
        if ('formula' in cellValue) {
            // Ưu tiên result nếu có
            const result = obj.result;
            if (result !== undefined && result !== null) {
                // Check if result is an error object
                if (typeof result === 'object' && result !== null && 'error' in result) return null;
                return result as string | number | Date;
            }
            // Không stringify formula nữa → coi như empty
            return null;
        }

        // Date object (ExcelJS đôi khi wrap)
        if (cellValue instanceof Date || Object.prototype.toString.call(cellValue) === '[object Date]') {
            return cellValue as Date;
        }

        // Fallback an toàn
        return null;
    }

    // Handle potential stringified JSON (defensive coding for weird extraction cases)
    if (typeof cellValue === 'string') {
        const trimmed = cellValue.trim();
        // Rich Text JSON string
        if (trimmed.startsWith('{"richText":')) {
            try {
                const parsed = JSON.parse(trimmed);
                if (Array.isArray(parsed.richText)) {
                    return parsed.richText.map((r: { text: string }) => r.text).join('');
                }
            } catch {
                // ignore error, return original string
            }
        }

        // Formula JSON string
        if (trimmed.startsWith('{"formula":')) {
            try {
                const parsed = JSON.parse(trimmed);
                // If result is present in JSON
                if (parsed.result !== undefined && parsed.result !== null) {
                    return parsed.result;
                }
                // If only formula is present without result, return null to avoid showing raw formula JSON
                return null;
            } catch {
                // ignore
            }
        }
    }

    return cellValue as string | number;
};

const cleanCellValue = (value: RowValue): string | number | Date | undefined => {
    if (value === null || value === undefined) return undefined;
    if (typeof value === 'string') {
        const trimmed = value.trim();
        return trimmed === '' ? undefined : trimmed;
    }
    return value;
};

// Date helper for ExcelJS
const MONTH_MAP: Record<string, string> = {
    jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
    jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
};

const normalizeExcelDate = (value: unknown): string | undefined => {
    if (value === null || value === undefined || value === '') return undefined;

    if (value instanceof Date || Object.prototype.toString.call(value) === '[object Date]') {
        const d = value as Date;
        if (!isNaN(d.getTime())) {
            return d.toISOString().slice(0, 10);
        }
        return undefined;
    }

    // Convert Excel serial date
    if (typeof value === 'number') {
        const date = new Date(Math.round((value - 25569) * 86400 * 1000));
        if (!isNaN(date.getTime())) {
            return date.toISOString().slice(0, 10);
        }
        return undefined;
    }

    if (typeof value === 'string') {
        const trimmed = value.trim();
        if (!trimmed) return undefined;
        // Check standard format YYYY-MM-DD
        if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

        // Check DD-MMM-YYYY (e.g. 1-Dec-2025) or DD/MM/YYYY
        const parts = trimmed.split(/[-/\s]/);
        if (parts.length === 3) {
            let [d, m, y] = parts;
            
            // Handle month names (Jan, Feb...)
            const mLower = m.toLowerCase();
            const monthVal = MONTH_MAP[mLower] || MONTH_MAP[mLower.substring(0, 3)];
            if (monthVal) m = monthVal;

            const dNum = Number(d);
            const mNum = Number(m);
            const yNum = Number(y);

            // Case: DD-MM-YYYY (parts[2] is year)
            if (!isNaN(yNum) && yNum > 1900) {
                if (!isNaN(dNum) && !isNaN(mNum)) {
                    return `${yNum}-${padNumber(mNum)}-${padNumber(dNum)}`;
                }
            } 
            // Case: YYYY-MM-DD (parts[0] is year)
            else if (!isNaN(dNum) && dNum > 1900) {
                if (!isNaN(mNum) && !isNaN(yNum)) {
                    return `${dNum}-${padNumber(mNum)}-${padNumber(yNum)}`;
                }
            }
        }

        // Final fallback: try native JS parsing for long strings (e.g. "Tue Dec 22 2026 07:00:00 GMT+0700")
        const parsedDate = new Date(trimmed);
        if (!isNaN(parsedDate.getTime())) {
            return parsedDate.toISOString().slice(0, 10);
        }

        return trimmed; // Return original string if it's not a numeric date
    }
    return undefined;
};


// Using simpler extraction for specific needs
const extractSheetData = (sheet: Worksheet): RowValue[][] => {
    const data: RowValue[][] = [];
    sheet.eachRow((row) => {
        // Convert row to array starting from index 1 -> 0
        const rowData: RowValue[] = [];
        // row.values is weird in ExcelJS, it might be object or array
        // It's safer to iterate cells
        // We need all columns including empty ones in between
        // Find max column index used in this row
        let lastColIndex = 0;
        row.eachCell((_cell, colNumber) => {
            if (colNumber > lastColIndex) lastColIndex = colNumber;
        });

        for (let i = 1; i <= lastColIndex; i++) {
            const cell = row.getCell(i);
            const val = getCellValue(cell.value);
            // If it's a formula, .value.result might be empty, so we fallback to .text (the displayed value)
            rowData.push((val === null || val === undefined || val === '') ? cell.text : val);
        }
        data.push(rowData);
    });
    return data;
};

const buildNormalizedRows = (rawRows: RowValue[][]): Array<Record<string, RowValue>> => {
    if (!rawRows.length) return [];
    const headers = rawRows[0].map(cell => normalizeHeader(String(cell || '')));

    return rawRows
        .slice(1)
        .map(row => {
            const normalizedRow: Record<string, RowValue> = {};
            headers.forEach((header, index) => {
                if (!header) return;
                const cleaned = cleanCellValue(row[index]);
                if (cleaned !== undefined) {
                    normalizedRow[header] = cleaned;
                }
            });
            return normalizedRow;
        })
        .filter(row => Object.keys(row).length > 0);
};

const mapRowByConfig = (
    row: Record<string, RowValue>,
    map: Record<string, string>
): Record<string, RowValue> => {
    const mapped: Record<string, RowValue> = {};
    Object.entries(row).forEach(([key, value]) => {
        const targetKey = map[key];
        if (targetKey) {
            mapped[targetKey] = value;
        }
    });
    return mapped;
};

const getDaysRemaining = (endDateValue: string | Date | undefined): number | null => {
    if (!endDateValue) return null;
    const end = new Date(String(endDateValue));
    if (Number.isNaN(end.getTime())) return null;
    const today = new Date();
    const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    const diffMs = end.getTime() - todayUTC;
    return Math.floor(diffMs / (1000 * 60 * 60 * 24));
};

const computeStatusFromEndDate = (endDate?: unknown): string | undefined => {
    if (!endDate) return undefined;
    const days = getDaysRemaining(endDate as string);
    if (days === null) return undefined;
    if (days < 0) return 'expired';
    if (days <= 30) return 'expiring';
    return 'active';
};

// V1 Parser
export function parseExcelToDevices(file: File): Promise<DeviceRawData[]> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = async (e) => {
            try {
                const data = e.target?.result as ArrayBuffer;
                if (!data) {
                    reject(new Error('Failed to read file'));
                    return;
                }

                const ExcelJS = await loadExcelJS();
                const workbook = new ExcelJS.Workbook();
                await workbook.xlsx.load(data);

                const worksheet = workbook.getWorksheet(1); // Get first worksheet
                if (!worksheet) {
                    reject(new Error('No worksheet found'));
                    return;
                }

                const rows: ExcelRow[] = [];

                // Iterate rows
                worksheet.eachRow((row, _rowNumber) => {
                    // Column 1 is key
                    const keyCell = row.getCell(1);
                    const key = String(getCellValue(keyCell.value) || '').trim();
                    if (!key) return;

                    const values: (string | number | null)[] = [];
                    // Start from column 2
                    // We need to know max columns to iterate properly for devices
                    // Or we just iterate until we stop finding values?
                    // Better to iterate a reasonable amount or track max columns in sheet


                    // Let's assume devices are continuously in columns
                    // We need to inspect the max col index of the sheet to be safe?
                    // Or just iterate cells in row.

                    // For V1, the original logic was: rows[0] is key, rows[1...] are values
                    // We need to preserve the sparse structure if some devices have values and others don't

                    // Let's determine max cols from the worksheet
                    const maxCols = worksheet.columnCount;

                    for (let c = 2; c <= maxCols; c++) {
                        const cellVal = getCellValue(row.getCell(c).value);
                        // Convert to string/number/null normalized
                        const normalizedVal = cellVal !== null && cellVal !== undefined ? String(cellVal).trim() : '';
                        values[c - 2] = normalizedVal; // Store at index 0..N for devices
                    }

                    rows.push({ key, values });
                });

                if (rows.length === 0) {
                    reject(new Error('No valid data rows found'));
                    return;
                }

                // Determine number of devices (max number of columns with data)
                const numDevices = Math.max(...rows.map(r => r.values.length), 0);

                if (numDevices === 0) {
                    reject(new Error('No device data found in columns B+'));
                    return;
                }

                const devices: DeviceRawData[] = [];
                for (let deviceIndex = 0; deviceIndex < numDevices; deviceIndex++) {
                    const device = convertRowsToDevice(rows, deviceIndex);
                    if (device) devices.push(device);
                }

                resolve(devices);
            } catch (error) {
                reject(error);
            }
        };

        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsArrayBuffer(file);
    });
}


function convertRowsToDevice(rows: ExcelRow[], deviceIndex: number): DeviceRawData | null {
    const general_info: Record<string, string> = {};
    const specifications: Array<{
        category: string;
        attributes: Array<{ key: string; value: string }>;
    }> = [];

    let currentCategory: string | null = null;
    let currentAttributes: Array<{ key: string; value: string }> = [];

    const generalInfoFields = [
        'product', 'part number', 'switch type', 'network os',
        'routing / switching', 'description', 'product type',
        'brand', 'price'
    ];

    for (const row of rows) {
        const key = row.key;
        const value = String(row.values[deviceIndex] || '').trim();

        if (!value) continue;

        const isCategory = detectCategoryFromModel(key);

        if (isCategory) {
            if (currentCategory && currentAttributes.length > 0) {
                specifications.push({
                    category: currentCategory,
                    attributes: currentAttributes
                });
            }
            currentCategory = key;
            currentAttributes = [];
        } else {
            const keyLower = key.toLowerCase();
            const isGeneralInfo = generalInfoFields.some(field =>
                keyLower.includes(field.toLowerCase())
            );

            if (isGeneralInfo) {
                general_info[key] = value;
            } else {
                if (!currentCategory) {
                    currentCategory = 'General';
                }
                currentAttributes.push({
                    key: key,
                    value: value
                });
            }
        }
    }

    if (currentCategory && currentAttributes.length > 0) {
        specifications.push({
            category: currentCategory,
            attributes: currentAttributes
        });
    }

    if (!general_info['Product'] && !general_info['product']) {
        const firstValue = rows.find(r => r.values[deviceIndex])?.values[deviceIndex];
        if (firstValue) {
            general_info['Product'] = String(firstValue);
        } else {
            general_info['Product'] = 'Unknown Device';
        }
    }

    if (general_info['product']) {
        general_info['Product'] = general_info['product'];
        delete general_info['product'];
    }

    return {
        general_info: Object.keys(general_info).length > 0 ? general_info : undefined,
        specifications: specifications.length > 0 ? specifications : undefined
    };
}

// V2 Parser
export function parseExcelToDevicesV2(file: File): Promise<DeviceRawData[]> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = async (e) => {
            try {
                const data = e.target?.result as ArrayBuffer;
                if (!data) {
                    reject(new Error('Failed to read file'));
                    return;
                }

                const ExcelJS = await loadExcelJS();
                const workbook = new ExcelJS.Workbook();
                await workbook.xlsx.load(data);

                const worksheet = workbook.getWorksheet(1);
                if (!worksheet) {
                    reject(new Error('File Excel không có sheet nào'));
                    return;
                }

                const rows: Array<{ key: string; keyHasNoSpaces: boolean; values: (string | number | null)[] }> = [];
                const maxCols = worksheet.columnCount; // This includes header cols probably

                worksheet.eachRow((row, _rowNumber) => {
                    const keyCell = row.getCell(1);
                    // Use RichText processing if needed by getCellValue
                    let key = String(getCellValue(keyCell.value) || '').trim();
                    if (!key) return; // Skip rows with empty key

                    const keyHasNoSpaces = !key.includes(' ');

                    const values: (string | number | null)[] = [];
                    for (let c = 2; c <= maxCols; c++) {
                        const cellVal = getCellValue(row.getCell(c).value);
                        values.push(cellVal !== null && cellVal !== undefined ? String(cellVal).trim() : '');
                    }

                    rows.push({ key, keyHasNoSpaces, values });
                });

                if (rows.length === 0) {
                    reject(new Error('No valid data rows found'));
                    return;
                }

                const numDevices = Math.max(...rows.map(r => r.values.length), 0);
                if (numDevices === 0) {
                    reject(new Error('No device data found in columns B+'));
                    return;
                }

                const devices: DeviceRawData[] = [];
                for (let deviceIndex = 0; deviceIndex < numDevices; deviceIndex++) {
                    const device = convertRowsToDeviceV2(rows, deviceIndex);
                    if (device) devices.push(device);
                }

                resolve(devices);

            } catch (error) {
                console.error('Error in parseExcelToDevicesV2:', error);
                const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
                reject(new Error(`Lỗi xử lý file Excel: ${errorMessage}`));
            }
        };

        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsArrayBuffer(file);
    });
}

function convertRowsToDeviceV2(
    rows: Array<{ key: string; keyHasNoSpaces: boolean; values: (string | number | null)[] }>,
    deviceIndex: number
): DeviceRawData | null {
    const general_info: Record<string, string> = {};
    const specifications: Array<{
        category: string;
        attributes: Array<{ key: string; value: string }>;
    }> = [];

    let currentCategory: string | null = null;
    let currentAttributes: Array<{ key: string; value: string }> = [];

    const generalInfoFields = [
        'product', 'category', 'type', 'brand', 'price', 'description', 'site'
    ];

    const categoryPatterns = [
        /^physical properties$/i,
        /^dimensions$/i,
        /^weight$/i,
        /^management$/i,
        /^ports?$/i,
        /^port types?$/i,
        /^wireless$/i,
        /^hardware$/i,
        /^antenna$/i,
        /^power$/i,
        /^power supplies?$/i,
        /^memory and processor$/i,
        /^mounting$/i,
        /^performance$/i,
        /^electrical characteristics$/i,
        /^specifications?$/i
    ];
    const ALLOWED_FIELDS = new Set([
        'product', 'category', 'type', 'brand', 'price', 'description', 'site',
        'number of radios', 'mimo + spatial streams', 'spatial streams',
        'ports', 'wi-fi alliance certification',
        'memory and processor', 'mac address table size',
        'maximum power rating', 'power inputs',
        'antenna connector', 'antenna',
        'number of internal antennas', 'number of external antennas',
        'dimensions', 'weight',
        'class', 'poe class'
    ]);

    for (const row of rows) {
        const key = row.key;
        const value = String(row.values[deviceIndex] || '').trim();
        const keyLower = key.toLowerCase();

        // Always identify categories to maintain structure
        const isKnownCategory = categoryPatterns.some(pattern => pattern.test(key));
        const isCategory = (row.keyHasNoSpaces || isKnownCategory) && !value;

        if (isCategory) {
            if (currentCategory && currentAttributes.length > 0) {
                specifications.push({
                    category: currentCategory,
                    attributes: currentAttributes
                });
            }
            currentCategory = key;
            currentAttributes = [];
        } else if (value) {
            // STRICT FILTERING: Only allow keys in the whitelist
            // 'Product' is special, handled at the end if missing, but should be allowed here if found
            if (!ALLOWED_FIELDS.has(keyLower)) {
                continue;
            }

            const isGeneralInfo = generalInfoFields.some(field =>
                keyLower.includes(field.toLowerCase())
            );

            if (isGeneralInfo) {
                general_info[key] = value;
            } else {
                if (!currentCategory) {
                    currentCategory = 'General';
                }
                currentAttributes.push({
                    key: key,
                    value: value
                });
            }
        }
    }

    if (currentCategory && currentAttributes.length > 0) {
        specifications.push({
            category: currentCategory,
            attributes: currentAttributes
        });
    }

    if (!general_info['Product'] && !general_info['product']) {
        const firstValue = rows.find(r => r.values[deviceIndex])?.values[deviceIndex];
        if (firstValue) {
            general_info['Product'] = String(firstValue);
        } else {
            general_info['Product'] = `Device ${deviceIndex + 1}`;
        }
    }

    if (general_info['product']) {
        general_info['Product'] = general_info['product'];
        delete general_info['product'];
    }

    return {
        general_info: Object.keys(general_info).length > 0 ? general_info : undefined,
        specifications: specifications.length > 0 ? specifications : undefined
    };
}


// --- Refactored Contract Tracking Logic ---

interface ParsingState {
    lastContractId: string;
    lastDealName: string;
    lastSi: string;
    lastStartDate?: string;
    lastEndDate?: string;
    lastFullSla?: string;
    lastShortSla?: string;
    lastMaintenanceYear?: string;
}

const createParsingState = (): ParsingState => ({
    lastContractId: '',
    lastDealName: '',
    lastSi: ''
});



const processTrackingRow = (
    row: Record<string, RowValue>,
    state: ParsingState,
    contractMap: Record<string, Record<string, RowValue>>
): ContractTrackingDevice | null => {
    const mappedRow = mapRowByConfig(row, DEVICE_FIELD_MAP);

    // Check if row has enough info to be a device or a contract header
    const hasDeviceInfo =
        Boolean(mappedRow['Product Model']) ||
        Boolean(mappedRow['Serial Number']) ||
        Boolean(mappedRow['Quantity']);

    if (!hasDeviceInfo && !mappedRow['Contract ID']) return null;

    // 1. Maintain Context (Contract ID & Simple Fill-downs)
    if (mappedRow['Contract ID']) {
        const newContractId = String(mappedRow['Contract ID']);
        if (newContractId !== state.lastContractId) {
            // New contract block detected -> Reset localized state
            state.lastContractId = newContractId;
            state.lastStartDate = undefined;
            state.lastEndDate = undefined;
            state.lastFullSla = undefined;
            state.lastShortSla = undefined;
            state.lastMaintenanceYear = undefined;
        }
    } else if (state.lastContractId) {
        mappedRow['Contract ID'] = state.lastContractId;
    }

    if (mappedRow['Deal Name']) {
        state.lastDealName = String(mappedRow['Deal Name']);
    } else if (state.lastDealName) {
        mappedRow['Deal Name'] = state.lastDealName;
    }

    if (mappedRow['SI']) {
        state.lastSi = String(mappedRow['SI']);
    } else if (state.lastSi) {
        mappedRow['SI'] = state.lastSi;
    }

    // 2. Handle Dates & SLA (Fill-down logic)
    const currentStartDate = normalizeExcelDate(mappedRow['Start Date']);
    const currentEndDate = normalizeExcelDate(mappedRow['End Date']);
    const currentFullSla = mappedRow['Service Level Agreement'] as string | undefined;
    const currentProvidedShortSla = mappedRow['SLA'] as string | undefined;
    const currentMaintenanceYear = mappedRow['Maintenance Year'];

    // Update State
    if (currentStartDate) state.lastStartDate = currentStartDate;
    if (currentEndDate) state.lastEndDate = currentEndDate;
    if (currentFullSla) state.lastFullSla = currentFullSla;
    if (currentProvidedShortSla) state.lastShortSla = currentProvidedShortSla;
    if (currentMaintenanceYear) state.lastMaintenanceYear = String(currentMaintenanceYear);

    // Resolve Values (Current or Last Known)
    const resolvedStartDate = currentStartDate || state.lastStartDate;
    const resolvedEndDate = currentEndDate || state.lastEndDate;
    const resolvedFullSla = currentFullSla || state.lastFullSla;
    const resolvedYear = currentMaintenanceYear || state.lastMaintenanceYear;
    
    // Resolve Short SLA with smart detection
    let resolvedShortSla = currentProvidedShortSla || state.lastShortSla;
    if ((!resolvedShortSla || resolvedShortSla.toLowerCase() === 'next businessday') && resolvedFullSla) {
        const detected = detectSla(resolvedFullSla);
        // If detected is meaningful but current is empty, or if we want to ensure full name
        if (detected) resolvedShortSla = detected;
    }

    // Calculate Note (Force string and handle Invalid Date objects)
    // Check multiple possible keys including raw ones from normalized headers
    const excelNote = mappedRow['Note'] || mappedRow['note'] || row['note'] || row['Note'];
    let excelNoteStr = '';
    
    if (excelNote instanceof Date) {
        if (!isNaN(excelNote.getTime())) {
            excelNoteStr = excelNote.toISOString().slice(0, 10);
        } else {
            // If it's an invalid date, it's likely a string result mis-tagged as Date by ExcelJS
            // We ignore it to avoid showing "Invalid Date"
            excelNoteStr = '';
        }
    } else {
        excelNoteStr = (excelNote !== null && excelNote !== undefined) ? String(excelNote) : '';
    }

    // Protection against the literal string "Invalid Date"
    if (excelNoteStr === 'Invalid Date') excelNoteStr = '';

    const isFormula = excelNoteStr.trim().startsWith('=');
    let manualNote = (excelNoteStr && !isFormula) ? excelNoteStr : '';

    // If Note is empty (e.g. because it's a volatile formula using TODAY() which Excel doesn't cache)
    // We recreate the logic: IF(End Date < TODAY(), "Hết hạn", IF(End Date <= TODAY()+30, "Sắp hết hạn", "Còn hạn"))
    if (!manualNote && resolvedEndDate) {
        const days = getDaysRemaining(resolvedEndDate);
        if (days !== null) {
            if (days < 0) manualNote = "Hết hạn";
            else if (days <= 30) manualNote = "Sắp hết hạn";
            else manualNote = "Còn hạn";
        }
    }

    const resolvedNote = manualNote;

    // 3. Construct Specs
    const contractInfo = mappedRow['Contract ID'] ? contractMap[String(mappedRow['Contract ID'])] || {} : {};
    const specs: Record<string, unknown> = {};

    const pushSpec = (key: string, value: unknown) => {
        if (value === null || value === undefined) return;
        
        let finalValue = value;
        if (value instanceof Date || Object.prototype.toString.call(value) === '[object Date]') {
            const d = value as Date;
            if (!isNaN(d.getTime())) {
                finalValue = d.toISOString().slice(0, 10);
            } else {
                return;
            }
        }
        
        if (typeof finalValue === 'string' && finalValue.trim() === '') return;
        specs[key] = finalValue;
    };

    // Contract & Customer Info
    pushSpec('Contract ID', mappedRow['Contract ID']);
    pushSpec('Deal Name', mappedRow['Deal Name'] ?? contractInfo['Deal Name']);
    pushSpec('End User', contractInfo['End User']);
    pushSpec('Customer PIC', contractInfo['Customer PIC']);
    pushSpec('Customer Email', contractInfo['Customer Email']);
    pushSpec('Customer Phone', contractInfo['Customer Phone']);

    // SI & Distributor Info
    pushSpec('SI', mappedRow['SI'] ?? contractInfo['SI']);
    pushSpec('SI PIC', contractInfo['SI PIC']);
    pushSpec('SI Email', contractInfo['SI Email']);
    pushSpec('SI Phone', contractInfo['SI Phone']);
    pushSpec('Distributor', contractInfo['Distributor']);
    pushSpec('Distributor Email', contractInfo['Distributor Email']);

    // Device Info
    pushSpec('AP Branch Controller', mappedRow['AP Branch Controller']);
    pushSpec('Product Model', mappedRow['Product Model']);
    const detectedBrand = detectBrandFromModel(mappedRow['Product Model'] as string);
    const detectedCategory = detectCategoryFromModel(mappedRow['Product Model'] as string);
    pushSpec('Brand', detectedBrand);
    pushSpec('Category', detectedCategory);
    pushSpec('Serial Number', mappedRow['Serial Number']);
    pushSpec('Quantity', mappedRow['Quantity']);

    // Maintenance Info
    pushSpec('Service Level Agreement', resolvedFullSla);
    pushSpec('SLA', resolvedShortSla); 
    pushSpec('Maintenance Year', resolvedYear);
    pushSpec('Start Date', resolvedStartDate);
    pushSpec('End Date', resolvedEndDate);
    pushSpec('Note', resolvedNote);

    const status = computeStatusFromEndDate(resolvedEndDate);
    if (status) pushSpec('status', status);

    const baseName =
        (mappedRow['Product Model'] as string) ||
        (mappedRow['Deal Name'] as string) ||
        (contractInfo['Deal Name'] as string) ||
        (mappedRow['Contract ID'] ? `Contract ${mappedRow['Contract ID']}` : 'Device');
    const serialSuffix = mappedRow['Serial Number'] ? ` - ${mappedRow['Serial Number']}` : '';
    const name = `${baseName}${serialSuffix}`.trim();

    return {
        name,
        specs,
        raw_data: {
            contract: contractInfo,
            device_row: { ...row, contract_id: mappedRow['Contract ID'] }
        }
    };
};

export function parseContractTrackingExcel(file: File): Promise<ContractTrackingDevice[]> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const data = e.target?.result as ArrayBuffer;
                if (!data) throw new Error('Failed to read file');

                const ExcelJS = await loadExcelJS();
                const workbook = new ExcelJS.Workbook();
                await workbook.xlsx.load(data);

                if (workbook.worksheets.length === 0) throw new Error('File Excel không có sheet nào');

                const contractSheet = workbook.worksheets.find(ws => ws.name.toLowerCase().includes('customer')) || workbook.worksheets[0];
                const deviceSheet = workbook.worksheets.find(ws => ws.name.toLowerCase().includes('device')) || workbook.worksheets[0];

                if (!deviceSheet) throw new Error('Không tìm thấy sheet Devices');

                const contractRows = buildNormalizedRows(extractSheetData(contractSheet));
                const deviceRows = buildNormalizedRows(extractSheetData(deviceSheet));

                if (deviceRows.length === 0) throw new Error('Không có dữ liệu thiết bị');

                // Build Contract Map
                const contractMap: Record<string, Record<string, RowValue>> = {};
                contractRows.forEach(row => {
                    const mapped = mapRowByConfig(row, CONTRACT_FIELD_MAP);
                    const contractId = String(mapped['Contract ID'] || row.contract_id || '').trim();
                    if (contractId) {
                        contractMap[contractId] = { ...mapped, 'Contract ID': contractId };
                    }
                });

                // Process Devices
                const state = createParsingState();
                const devices: ContractTrackingDevice[] = [];

                deviceRows.forEach(row => {
                    const device = processTrackingRow(row, state, contractMap);
                    if (device) devices.push(device);
                });

                resolve(devices);
            } catch (error) {
                console.error("Parse Error:", error);
                reject(error);
            }
        };
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsArrayBuffer(file);
    });
}
