import type { Cell, Row, Workbook, Worksheet } from 'exceljs';
import type { Brand } from '../../../types/brand';
import type { Category } from '../../../types/category';
import type { CmpDevice } from '../../../types/cmp';
import type { ClientDevice } from '../../../types/client';
import {
    createValueGetter,
    formatDate,
    formatDateDMY,
    getCustomerRequestNote,
    getDaysRemaining,
    normalizeText,
} from './utils';

const styleHeader = (row: Row) => {
    row.height = 20;
    row.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    row.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    row.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF4F81BD' },
    };
    row.border = {
        top: { style: 'thin', color: { argb: 'FF7EA6D8' } },
        left: { style: 'thin', color: { argb: 'FF7EA6D8' } },
        bottom: { style: 'thin', color: { argb: 'FF7EA6D8' } },
        right: { style: 'thin', color: { argb: 'FF7EA6D8' } },
    };
};

const styleBodyRows = (sheet: Worksheet) => {
    sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        row.height = 18;
        row.eachCell((cell: Cell) => {
            cell.alignment = { vertical: 'middle', wrapText: true };
            cell.border = {
                top: { style: 'thin', color: { argb: 'FFD9E2F3' } },
                left: { style: 'thin', color: { argb: 'FFD9E2F3' } },
                bottom: { style: 'thin', color: { argb: 'FFD9E2F3' } },
                right: { style: 'thin', color: { argb: 'FFD9E2F3' } },
            };
        });
        if (rowNumber % 2 === 0) {
            row.eachCell((cell: Cell) => {
                cell.fill = {
                    type: 'pattern',
                    pattern: 'solid',
                    fgColor: { argb: 'FFF7FBFF' },
                };
            });
        }
    });
};

export const buildSrlDevicesWorkbook = async (devices: ClientDevice[]): Promise<Workbook> => {
    const ExcelJS = await import('exceljs');
    const wb = new ExcelJS.Workbook();
    const makeGetVal = (disp: Record<string, unknown>) => createValueGetter(disp);

    const wsCustomer = wb.addWorksheet('Customer_Requests');
    wsCustomer.addRow([
        'ENDUSER',
        'NAME PIC',
        'Email',
        'Phone',
        'SI',
        'NAME PIC (SI)',
        'Email (SI)',
        'Phone (SI)',
        'DISTRIBUTOR',
        'Email (Distributor)',
        'Phone (Distributor)',
        'Note',
    ]);
    const customerHeader = wsCustomer.getRow(1);
    styleHeader(customerHeader);
    wsCustomer.views = [{ state: 'frozen', ySplit: 1 }];
    wsCustomer.autoFilter = { from: 'A1', to: 'L1' };

    const contractsMap = new Map<string, { disp: Record<string, unknown>; getVal: ReturnType<typeof createValueGetter> }>();
    devices.forEach((device) => {
        const disp = (device.display || {}) as Record<string, unknown>;
        const getVal = makeGetVal(disp);
        const contractId = getVal(['Contract ID', 'contract_id']);
        const dealName = getVal(['Deal Name', 'deal_name']);
        const key = `${contractId}_${dealName}`;
        if (!contractsMap.has(key)) {
            contractsMap.set(key, { disp, getVal });
        }
    });

    contractsMap.forEach((contract) => {
        const { getVal } = contract;
        wsCustomer.addRow([
            getVal(['End User', 'end_user', 'ENDUSER']),
            getVal(['Customer PIC', 'customer_pic', 'NAME PIC']),
            getVal(['Customer Email', 'customer_email', 'Email']),
            getVal(['Customer Phone', 'customer_phone', 'Phone']),
            getVal(['SI', 'si']),
            getVal(['SI PIC', 'si_pic', 'NAME PIC (SI)']),
            getVal(['SI Email', 'si_email', 'Email (SI)']),
            getVal(['SI Phone', 'si_phone', 'Phone (SI)']),
            getVal(['Distributor', 'distributor']),
            getVal(['Distributor Email', 'distributor_email', 'Email (Distributor)']),
            getVal(['Distributor Phone', 'distributor_phone', 'Phone (Distributor)']),
            getCustomerRequestNote(contract.disp),
        ]);
    });

    wsCustomer.columns.forEach((col, index) => {
        col.width = [28, 18, 24, 18, 18, 22, 24, 18, 22, 24, 20, 30][index] || 20;
    });
    styleBodyRows(wsCustomer);

    const wsDevices = wb.addWorksheet('Devices');
    wsDevices.addRow([
        'Contract_ID', 'Deal_Name', 'SI', 'PRODUCT/MODEL', 'SERIAL NUMBER',
        'QUANTITY', 'Service Level Agreement (SLA)', 'Year', 'SLA',
        'START DATE (DD/MM/YYYY)', 'END DATE (DD/MM/YYYY)', 'Status', 'Note',
    ]);
    wsDevices.getRow(1).font = { bold: true };
    devices.forEach((device) => {
        const disp = (device.display || {}) as Record<string, unknown>;
        const getVal = createValueGetter(disp);
        const endDate = getVal(['End Date', 'end_date']);
        const note = normalizeText(getVal(['Note', 'note']));
        const days = getDaysRemaining(endDate);
        wsDevices.addRow([
            getVal(['Contract ID', 'contract_id']),
            getVal(['Deal Name', 'deal_name']),
            getVal(['SI', 'si']),
            getVal(['Product Model', 'product_model']) || device.name || '',
            getVal(['Serial Number', 'serial_number']),
            getVal(['Quantity', 'quantity']),
            getVal(['Service Level Agreement', 'service_level_agreement']),
            getVal(['Maintenance Year', 'maintenance_year', 'Year']),
            getVal(['SLA', 'sla']),
            formatDateDMY(getVal(['Start Date', 'start_date'])),
            formatDateDMY(endDate),
            days === null ? '-' : days < 0 ? 'Hết hạn' : days <= 30 ? 'Sắp hết hạn' : 'Còn hạn',
            note,
        ]);
    });
    wsDevices.columns.forEach((col) => {
        col.width = 20;
    });

    const wsDropdowns = wb.addWorksheet('Dropdowns');
    wsDropdowns.addRow(['List Name', 'Values', '', 'Year']);
    wsDropdowns.getRow(1).font = { bold: true };
    wsDropdowns.addRow(['Stages', 'Request', '', '1Y']);
    wsDropdowns.addRow(['', 'Progress', '', '3Y']);
    wsDropdowns.addRow(['', 'Done', '', '5Y']);
    wsDropdowns.addRow(['', 'Close']);
    wsDropdowns.addRow([]);
    wsDropdowns.addRow(['Stage_Map']);
    wsDropdowns.addRow(['Stage', 'Percent_Complete']);
    const mapHeaderRow = wsDropdowns.lastRow;
    if (mapHeaderRow) mapHeaderRow.font = { bold: true };
    wsDropdowns.addRow(['Request', '10%']);
    wsDropdowns.addRow(['Progress', '60%']);
    wsDropdowns.addRow(['Done', '100%']);
    wsDropdowns.addRow(['Close', '0%']);
    wsDropdowns.columns.forEach((col) => {
        col.width = 15;
    });

    return wb;
};

