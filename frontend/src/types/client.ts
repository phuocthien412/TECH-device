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
    phone?: string;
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
    images?: string[];
    // raw_data removed
    display?: Record<string, unknown>;
    spec_order?: string[];
    filter?: Record<string, unknown>;

    specs?: Record<string, unknown>; // Legacy, kept for compatibility if needed, but display is preferred
    created_at?: string;
    updated_at?: string;
}
