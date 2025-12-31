export interface Brand {
    _id: string;
    name: string;
    slug: string;
    logo?: string;
    is_active: boolean;
    created_at?: string;
    updated_at?: string;
}

export interface BrandFormData {
    name: string;
    slug: string;
    logo?: string;
    is_active: boolean;
}

export interface ApiResponse<T> {
    data: T;
}

export interface UploadResponse {
    data: {
        url: string;
    };
}

export interface ApiError {
    response?: {
        data?: {
            detail?: string;
        };
    };
}