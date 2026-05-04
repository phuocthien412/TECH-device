/**
 * Utility for generating sample Excel data for AITC Tracking Contracts
 */
import type { Workbook, Column } from 'exceljs';

/**
 * Format date as DD/MM/YYYY
 */
export const formatDateDMY = (date: Date): string => {
    const d = String(date.getDate()).padStart(2, '0');
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const y = date.getFullYear();
    return `${d}/${m}/${y}`;
};

/**
 * Get date with offset in days, formatted as DD/MM/YYYY
 */
export const getDateOffsetDMY = (days: number): string => {
    const now = new Date();
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    return formatDateDMY(d);
};

/**
 * Build the sample Excel workbook for AITC Tracking Contract
 * @param workbook An instance of ExcelJS.Workbook
 */
export const buildSampleExcelWorkbook = (workbook: Workbook) => {
    const now = new Date();
    const startYearDate = formatDateDMY(new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()));

    // === Sheet 1: Customer_Requests ===
    const customerSheet = workbook.addWorksheet('Customer_Requests');
    customerSheet.addRow([
        'Contract_ID', 'Deal_Name', 'ENDUSER', 'NAME PIC', 'Email', 'Phone',
        'SI', 'NAME PIC (SI)', 'Email (SI)', 'Phone (SI)',
        'DISTRIBUTOR', 'Email (Distributor)', 'Phone (Distributor)'
    ]);
    customerSheet.addRow([
        'CT-0001', 'Sample Deal', 'Sample End User', 'Nguyen Van A', 'a@example.com', '0909123456',
        'Sample SI', 'Tran Thi B', 'b@si.com', '0912345678',
        'Distributor X', 'distributor@example.com', '0281234567'
    ]);
    customerSheet.getRow(1).font = { bold: true };
    customerSheet.columns.forEach((col: Partial<Column>) => { col.width = 20; });

    // === Sheet 2: Devices ===
    const deviceSheet = workbook.addWorksheet('Devices');
    deviceSheet.addRow([
        'Contract_ID', 'Deal_Name', 'SI', 'PRODUCT/MODEL', 'SERIAL NUMBER',
        'QUANTITY', 'Service Level Agreement (SLA)', 'Year', 'SLA',
        'START DATE (DD/MM/YYYY)', 'END DATE (DD/MM/YYYY)', 'Note'
    ]);
    
    // Milestone 2: 30-day Tier (0 - 30 days left)
    deviceSheet.addRow([
        'CT-0001', 'Project Beta', 'SI Beta', 'ArubaUXI-Series.11ax_EthernetSensor', 'SN-30D-001',
        '2', 'HPE 3Y PBS NBD Support', '3Y', 'Next Businessday',
        startYearDate, getDateOffsetDMY(15), 'Sắp hết hạn'
    ]);
    deviceSheet.addRow([
        'CT-0001', 'Project Beta', 'SI Beta', 'ArubaUXI-Series.11ax_EthernetSensor', 'SN-30D-002',
        '1', 'HPE 3Y PBS NBD Support', '3Y', 'Next Businessday',
        startYearDate, getDateOffsetDMY(28), 'Sắp hết hạn'
    ]);

    // Milestone 3: 90-day Tier (31 - 90 days left)
    deviceSheet.addRow([
        'CT-0001', 'Project Gamma', 'SI Gamma', 'Aruba 6300M 24G 4SFP56 Switch', 'SN-90D-001',
        '1', 'HPE 5Y PBS NBD Support', '5Y', 'Next Businessday',
        startYearDate, getDateOffsetDMY(45), 'Còn hạn'
    ]);
    deviceSheet.addRow([
        'CT-0001', 'Project Gamma', 'SI Gamma', 'Aruba 6300M 24G 4SFP56 Switch', 'SN-90D-002',
        '1', 'HPE 5Y PBS NBD Support', '5Y', 'Next Businessday',
        startYearDate, getDateOffsetDMY(75), 'Còn hạn'
    ]);

    // Milestone 4: 180-day Tier (91 - 180 days left)
    deviceSheet.addRow([
        'CT-0001', 'Project Delta', 'SI Delta', 'Aruba AP-505 (RW) Unified AP', 'SN-180D-001',
        '5', 'HPE 1Y Foundation Care', '1Y', 'Foundation Care',
        startYearDate, getDateOffsetDMY(120), 'Còn hạn'
    ]);
    deviceSheet.addRow([
        'CT-0001', 'Project Delta', 'SI Delta', 'Aruba AP-505 (RW) Unified AP', 'SN-180D-002',
        '5', 'HPE 1Y Foundation Care', '1Y', 'Foundation Care',
        startYearDate, getDateOffsetDMY(160), 'Còn hạn'
    ]);

    // Milestone 5: Active (> 180 days)
    deviceSheet.addRow([
        'CT-0001', 'Project Epsilon', 'SI Epsilon', 'Aruba 7030 (RW) Controller', 'SN-ACT-001',
        '1', 'HPE 3Y Foundation Care', '3Y', 'Foundation Care',
        startYearDate, getDateOffsetDMY(365), 'Còn hạn'
    ]);
    deviceSheet.getRow(1).font = { bold: true };
    deviceSheet.columns.forEach((col: Partial<Column>) => { col.width = 20; });

    // === Sheet 3: Dropdowns ===
    const wsDropdowns = workbook.addWorksheet('Dropdowns');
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
    wsDropdowns.columns.forEach((col: Partial<Column>) => { col.width = 15; });

    return workbook;
};
