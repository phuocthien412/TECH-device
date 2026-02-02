// CMP Module Types

export interface ComparisonDevice {
    id: string;
    name: string;
    category?: string;
    brand?: string;
    image?: string;
}

export interface ComparisonData {
    devices: ComparisonDevice[];
    matrix: Record<string, string[]>;
}

export interface CmpDevice {
    _id: string;
    name: string;
    brand?: string;
    brand_id?: string;
    category?: string;
    category_id?: string;
    description?: string;
    part_number?: string;
    image?: string;
    is_visible?: boolean;
    is_active?: boolean;
    service_status?: string;
    /**
     * New minimal structure: flattened specs for display/comparison.
     */
    display?: Record<string, any>;
    /**
     * New minimal structure: order of fields in `display`.
     */
    spec_order?: string[];
    /**
     * New minimal structure: precomputed filter info.
     */
    filter?: Record<string, any>;
    /**
     * Legacy fields (dữ liệu cũ trong DB) - hạn chế dùng cho code mới.
     */
    raw_data?: {
        image?: string;
        images?: string[];
        general_info?: Record<string, any>;
        specifications?: any[];
        [key: string]: any;
    };
    specs?: Record<string, any>;
    created_at?: string;
    updated_at?: string;
}

export interface RowData {
    feature: string;
    originalKey: string;
    key: string;
    isDifferent: boolean;
    [key: string]: string | number | boolean;
}

export interface TableRowData {
    key: string;
    feature: string;
    isDifferent: boolean;
    [key: string]: string | boolean;
}

export interface Brand {
    _id: string;
    name: string;
    is_active?: boolean;
}

export interface SmartImportProps {
    onSuccess?: () => void;
}

export interface AxiosError {
    response?: {
        data?: {
            detail?: string;
        };
    };
}
