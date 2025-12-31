export interface Category {
    _id: string;
    name: string;
    slug: string;
    parent_id?: string;
    image?: string;
    is_active: boolean;
    created_at?: string;
    updated_at?: string;
    children?: Category[];
}

export interface CategoryFormData {
    name: string;
    slug: string;
    parent_id?: string;
    image?: string;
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

export interface TreeSelectOption {
    title: string;
    value: string;
    children?: TreeSelectOption[];
}