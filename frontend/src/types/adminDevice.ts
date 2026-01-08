export interface ApiResponse<T> {
    success: boolean;
    message: string;
    data: T;
    error_code?: string;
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
    raw_data?: {
        image?: string;
        images?: string[];
        [key: string]: unknown;
    };
}

export type DeviceRecord = Device;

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
