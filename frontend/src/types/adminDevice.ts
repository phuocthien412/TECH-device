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
    specs: Record<string, unknown>;
    created_at?: string;
    updated_at?: string;
    raw_data?: {
        image?: string;
        images?: string[];
        [key: string]: unknown;
    };
}