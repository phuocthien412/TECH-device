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
    brand?: string;  // Should sync with display.Brand
    brand_id?: string;
    category?: string;  // Should sync with display.Category
    category_id?: string;
    description?: string;
    part_number?: string;
    image?: string;
    images?: string[];
    is_visible?: boolean;
    is_active?: boolean;
    service_status?: string;
    /**
     * New minimal structure: flattened specs for display/comparison.
     * Should include Brand and Category for consistency.
     */
    display?: Record<string, unknown>;
    /**
     * New minimal structure: order of fields in `display`.
     */
    spec_order?: string[];
    /**
     * New minimal structure: precomputed filter info.
     */
    filter?: Record<string, unknown>;

    // Legacy field (deprecated)
    specs?: Record<string, unknown>;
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
