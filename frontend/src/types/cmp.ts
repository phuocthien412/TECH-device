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
    id?: string;
    name: string;
    brand?: string;
    category?: string;
    image?: string;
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
