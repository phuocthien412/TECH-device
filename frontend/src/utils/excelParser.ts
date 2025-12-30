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

export interface ContractTrackingDevice {
    name: string;
    specs: Record<string, unknown>;
    raw_data: Record<string, unknown>;
}

type RowValue = string | number | null;

const CONTRACT_FIELD_MAP: Record<string, string> = {
    contract_id: 'contract_id',
    deal_name: 'deal_name',
    enduser: 'end_user',
    name_pic: 'customer_pic',
    email: 'customer_email',
    phone: 'customer_phone',
    si: 'si',
    name_pic_si: 'si_pic',
    email_si: 'si_email',
    phone_si: 'si_phone',
    distributor: 'distributor',
    email_distributor: 'distributor_email'
};

const DEVICE_FIELD_MAP: Record<string, string> = {
    contract_id: 'contract_id',
    deal_name: 'deal_name',
    si: 'si',
    product_model: 'product_model',
    serial_number: 'serial_number',
    quantity: 'quantity',
    service_level_agreement_sla: 'service_level_agreement',
    year: 'maintenance_year',
    sla: 'sla',
    start_date_dd_mm_yyyy: 'start_date',
    end_date_dd_mm_yyyy: 'end_date',
    note: 'note'
};

const padNumber = (value: number): string => String(value).padStart(2, '0');

const normalizeHeader = (header: string): string =>
    header
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '');

const cleanCellValue = (value: RowValue): string | number | undefined => {
    if (value === null || value === undefined) return undefined;
    if (typeof value === 'string') {
        const trimmed = value.trim();
        return trimmed === '' ? undefined : trimmed;
    }
    return value;
};

const normalizeExcelDate = (value: unknown): string | undefined => {
    if (value === null || value === undefined || value === '') return undefined;

    const convertParsedDate = (parsed: ReturnType<typeof XLSX.SSF.parse_date_code> | null): string | undefined => {
        if (!parsed || !parsed.y || !parsed.m || !parsed.d) return undefined;
        return `${parsed.y}-${padNumber(parsed.m)}-${padNumber(parsed.d)}`;
    };

    if (typeof value === 'number') {
        return convertParsedDate(XLSX.SSF.parse_date_code(value));
    }

    if (typeof value === 'string') {
        const trimmed = value.trim();
        if (!trimmed) return undefined;

        if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
            return convertParsedDate(XLSX.SSF.parse_date_code(Number(trimmed)));
        }

        const parts = trimmed.split(/[-/]/).map(Number);
        if (parts.length === 3 && parts.every(num => !Number.isNaN(num))) {
            const [a, b, c] = parts;
            if (a > 1900) return `${a}-${padNumber(b)}-${padNumber(c)}`;
            if (c > 1900) return `${c}-${padNumber(b)}-${padNumber(a)}`;
        }

        const parsedDate = new Date(trimmed);
        if (!Number.isNaN(parsedDate.getTime())) {
            return parsedDate.toISOString().slice(0, 10);
        }

        return trimmed;
    }

    return String(value);
};