export const buildCmpDevicesWorkbook = async (devices: CmpDevice[]): Promise<Workbook> => {
    const ExcelJS = await import('exceljs');
    const wb = new ExcelJS.Workbook();

    const wsList = wb.addWorksheet('List');
    wsList.addRow(['Name', 'Brand', 'Category', 'Part Number', 'Description', 'Active', 'Visible', 'Created At']);
    wsList.getRow(1).font = { bold: true };
    devices.forEach((device) => {
        wsList.addRow([
            device.name || '',
            device.brand || '',
            device.category || '',
            device.part_number || '',
            device.description || '',
            device.is_active ? 'Yes' : 'No',
            device.is_visible ? 'Yes' : 'No',
            device.created_at ? new Date(device.created_at).toISOString().slice(0, 10) : '',
        ]);
    });
    wsList.columns.forEach((col) => {
        col.width = 20;
    });

    const wsDetail = wb.addWorksheet('Detail');
    const displayKeysSet = new Set<string>();
    devices.forEach((device) => {
        const order: string[] = (device.spec_order as string[] | undefined) || Object.keys(device.display || {});
        order
            .filter((key) => key !== 'Customer Email' && key !== 'customer_email' && key !== 'Customer Phone' && key !== 'customer_phone')
            .forEach((key) => displayKeysSet.add(key));
    });
    const displayKeys = Array.from(displayKeysSet);
    wsDetail.addRow(['Name', 'Brand', 'Category', ...displayKeys]);
    wsDetail.getRow(1).font = { bold: true };
    devices.forEach((device) => {
        const disp = (device.display || {}) as Record<string, unknown>;
        const displayVals = displayKeys.map((key) => {
            const value = disp[key];
            if (value === undefined || value === null) return '';
            if (Array.isArray(value)) return value.join(', ');
            return String(value);
        });
        wsDetail.addRow([device.name || '', device.brand || '', device.category || '', ...displayVals]);
    });
    wsDetail.columns.forEach((col) => {
        col.width = 22;
    });

    return wb;
};

