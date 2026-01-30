import type { ColumnType } from '../components/common/SimpleTable';
import type { Brand } from '../types/cmp';
import { detectBrandFromModel } from './analyticsConstants';

// ==========================================
// CMP CONFIGURATION
// ==========================================

export const getValue = (item: Record<string, unknown>, keys: string[]) => {
    const raw = item.raw_data as Record<string, unknown> || {};
    const generalInfo = raw.general_info as Record<string, unknown> || {};
    const specs = item.specs as Record<string, unknown> || {};

    for (const k of keys) {
        // Check top level
        if (item[k] !== undefined) return String(item[k]);
        // Check general_info
        if (generalInfo[k] !== undefined) return String(generalInfo[k]);
        // Check specs
        if (specs[k] !== undefined) return String(specs[k]);

        // Case-insensitive check in general_info
        const foundGenKey = Object.keys(generalInfo).find(gKey => gKey.toLowerCase() === k.toLowerCase());
        if (foundGenKey) return String(generalInfo[foundGenKey]);

        // Case-insensitive check in specs
        const foundSpecKey = Object.keys(specs).find(sKey => sKey.toLowerCase() === k.toLowerCase());
        if (foundSpecKey) return String(specs[foundSpecKey]);
    }
    return '';
};

export const TABLE_COLUMNS: ColumnType<Record<string, unknown>>[] = [
    { title: '#', key: 'index', dataIndex: 'index', width: 50 },
    { title: 'Category', key: 'category', dataIndex: 'category', width: 120 },
    { title: 'Type', key: 'type', dataIndex: 'type', width: 120 },
    { title: 'Brand', key: 'brand', dataIndex: 'brand', width: 120 },
    { title: 'Price', key: 'price', dataIndex: 'price', width: 100 },
    { title: 'Number of Radios', key: 'num_radios', dataIndex: 'num_radios', width: 150 },
    { title: 'MIMO + Spatial Streams', key: 'mimo', dataIndex: 'mimo', width: 180 },
    { title: 'Ports', key: 'ports', dataIndex: 'ports', width: 200 },
    { title: 'Wi-fi Alliance Certification', key: 'wifi_cert', dataIndex: 'wifi_cert', width: 200 },
    { title: 'Memory and Processor', key: 'memory', dataIndex: 'memory', width: 200 },
    { title: 'MAC Address Table Size', key: 'mac_size', dataIndex: 'mac_size', width: 180 },
    { title: 'Maximum Power Rating', key: 'max_power', dataIndex: 'max_power', width: 180 },
    { title: 'Power Inputs', key: 'power_inputs', dataIndex: 'power_inputs', width: 150 },
    { title: 'Antenna Connector', key: 'antenna_connector', dataIndex: 'antenna_connector', width: 150 },
    { title: 'Antenna', key: 'antenna', dataIndex: 'antenna', width: 150 },
    { title: 'Internal Antennas', key: 'internal_antennas', dataIndex: 'internal_antennas', width: 150 },
    { title: 'External Antennas', key: 'external_antennas', dataIndex: 'external_antennas', width: 150 },
    { title: 'Dimensions', key: 'dimensions', dataIndex: 'dimensions', width: 150 },
    { title: 'Weight', key: 'weight', dataIndex: 'weight', width: 100 },
    { title: 'Spatial Streams', key: 'spatial_streams', dataIndex: 'spatial_streams', width: 150 },
];

export const mapTableData = (
    parsedPreview: any[],
    brandId: string,
    categoryValue: string,
    brands: Brand[]
) => {
    return parsedPreview.map((item, idx) => {
        const record = item as Record<string, unknown>;
        const raw = record.raw_data as Record<string, unknown> || {};
        const generalInfo = raw.general_info as Record<string, unknown> || {};

        const rawBrand = brandId ? brands.find(b => b._id === brandId)?.name : getValue(record, ['Brand']);

        // Normalize Brand using common mechanism
        const normalizedBrand = detectBrandFromModel(rawBrand) || rawBrand;

        return {
            key: idx.toString(),
            index: idx + 1,
            name: record.name || generalInfo.Product || 'Unknown',
            category: categoryValue || getValue(record, ['Category']),
            type: getValue(record, ['Type']),
            brand: normalizedBrand,
            price: getValue(record, ['Price']),
            num_radios: getValue(record, ['Number of Radios']),
            mimo: getValue(record, ['MIMO + Spatial Streams', 'MIMO', 'Spatial Streams']),
            ports: getValue(record, ['Ports']),
            wifi_cert: getValue(record, ['Wi-fi Alliance Certification', 'Wi-Fi Certification']),
            memory: getValue(record, ['Memory and Processor', 'Memory', 'Processor']),
            mac_size: getValue(record, ['MAC Address Table Size', 'MAC Table']),
            max_power: getValue(record, ['Maximum Power Rating', 'Max Power']),
            power_inputs: getValue(record, ['Power Inputs']),
            antenna_connector: getValue(record, ['Antenna Connector']),
            antenna: getValue(record, ['Antenna']),
            internal_antennas: getValue(record, ['Number of Internal Antennas']),
            external_antennas: getValue(record, ['Number of External Antennas']),
            dimensions: getValue(record, ['Dimensions']),
            weight: getValue(record, ['Weight']),
            spatial_streams: getValue(record, ['Spatial Streams']),
        };
    });
};

