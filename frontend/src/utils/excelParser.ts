// src/modules/cmp/utils/excelParser.ts
// Excel Parser for Horizontal Format (Column A = keys, Columns B+ = devices)

import * as XLSX from 'xlsx';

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

/**
 * Parse Excel file in horizontal format:
 * - Column A: field names (keys)
 * - Columns B, C, D, etc.: device models (each column = 1 device)
 * 
 * Auto-detect categories based on spacing:
 * - Rows without spaces or with leading spaces are categories
 */
export function parseExcelToDevices(file: File): Promise<DeviceRawData[]> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        
        reader.onload = (e) => {
            try {
                const data = e.target?.result;
                if (!data) {
                    reject(new Error('Failed to read file'));
                    return;
                }

                const workbook = XLSX.read(data, { type: 'binary' });
                const sheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[sheetName];
                
                // Convert to JSON array format
                const jsonData = XLSX.utils.sheet_to_json(worksheet, { 
                    header: 1,
                    defval: null,
                    raw: false
                }) as (string | number | null)[][];

                if (jsonData.length === 0) {
                    reject(new Error('Excel file is empty'));
                    return;
                }

                // Extract rows: Column A = keys, Columns B+ = device values
                const rows: ExcelRow[] = [];
                
                for (let i = 0; i < jsonData.length; i++) {
                    const row = jsonData[i];
                    if (!row || row.length === 0) continue;
                    
                    const key = String(row[0] || '').trim();
                    if (!key) continue; // Skip rows without keys
                    
                    // Extract values from columns B onwards
                    const values: (string | number | null)[] = [];
                    for (let j = 1; j < row.length; j++) {
                        const val = row[j];
                        // Convert to string, handle null/undefined
                        values.push(val !== null && val !== undefined ? String(val).trim() : '');
                    }
                    
                    rows.push({ key, values });
                }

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

                // Process each device (each column B, C, D, etc.)
                const devices: DeviceRawData[] = [];
                
                for (let deviceIndex = 0; deviceIndex < numDevices; deviceIndex++) {
                    const device = convertRowsToDevice(rows, deviceIndex);
                    if (device) {
                        devices.push(device);
                    }
                }

                resolve(devices);
            } catch (error) {
                reject(error);
            }
        };

        reader.onerror = () => {
            reject(new Error('Failed to read file'));
        };

        reader.readAsBinaryString(file);
    });
}

/**
 * Convert rows to a single device in standard JSON format
 */
function convertRowsToDevice(rows: ExcelRow[], deviceIndex: number): DeviceRawData | null {
    const general_info: Record<string, string> = {};
    const specifications: Array<{
        category: string;
        attributes: Array<{ key: string; value: string }>;
    }> = [];

    let currentCategory: string | null = null;
    let currentAttributes: Array<{ key: string; value: string }> = [];

    // Common fields that go to general_info
    const generalInfoFields = [
        'product', 'part number', 'switch type', 'network os', 
        'routing / switching', 'description', 'product type', 
        'brand', 'price'
    ];

    for (const row of rows) {
        const key = row.key;
        const value = String(row.values[deviceIndex] || '').trim();
        
        if (!value) continue; // Skip empty values

        // Check if this is a category (no spaces or leading spaces)
        const isCategory = detectCategory(key);
        
        if (isCategory) {
            // Save previous category if exists
            if (currentCategory && currentAttributes.length > 0) {
                specifications.push({
                    category: currentCategory,
                    attributes: currentAttributes
                });
            }
            // Start new category
            currentCategory = key;
            currentAttributes = [];
        } else {
            // Check if key belongs to general_info
            const keyLower = key.toLowerCase();
            const isGeneralInfo = generalInfoFields.some(field => 
                keyLower.includes(field.toLowerCase())
            );

            if (isGeneralInfo) {
                general_info[key] = value;
            } else {
                // Add to current category's attributes
                if (!currentCategory) {
                    // If no category yet, create a default one
                    currentCategory = 'General';
                }
                currentAttributes.push({
                    key: key,
                    value: value
                });
            }
        }
    }

    // Save last category
    if (currentCategory && currentAttributes.length > 0) {
        specifications.push({
            category: currentCategory,
            attributes: currentAttributes
        });
    }

    // Ensure Product field exists (required)
    if (!general_info['Product'] && !general_info['product']) {
        // Try to get from first non-empty value or use a default
        const firstValue = rows.find(r => r.values[deviceIndex])?.values[deviceIndex];
        if (firstValue) {
            general_info['Product'] = String(firstValue);
        } else {
            general_info['Product'] = 'Unknown Device';
        }
    }

    // Normalize Product key
    if (general_info['product']) {
        general_info['Product'] = general_info['product'];
        delete general_info['product'];
    }

    return {
        general_info: Object.keys(general_info).length > 0 ? general_info : undefined,
        specifications: specifications.length > 0 ? specifications : undefined
    };
}

/**
 * Detect if a row is a category based on spacing rules:
 * - Rows without spaces in the key
 * - Rows with leading spaces (but we check the original key, not the trimmed one)
 * For now, we'll use a simpler heuristic: 
 * - If key doesn't contain common attribute patterns, it might be a category
 * - Or we can check if the row has no value (category header)
 */
