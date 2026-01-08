export interface ApiResponse<T> {
    success: boolean;
    message: string;
    data: T;
    error_code?: string;
}

export interface SpecAttribute {
    _id?: string;
    key: string;
    value: string;
}

export interface DeviceRawData {
    image?: string;
    images?: string[];
    general_info?: Record<string, unknown>;
    specifications?: Array<{
        _id?: string;
        category: string;
        attributes?: SpecAttribute[];
    }>;
    [key: string]: unknown;
}

export interface Device {
    _id: string;
    name: string;
    brand?: string;
    category?: string;
    service_status?: string;
    specs: Record<string, unknown>;
    created_at?: string;
    updated_at?: string;
    raw_data?: DeviceRawData;
}

export type DeviceRecord = Device;
