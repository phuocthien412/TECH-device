export interface CustomerRow {
    customer: string;
    brand?: string;
    category?: string;
    model?: string;
}

export interface CustomerGroup {
    customer: string;
    total: number;
    brands: Record<string, number>;
    categories: Record<string, number>;
}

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
    display?: Record<string, unknown>;
    image?: string;
    images?: string[];
}
