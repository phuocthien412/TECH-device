// src/utils/excelParser.ts
// Excel Parser for Horizontal Format (Column A = keys, Columns B+ = devices)
// Migrated from xlsx to exceljs

import type { Worksheet, CellValue } from 'exceljs';
import { detectBrandFromModel, detectCategoryFromModel } from './analyticsConstants';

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

type RowValue = string | number | null;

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

const getCellValue = (cellValue: CellValue): string | number | null => {
    if (cellValue === null || cellValue === undefined) return null;
    if (typeof cellValue === 'object') {
        // Handle Rich Text or Hyperlinks
        if ('text' in cellValue) {
            return (cellValue as any).text;
        }
        if ('result' in cellValue) {
            return (cellValue as any).result; // Formula result
        }
        return JSON.stringify(cellValue);
    }
    return cellValue as string | number;
};

const cleanCellValue = (value: RowValue): string | number | undefined => {
    if (value === null || value === undefined) return undefined;
    if (typeof value === 'string') {
        const trimmed = value.trim();
        return trimmed === '' ? undefined : trimmed;
    }
    return value;
};

// Date helper for ExcelJS
// ExcelJS reads dates as Date objects if formatted correctly, or numbers.
const normalizeExcelDate = (value: unknown): string | undefined => {
    if (value === null || value === undefined || value === '') return undefined;

    if (value instanceof Date) {
        return value.toISOString().slice(0, 10);
    }

    if (typeof value === 'string') {
        const trimmed = value.trim();
        if (!trimmed) return undefined;
        // Check standard format YYYY-MM-DD
        if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
        // Check DD/MM/YYYY
        const parts = trimmed.split(/[-/]/);
        if (parts.length === 3) {
            // Assume format could be anything, but let's try standardizing
            // If parts[0] > 1000, YYYY-MM-DD
            if (Number(parts[0]) > 1900) return `${parts[0]}-${padNumber(Number(parts[1]))}-${padNumber(Number(parts[2]))}`;
            // If parts[2] > 1000, DD-MM-YYYY or MM-DD-YYYY. Assume DD-MM-YYYY
            if (Number(parts[2]) > 1900) return `${parts[2]}-${padNumber(Number(parts[1]))}-${padNumber(Number(parts[0]))}`;
        }
        return trimmed;
    }

    // If it's a number (Excel serial date), we might need manual conversion if ExcelJS didn't parse it
    // But usually ExcelJS returns Date objects for date cells. 
    // If it returns a number?
    return String(value);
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
            rowData.push(getCellValue(row.getCell(i).value));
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

const computeStatusFromEndDate = (endDate?: unknown): string | undefined => {
    if (!endDate) return undefined;
    const parsed = new Date(String(endDate));
    if (Number.isNaN(parsed.getTime())) return undefined;
    const today = new Date();
    const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    const diffMs = parsed.getTime() - todayUTC;
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (days < 0) return 'expired';
    if (days <= 90) return 'expiring';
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

    // Strict Whitelist based on user request - Updated to match DEVICE_JSON_STANDARD_3.txt
    const ALLOWED_FIELDS = new Set([
        'product', 'category', 'type', 'brand', 'price', 'description', 'site',
        'number of radios', 'mimo + spatial streams', 'spatial streams',
        'ports', 'wi-fi alliance certification',
        'memory and processor', 'mac address table size',
        'maximum power rating', 'power inputs',
        'antenna connector', 'antenna',
        'number of internal antennas', 'number of external antennas',
        'dimensions', 'weight'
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


// Contract Tracking Parser
export function parseContractTrackingExcel(file: File): Promise<ContractTrackingDevice[]> {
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

                if (workbook.worksheets.length === 0) {
                    reject(new Error('File Excel không có sheet nào'));
                    return;
                }

                // Find sheets
                const contractSheet = workbook.worksheets.find(ws => ws.name.toLowerCase().includes('customer')) || workbook.worksheets[0];
                const deviceSheet = workbook.worksheets.find(ws => ws.name.toLowerCase().includes('device')) || workbook.worksheets[0];

                if (!deviceSheet) {
                    reject(new Error('Không tìm thấy sheet Devices trong file Excel'));
                    return;
                }

                // Extract data using updated helpers
                const contractRows = buildNormalizedRows(extractSheetData(contractSheet));
                const deviceRows = buildNormalizedRows(extractSheetData(deviceSheet));

                if (deviceRows.length === 0) {
                    reject(new Error('Không có dòng thiết bị nào trong sheet Devices'));
                    return;
                }

                // Map contracts
                const contractMap: Record<string, Record<string, RowValue>> = {};
                contractRows.forEach(row => {
                    const mapped = mapRowByConfig(row, CONTRACT_FIELD_MAP);
                    const contractId = String(mapped['Contract ID'] || row.contract_id || '').trim();
                    if (!contractId) return;
                    contractMap[contractId] = {
                        ...mapped,
                        'Contract ID': contractId
                    };
                });

                const devices: ContractTrackingDevice[] = [];
                let lastContractId = '';
                let lastDealName = '';
                let lastSi = '';

                deviceRows.forEach(row => {
                    const rawDeviceRow = { ...row };
                    const mappedRow = mapRowByConfig(row, DEVICE_FIELD_MAP);

                    const hasDeviceInfo =
                        Boolean(mappedRow['Product Model']) ||
                        Boolean(mappedRow['Serial Number']) ||
                        Boolean(mappedRow['Service Level Agreement']) ||
                        Boolean(mappedRow['Quantity']);

                    if (!hasDeviceInfo) return;

                    if (mappedRow['Contract ID']) {
                        lastContractId = String(mappedRow['Contract ID']);
                    } else if (lastContractId) {
                        mappedRow['Contract ID'] = lastContractId;
                    }

                    if (mappedRow['Deal Name']) {
                        lastDealName = String(mappedRow['Deal Name']);
                    } else if (lastDealName) {
                        mappedRow['Deal Name'] = lastDealName;
                    }

                    if (mappedRow['SI']) {
                        lastSi = String(mappedRow['SI']);
                    } else if (lastSi) {
                        mappedRow['SI'] = lastSi;
                    }

                    const contractInfo = mappedRow['Contract ID'] ? contractMap[String(mappedRow['Contract ID'])] || {} : {};

                    const startDate = normalizeExcelDate(mappedRow['Start Date']);
                    const endDate = normalizeExcelDate(mappedRow['End Date']);

                    const specs: Record<string, unknown> = {};
                    const pushSpec = (key: string, value: unknown) => {
                        if (value === null || value === undefined) return;
                        if (typeof value === 'string' && value.trim() === '') return;
                        specs[key] = value;
                    };

                    pushSpec('Contract ID', mappedRow['Contract ID']);
                    pushSpec('Deal Name', mappedRow['Deal Name'] ?? contractInfo['Deal Name']);
                    pushSpec('End User', contractInfo['End User']);
                    pushSpec('Customer PIC', contractInfo['Customer PIC']);
                    pushSpec('Customer Email', contractInfo['Customer Email']);
                    pushSpec('Customer Phone', contractInfo['Customer Phone']);
                    pushSpec('SI', mappedRow['SI'] ?? contractInfo['SI']);
                    pushSpec('AP Branch Controller', mappedRow['AP Branch Controller']);
                    pushSpec('SI PIC', contractInfo['SI PIC']);
                    pushSpec('SI Email', contractInfo['SI Email']);
                    pushSpec('SI Phone', contractInfo['SI Phone']);
                    pushSpec('Distributor', contractInfo['Distributor']);
                    pushSpec('Distributor Email', contractInfo['Distributor Email']);
                    pushSpec('Product Model', mappedRow['Product Model']);
                    const detectedBrand = detectBrandFromModel(mappedRow['Product Model'] as string);
                    const detectedCategory = detectCategoryFromModel(mappedRow['Product Model'] as string);
                    pushSpec('Brand', detectedBrand);
                    pushSpec('Category', detectedCategory);
                    pushSpec('Serial Number', mappedRow['Serial Number']);
                    pushSpec('Quantity', mappedRow['Quantity']);
                    pushSpec('Service Level Agreement', mappedRow['Service Level Agreement']);
                    pushSpec('Maintenance Year', mappedRow['Maintenance Year']);
                    pushSpec('SLA', mappedRow['SLA'] || mappedRow['Service Level Agreement']);
                    pushSpec('Start Date', startDate);
                    pushSpec('End Date', endDate);
                    const status = computeStatusFromEndDate(endDate);
                    if (status) {
                        pushSpec('status', status);
                    }
                    pushSpec('Note', mappedRow['Note']);

                    const baseName =
                        (mappedRow['Product Model'] as string) ||
                        (mappedRow['Deal Name'] as string) ||
                        (contractInfo['Deal Name'] as string) ||
                        (mappedRow['Contract ID'] ? `Contract ${mappedRow['Contract ID']}` : 'Device');
                    const serialSuffix = mappedRow['Serial Number'] ? ` - ${mappedRow['Serial Number']}` : '';
                    const name = `${baseName}${serialSuffix}`.trim();

                    devices.push({
                        name,
                        specs,
                        raw_data: {
                            contract: contractInfo,
                            device_row: { ...rawDeviceRow, contract_id: mappedRow['Contract ID'] }
                        }
                    });
                });

                resolve(devices);

            } catch (error) {
                reject(error instanceof Error ? error : new Error('Lỗi xử lý file Excel mới'));
            }
        };

        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsArrayBuffer(file);
    });
}