export const buildExpiringDevicesWorkbook = async (devices: ClientDevice[]): Promise<Workbook> => {
    const ExcelJS = await import('exceljs');
    const wb = new ExcelJS.Workbook();

    const filtered = devices.filter((device) => {
        const disp = (device.display || {}) as Record<string, unknown>;
        const endDate = (disp['End Date'] as string) || (disp['end_date'] as string) || '';
        const days = getDaysRemaining(endDate);
        return days !== null && days <= 30;
    });

    const wsList = wb.addWorksheet('List');
    wsList.addRow(['Name', 'Brand', 'Category', 'Contract ID', 'End User', 'End Date', 'Days Remaining', 'Status', 'Service Status']);
    wsList.getRow(1).font = { bold: true };
    filtered.forEach((device) => {
        const disp = (device.display || {}) as Record<string, unknown>;
        const getVal = createValueGetter(disp);
        const endDate = getVal(['End Date', 'end_date']);
        const days = getDaysRemaining(endDate);
        wsList.addRow([
            device.name || '',
            device.brand || getVal(['Brand', 'brand']),
            device.category || getVal(['Category', 'category']),
            getVal(['Contract ID', 'contract_id']),
            getVal(['End User', 'end_user', 'ENDUSER']),
            formatDate(endDate),
            days !== null ? days : '',
            days !== null && days < 0 ? 'Hết hạn' : 'Sắp hết hạn',
            device.service_status || getVal(['Service Status', 'service_status']),
        ]);
    });
    wsList.columns.forEach((col) => {
        col.width = 20;
    });

    const wsDetail = wb.addWorksheet('Detail');
    const displayKeysSet = new Set<string>();
    filtered.forEach((device) => {
        Object.keys(device.display || {})
            .filter((key) => key !== 'Customer Email' && key !== 'customer_email' && key !== 'Customer Phone' && key !== 'customer_phone')
            .forEach((key) => displayKeysSet.add(key));
    });
    const displayKeys = Array.from(displayKeysSet);
    wsDetail.addRow(['Name', 'Brand', 'Category', ...displayKeys]);
    wsDetail.getRow(1).font = { bold: true };
    filtered.forEach((device) => {
        const disp = (device.display || {}) as Record<string, unknown>;
        const displayVals = displayKeys.map((key) => {
            const value = disp[key];
            if (value === undefined || value === null) return '';
            if (Array.isArray(value)) return value.join(', ');
            return String(value);
        });
        wsDetail.addRow([device.name || '', device.brand || '', device.category || '', ...displayVals]);
    });
    wsDetail.columns.forEach((col) => {
        col.width = 22;
    });

    return wb;
};

export const buildBrandsWorkbook = async (brands: Brand[]): Promise<Workbook> => {
    const ExcelJS = await import('exceljs');
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Brands');

    ws.addRow(['Name', 'Slug', 'Active', 'Created At']);
    ws.getRow(1).font = { bold: true };
    brands.forEach((brand) => {
        ws.addRow([
            brand.name || '',
            brand.slug || '',
            brand.is_active ? 'Yes' : 'No',
            brand.created_at ? new Date(brand.created_at).toISOString().slice(0, 10) : '',
        ]);
    });
    ws.columns.forEach((col) => {
        col.width = 20;
    });

    return wb;
};

export const buildCategoriesWorkbook = async (categories: Category[]): Promise<Workbook> => {
    const ExcelJS = await import('exceljs');
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Categories');

    const flattenCategories = (list: Category[], parentName = ''): Array<Record<string, string>> => {
        const rows: Array<Record<string, string>> = [];
        list.forEach((category) => {
            rows.push({
                name: category.name || '',
                slug: category.slug || '',
                parent: parentName,
                active: category.is_active ? 'Yes' : 'No',
                created_at: category.created_at ? new Date(category.created_at).toISOString().slice(0, 10) : '',
            });
            if (category.children?.length) {
                rows.push(...flattenCategories(category.children, category.name));
            }
        });
        return rows;
    };

    const rows = flattenCategories(categories);
    ws.addRow(['Name', 'Slug', 'Parent', 'Active', 'Created At']);
    ws.getRow(1).font = { bold: true };
    rows.forEach((row) => {
        ws.addRow([row.name, row.slug, row.parent, row.active, row.created_at]);
    });
    ws.columns.forEach((col) => {
        col.width = 20;
    });

    return wb;
};