const sheetToRows = (sheet: XLSX.WorkSheet | undefined): RowValue[][] => {
    if (!sheet) return [];
    return XLSX.utils.sheet_to_json(sheet, {
        header: 1,
        defval: '',
        raw: false
    }) as RowValue[][];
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

const detectBrand = (productModel?: string): string | undefined => {
    if (!productModel) return undefined;
    const name = productModel.toLowerCase();
    if (name.startsWith('aruba')) return 'Aruba';
    if (name.startsWith('hpe') || name.startsWith('hewlett')) return 'HPE';
    if (name.startsWith('cisco')) return 'Cisco';
    if (name.startsWith('dell')) return 'Dell';
    if (name.startsWith('juniper')) return 'Juniper';
    if (name.startsWith('fortinet') || name.startsWith('fortigate')) return 'Fortinet';
    if (name.startsWith('palo alto') || name.startsWith('pa-')) return 'Palo Alto Networks';
    if (name.startsWith('mikrotik')) return 'MikroTik';
    if (name.startsWith('unifi') || name.startsWith('ubiquiti')) return 'Ubiquiti';
    if (name.startsWith('huawei')) return 'Huawei';
    if (name.startsWith('tp-link') || name.startsWith('tplink')) return 'TP-Link';
    if (name.startsWith('ruckus')) return 'Ruckus';
    if (name.startsWith('ruijie')) return 'Ruijie';
    if (name.startsWith('sonicwall')) return 'SonicWall';
    return productModel.split(' ')[0];
};

const detectCategory = (productModel?: string): string | undefined => {
    if (!productModel) return undefined;
    const lower = productModel.toLowerCase();
    if (lower.includes('mobility conductor')) return 'Mobility Conductor';
    if (lower.includes('controller')) return 'Controller';
    if (lower.includes('access point') || lower.includes('ap-') || lower.includes('wifi') || lower.includes('wi-fi')) return 'Access Point';
    if (lower.includes('switch')) return 'Switch';
    if (lower.includes('router')) return 'Router';
    if (lower.includes('firewall') || lower.includes('fortigate') || lower.includes('pa-')) return 'Firewall';
    if (lower.includes('gateway')) return 'Gateway';
    if (lower.includes('ethenetsensor') || lower.includes('ethernet sensor') || lower.includes('ethernetsensor') || lower.includes('sensor')) {
        return 'EthernetSensor';
    }
    if (lower.includes('server')) return 'Server';
    if (lower.includes('storage') || lower.includes('nas') || lower.includes('san')) return 'Storage';
    if (lower.includes('ups')) return 'UPS';
    return undefined;
};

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

export function parseContractTrackingExcel(file: File): Promise<ContractTrackingDevice[]> {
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
                if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
                    reject(new Error('File Excel không có sheet nào'));
                    return;
                }

                const normalizedSheetNames = workbook.SheetNames.map(name => name.toLowerCase());
                const contractSheetName =
                    workbook.SheetNames[normalizedSheetNames.findIndex(name => name.includes('customer'))] ||
                    workbook.SheetNames[0];
                const deviceSheetName =
                    workbook.SheetNames[normalizedSheetNames.findIndex(name => name.includes('device'))] ||
                    workbook.SheetNames[0];

                const contractSheet = workbook.Sheets[contractSheetName];
                const deviceSheet = workbook.Sheets[deviceSheetName];

                if (!deviceSheet) {
                    reject(new Error('KhÃ´ng tÃ¬m tháº¥y sheet Devices trong file Excel'));
                    return;
                }

                const contractRows = buildNormalizedRows(sheetToRows(contractSheet));
                const deviceRows = buildNormalizedRows(sheetToRows(deviceSheet));

                if (deviceRows.length === 0) {
                    reject(new Error('KhÃ´ng cÃ³ dÃ²ng thiáº¿t bá»‹ ná»o trong sheet Devices'));
                    return;
                }

                const contractMap: Record<string, Record<string, RowValue>> = {};
                contractRows.forEach(row => {
                    const mapped = mapRowByConfig(row, CONTRACT_FIELD_MAP);
                    const contractId = String(mapped.contract_id || row.contract_id || '').trim();
                    if (!contractId) return;
                    contractMap[contractId] = {
                        ...mapped,
                        contract_id: contractId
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
                        Boolean(mappedRow.product_model) ||
                        Boolean(mappedRow.serial_number) ||
                        Boolean(mappedRow.service_level_agreement) ||
                        Boolean(mappedRow.quantity);

                    if (!hasDeviceInfo) {
                        return;
                    }

                    if (mappedRow.contract_id) {
                        lastContractId = String(mappedRow.contract_id);
                    } else if (lastContractId) {
                        mappedRow.contract_id = lastContractId;
                    }

                    if (mappedRow.deal_name) {
                        lastDealName = String(mappedRow.deal_name);
                    } else if (lastDealName) {
                        mappedRow.deal_name = lastDealName;
                    }

                    if (mappedRow.si) {
                        lastSi = String(mappedRow.si);
                    } else if (lastSi) {
                        mappedRow.si = lastSi;
                    }

                    const contractInfo = mappedRow.contract_id ? contractMap[String(mappedRow.contract_id)] || {} : {};

                    const startDate = normalizeExcelDate(mappedRow.start_date);
                    const endDate = normalizeExcelDate(mappedRow.end_date);

                    const specs: Record<string, unknown> = {};
                    const pushSpec = (key: string, value: unknown) => {
                        if (value === null || value === undefined) return;
                        if (typeof value === 'string' && value.trim() === '') return;
                        specs[key] = value;
                    };

                    pushSpec('contract_id', mappedRow.contract_id);
                    pushSpec('deal_name', mappedRow.deal_name ?? contractInfo.deal_name);
                    pushSpec('end_user', contractInfo.end_user);
                    pushSpec('customer_pic', contractInfo.customer_pic);
                    pushSpec('customer_email', contractInfo.customer_email);
                    pushSpec('customer_phone', contractInfo.customer_phone);
                    pushSpec('si', mappedRow.si ?? contractInfo.si);
                    pushSpec('si_pic', contractInfo.si_pic);
                    pushSpec('si_email', contractInfo.si_email);
                    pushSpec('si_phone', contractInfo.si_phone);
                    pushSpec('distributor', contractInfo.distributor);
                    pushSpec('distributor_email', contractInfo.distributor_email);
                    pushSpec('product_model', mappedRow.product_model);
                    const detectedBrand = detectBrand(mappedRow.product_model as string);
                    const detectedCategory = detectCategory(mappedRow.product_model as string);
                    pushSpec('brand', detectedBrand);
                    pushSpec('category', detectedCategory);
                    pushSpec('serial_number', mappedRow.serial_number);
                    pushSpec('quantity', mappedRow.quantity);
                    pushSpec('service_level_agreement', mappedRow.service_level_agreement);
                    pushSpec('maintenance_year', mappedRow.maintenance_year);
                    pushSpec('sla', mappedRow.sla || mappedRow.service_level_agreement);
                    pushSpec('start_date', startDate);
                    pushSpec('end_date', endDate);
                    pushSpec('note', mappedRow.note);

                    const baseName =
                        (mappedRow.product_model as string) ||
                        (mappedRow.deal_name as string) ||
                        (contractInfo.deal_name as string) ||
                        (mappedRow.contract_id ? `Contract ${mappedRow.contract_id}` : 'Device');
                    const serialSuffix = mappedRow.serial_number ? ` - ${mappedRow.serial_number}` : '';
                    const name = `${baseName}${serialSuffix}`.trim();

                    devices.push({
                        name,
                        specs,
                        raw_data: {
                            contract: contractInfo,
                            device_row: { ...rawDeviceRow, contract_id: mappedRow.contract_id }
                        }
                    });
                });

                resolve(devices);
            } catch (error) {
                reject(error instanceof Error ? error : new Error('Lá»—i xá»­ lá½¹ file Excel má»›i'));
            }
        };

        reader.onerror = () => reject(new Error('Failed to read file'));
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