// ==========================================
// SRL CONFIGURATION
// ==========================================

export const getSrlValue = (item: Record<string, unknown>, keys: string[]) => {
    for (const k of keys) {
        const direct = item[k];
        if (direct !== undefined) return direct as string;
        const specs = item['specs'] as Record<string, unknown> | undefined;
        if (specs && specs[k] !== undefined) return specs[k] as string;
    }
    return '';
};

export const SRL_TABLE_COLUMNS: ColumnType<Record<string, unknown>>[] = [
    { title: '#', key: 'index', dataIndex: 'index', width: 60 },
    { title: 'Contract ID', key: 'contract_id', dataIndex: 'contract_id', width: 140 },
    { title: 'Deal Name', key: 'deal_name', dataIndex: 'deal_name', width: 180 },
    { title: 'End User', key: 'end_user', dataIndex: 'end_user', width: 160 },
    { title: 'SI', key: 'si', dataIndex: 'si', width: 140 },
    { title: 'SI PIC', key: 'si_pic', dataIndex: 'si_pic', width: 180 },
    { title: 'SI Email', key: 'si_email', dataIndex: 'si_email', width: 200 },
    { title: 'SI Phone', key: 'si_phone', dataIndex: 'si_phone', width: 140 },
    { title: 'Distributor', key: 'distributor', dataIndex: 'distributor', width: 200 },
    { title: 'Product Model', key: 'product_model', dataIndex: 'product_model', width: 200 },
    { title: 'Brand', key: 'brand', dataIndex: 'brand', width: 140 },
    { title: 'Category', key: 'category', dataIndex: 'category', width: 160 },
    { title: 'Serial', key: 'serial_number', dataIndex: 'serial_number', width: 140 },
    { title: 'Service Level Agreement', key: 'sla_detail', dataIndex: 'sla_detail', width: 260 },
    { title: 'Maintenance Year', key: 'maintenance_year', dataIndex: 'maintenance_year', width: 140 },
    { title: 'SLA', key: 'sla', dataIndex: 'sla', width: 140 },
    { title: 'Start Date', key: 'start_date', dataIndex: 'start_date', width: 140 },
    { title: 'End Date', key: 'end_date', dataIndex: 'end_date', width: 140 },
    { title: 'Note', key: 'note', dataIndex: 'note', width: 220 },
];

export const mapSrlTableData = (parsedPreview: any[]) => {
    return parsedPreview.map((item, idx) => {
        const record = item as Record<string, unknown>;
        const rawBrand = getSrlValue(record, ['brand', 'Brand']);

        return {
            key: idx.toString(),
            index: idx + 1,
            contract_id: getSrlValue(record, ['contract_id', 'Contract_ID', 'contract', 'Contract ID']),
            deal_name: getSrlValue(record, ['deal_name', 'Deal_Name', 'Deal Name']),
            end_user: getSrlValue(record, ['end_user', 'ENDUSER', 'End User']),
            si: getSrlValue(record, ['si', 'SI']),
            si_pic: getSrlValue(record, ['si_pic', 'SI PIC', 'NAME PIC (SI)', 'NAME PIC']),
            si_email: getSrlValue(record, ['si_email', 'SI Email', 'Email (SI)']),
            si_phone: getSrlValue(record, ['si_phone', 'SI Phone', 'Phone (SI)']),
            distributor: getSrlValue(record, ['distributor', 'Distributor']),
            name: getSrlValue(record, ['name', 'device_name', 'product_model', 'PRODUCT/MODEL', 'Product Model']),
            product_model: getSrlValue(record, ['product_model', 'PRODUCT/MODEL', 'Product Model']),
            brand: detectBrandFromModel(rawBrand) || rawBrand,
            category: getSrlValue(record, ['category', 'Category']),
            serial_number: getSrlValue(record, ['serial_number', 'Serial Number', 'SERIAL NUMBER', 'serial', 'Serial']),
            sla_detail: getSrlValue(record, ['service_level_agreement', 'Service Level Agreement']),
            maintenance_year: getSrlValue(record, ['maintenance_year', 'Maintenance Year', 'Year']),
            start_date: getSrlValue(record, ['start_date', 'START DATE (DD/MM/YYYY)', 'Start Date']),
            end_date: getSrlValue(record, ['end_date', 'END DATE (DD/MM/YYYY)', 'End Date']),
            sla: getSrlValue(record, ['SLA']),
            note: getSrlValue(record, ['note', 'Note']),
            raw: record,
        };
    });
};
