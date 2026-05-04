export interface SpecAttribute {
    _id?: string;
    key: string;
    value: string;
}

export interface DeviceRawData {
    image?: string;
    images?: string[];
    general_info?: Record<string, string>;
    specifications?: Array<{
        _id?: string;
        category: string;
        attributes?: SpecAttribute[];
    }>;
    [key: string]: unknown;
}

export interface DeviceRecord {
    _id: string;
    name: string;
    brand?: string;
    category?: string;
    service_status?: 'normal' | 'replaced' | 'exchanged' | 'repaired' | 'active';
    image?: string;
    images?: string[];
    // Replaces raw_data: simplified list of keys for order
    spec_order?: string[];
    // Replaces specs: flat dictionary of specifications
    display?: Record<string, unknown>;
    created_at?: string;
    updated_at?: string;
}

export type Device = DeviceRecord;

export type ServiceStatus = 'normal' | 'replaced' | 'exchanged' | 'repaired' | 'active';

export interface ServiceActionRecord {
    _id: string;
    device_id: string;
    device_name?: string;
    device_brand?: string;
    device_category?: string;
    status: ServiceStatus;
    start_date: string;
    end_date?: string;
    created_at?: string;
    updated_at?: string;
}

export interface ApiResponse<T> {
    success: boolean;
    data: T;
    message?: string;
}
