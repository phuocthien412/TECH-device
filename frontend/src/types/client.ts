// Shared client-facing interfaces

export interface ApiResponse<T> {
    data: T;
    message?: string;
    success?: boolean;
}

export interface ClientUserProfile {
    _id?: string;
    email: string;
    full_name?: string;
    role?: string;
    avatar?: string;
    is_active?: boolean;
    department?: string;
}

export interface BrandOption {
    _id: string;
    name: string;
    slug: string;
    logo?: string;
    is_active: boolean;
}

export interface CategoryOption {
    _id: string;
    name: string;
    slug: string;
    parent_id?: string;
    image?: string;
    is_active: boolean;
}

export interface ClientDevice {
    _id: string;
    name: string;
    brand?: string;
    brand_id?: string;
    category?: string;
    category_id?: string;
    service_status?: string;
    image?: string;
    specs?: Record<string, unknown>;
    created_at?: string;
    updated_at?: string;
    raw_data?: {
        image?: string;
        images?: string[];
        general_info?: Record<string, unknown>;
        specifications?: Array<{
            category: string;
            attributes: Array<{ key: string; value: string }>;
        }>;
    };
}
