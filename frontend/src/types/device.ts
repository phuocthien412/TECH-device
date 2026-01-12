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
    service_status?: 'active' | 'replaced' | 'exchanged' | 'repaired';
    raw_data?: DeviceRawData;
    specs?: Record<string, string | number | string[] | null | undefined>;
    created_at?: string;
    updated_at?: string;
}

export type Device = DeviceRecord;

export interface ApiResponse<T> {
    success: boolean;
    data: T;
    message?: string;
}
