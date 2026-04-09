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
    // Users
    | 'users.manage'
    | 'users.create'
    | 'users.edit'
    | 'users.delete'
    // Employees
    | 'employees.manage'
    | 'employees.create'
    | 'employees.edit'
    | 'employees.delete'
    // Devices
    | 'devices.manage'
    | 'devices.create'
    | 'devices.edit'
    | 'devices.delete'
    | 'devices.expiring.manage'
    // CMP
    | 'cmp.devices.manage'
    | 'cmp.devices.create'
    | 'cmp.devices.edit'
    | 'cmp.devices.delete'
    | 'cmp.comparison.manage'
    // Calendar
    | 'service.calendar.manage'
    | 'service.calendar.create'
    | 'service.calendar.edit'
    | 'service.calendar.delete'
    // Brands
    | 'brands.manage'
    | 'brands.create'
    | 'brands.edit'
    | 'brands.delete'
    // Categories
    | 'categories.manage'
    | 'categories.create'
    | 'categories.edit'
    | 'categories.delete'
    // Customers
    | 'customers.manage'
    | 'customers.create'
    | 'customers.edit'
    | 'customers.delete'
    // Departments
    | 'departments.manage'
    | 'departments.create'
    | 'departments.edit'
    | 'departments.delete'
    // Roles
    | 'roles.manage'
    | 'roles.create'
    | 'roles.edit'
    | 'roles.delete'
    // Settings
    | 'uploads.manage'
    | 'configs.manage'
    | 'prompts.manage'
    | 'configs.notifications.manage'
    | 'configs.notifications.test'
    | 'smtp.manage'
    | 'email.manage'
    | 'expiry.email.manage'
    | 'settings.export'
    | 'settings.backup'
    | 'maintenance.manage'
    // Client portal
    | 'client.expiring.view'
    | 'client.overview.view'
    | 'client.products.view'
    | 'client.customers.view'
    | 'client.comparison.view';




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
