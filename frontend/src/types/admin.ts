import { UserRole } from './auth';

export interface ApiResponse<T> {
    success?: boolean;
    message?: string;
    data: T;
    error_code?: string;
}

// Dashboard
export interface SystemStats {
    users: number;
    devices: number;
    system: {
        cpu: number;
        ram_percent: number;
        ram_used: number;
        ram_total: number;
    };
}

export interface BrandSummary {
    _id: string;
    name: string;
    slug: string;
    is_active: boolean;
}

export interface CategorySummary {
    _id: string;
    name: string;
    slug: string;
    parent_id?: string;
    is_active: boolean;
}

export interface DeviceSummary {
    _id: string;
    name: string;
    brand?: string;
    category?: string;
    service_status?: string;
    created_at?: string;
    updated_at?: string;
    image?: string;
    images?: string[];
}

// Roles
export type PermissionKey =
    | 'users.manage'
    | 'employees.manage'
    | 'devices.manage'
    | 'devices.expiring.manage'
    | 'cmp.devices.manage'
    | 'service.calendar.manage'
    | 'brands.manage'
    | 'categories.manage'
    | 'uploads.manage'
    | 'configs.manage'
    | 'customers.manage'
    | 'roles.manage'
    | 'client.expiring.view'
    | 'client.overview.view'
    | 'client.products.view'
    | 'client.customers.view'
    | 'client.comparison.view'
    | 'cmp.comparison.manage'
    | 'departments.manage'
    | 'settings.export'
    | 'settings.backup';

export interface RoleItem {
    _id?: string;
    key: string;
    name: string;
    description?: string;
    permissions: PermissionKey[];
    department_id?: string;
}

// Users
export interface RoleOption {
    key: string;
    name: string;
}

export interface UserProfile {
    full_name?: string;
    email?: string;
    avatar?: string;
    role?: UserRole;
}