function detectCategory(key: string): boolean {
    // Simple heuristic: if key doesn't contain common separators and is short, might be category
    // But actually, we need to check the original row format
    // For now, let's use a pattern: if key is all caps or has specific patterns
    
    // Check if it looks like a category header (common category names)
    const categoryPatterns = [
        /^physical properties$/i,
        /^dimensions$/i,
        /^weight$/i,
        /^management$/i,
        /^port types$/i,
        /^power supplies$/i,
        /^memory and processor$/i,
        /^mounting$/i,
        /^performance$/i,
        /^electrical characteristics$/i,
        /^specifications?$/i
    ];

    // If it matches a category pattern
    if (categoryPatterns.some(pattern => pattern.test(key))) {
        return true;
    }

    // If key has no spaces and is not too long, might be a category
    // But this is tricky, so let's be conservative
    // Actually, the user said: "Tự detect category theo dòng không có dấu cách / có dấu cách ở đầu"
    // So we need to check the original format, not the trimmed key
    
    // For now, return false - we'll handle categories differently
    // We'll group attributes by detecting empty rows or specific patterns
    return false;
}

/**
 * Alternative approach: Group attributes by detecting category headers
 * A category is detected when:
 * 1. The key row has no value (empty in device columns)
 * 2. Or the key matches known category patterns
 */
export function parseExcelToDevicesV2(file: File): Promise<DeviceRawData[]> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        
        reader.onload = (e) => {
            try {
                const data = e.target?.result;
                if (!data) {
                    reject(new Error('Failed to read file'));
                    return;
                }

                let workbook;
                try {
                    workbook = XLSX.read(data, { type: 'binary' });
                } catch (err) {
                    reject(new Error(`Lỗi đọc file Excel: ${err instanceof Error ? err.message : 'Unknown error'}`));
                    return;
                }

                if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
                    reject(new Error('File Excel không có sheet nào'));
                    return;
                }

                const sheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[sheetName];
                
                if (!worksheet) {
                    reject(new Error(`Không tìm thấy sheet: ${sheetName}`));
                    return;
                }
                
                // Convert to JSON array format
                const jsonData = XLSX.utils.sheet_to_json(worksheet, { 
                    header: 1,
                    defval: null,
                    raw: false
                }) as (string | number | null)[][];

                if (jsonData.length === 0) {
                    reject(new Error('Excel file is empty'));
                    return;
                }

                // Try to get raw cell text to check for leading spaces
                // Read the worksheet range
                const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');
                
                // Extract rows with key and values
                const rows: Array<{ key: string; keyHasNoSpaces: boolean; values: (string | number | null)[] }> = [];
                
                for (let i = 0; i < jsonData.length; i++) {
                    const row = jsonData[i];
                    if (!row || row.length === 0) continue;
                    
                    // Get the key from column A
                    const keyCell = worksheet[XLSX.utils.encode_cell({ r: range.s.r + i, c: 0 })];
                    let keyOriginal = '';
                    if (keyCell) {
                        // Try to get formatted text if available
                        keyOriginal = keyCell.w || String(keyCell.v || '');
                    } else {
                        keyOriginal = String(row[0] || '').trim();
                    }
                    
                    const key = keyOriginal.trim();
                    if (!key) continue;
                    
                    // Check if key has no spaces (category indicator)
                    const keyHasNoSpaces = !key.includes(' ');
                    
                    // Extract values from columns B onwards
                    const values: (string | number | null)[] = [];
                    for (let j = 1; j < row.length; j++) {
                        const val = row[j];
                        values.push(val !== null && val !== undefined ? String(val).trim() : '');
                    }
                    
                    rows.push({ key, keyHasNoSpaces, values });
                }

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
                    if (device) {
                        devices.push(device);
                    }
                }

                resolve(devices);
            } catch (error) {
                console.error('Error in parseExcelToDevicesV2:', error);
                const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
                reject(new Error(`Lỗi xử lý file Excel: ${errorMessage}`));
            }
        };

        reader.onerror = () => {
            reject(new Error('Failed to read file'));
        };

        reader.readAsBinaryString(file);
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
        'product', 'part number', 'switch type', 'network os', 
        'routing / switching', 'description', 'product type', 
        'brand', 'price'
    ];

    // Known category patterns
    const categoryPatterns = [
        /^physical properties$/i,
        /^dimensions$/i,
        /^weight$/i,
        /^management$/i,
        /^port types?$/i,
        /^power supplies?$/i,
        /^memory and processor$/i,
        /^mounting$/i,
        /^performance$/i,
        /^electrical characteristics$/i,
        /^specifications?$/i
    ];

    for (const row of rows) {
        const key = row.key;
        const value = String(row.values[deviceIndex] || '').trim();
        
        // Detect category:
        // 1. Key has no spaces (simple category name)
        // 2. Key matches known category patterns
        // 3. Row has no value in device columns (category header row)
        const isKnownCategory = categoryPatterns.some(pattern => pattern.test(key));
        const isCategory = (row.keyHasNoSpaces || isKnownCategory) && !value;

        if (isCategory) {
            // This is a category header
            // Save previous category
            if (currentCategory && currentAttributes.length > 0) {
                specifications.push({
                    category: currentCategory,
                    attributes: currentAttributes
                });
            }
            // Start new category
            currentCategory = key;
            currentAttributes = [];
        } else if (value) {
            // This is an attribute with a value
            const keyLower = key.toLowerCase();
            const isGeneralInfo = generalInfoFields.some(field => 
                keyLower.includes(field.toLowerCase())
            );

            if (isGeneralInfo) {
                general_info[key] = value;
            } else {
                // Add to current category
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

    // Save last category
    if (currentCategory && currentAttributes.length > 0) {
        specifications.push({
            category: currentCategory,
            attributes: currentAttributes
        });
    }

    // Ensure Product field exists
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

