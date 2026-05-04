// src/types/employee.ts
// Version: 1.0 - Employee DTOs matching Backend
export interface Employee {
    _id: string;
    employee_code: string;
    email: string;
    full_name: string;
    role?: string;
    is_active: boolean;
    department?: string;
    position?: string;
    phone?: string;
    avatar?: string;
    profile_data?: Record<string, unknown>;
    created_at?: string;
    updated_at?: string;
}

export interface EmployeeCreate {
    employee_code: string;
    email: string;
    full_name: string;
    role?: string;
    password: string;
    is_active?: boolean;
    department?: string;
    position?: string;
    phone?: string;
    avatar?: string;
    profile_data?: Record<string, unknown>;
}

export interface EmployeeUpdate {
    full_name?: string;
    role?: string;
    password?: string;
    is_active?: boolean;
    department?: string;
    position?: string;
    phone?: string;
    avatar?: string;
    profile_data?: Record<string, unknown>;
}
