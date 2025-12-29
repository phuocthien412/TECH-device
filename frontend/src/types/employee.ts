// src/types/employee.ts
// Version: 1.0 - Employee DTOs matching Backend
export interface Employee {
    _id: string;
    employee_code: string;
    email: string;
    full_name: string;
    department?: string;
    position?: string;
    phone?: string;
    profile_data?: Record<string, any>;
    is_active: boolean;
    created_at?: string;
    updated_at?: string;
}

export interface EmployeeCreate {
    employee_code: string;
    email: string;
    full_name: string;
    department?: string;
    position?: string;
    phone?: string;
    profile_data?: Record<string, any>;
}

export interface EmployeeUpdate {
    full_name?: string;
    department?: string;
    position?: string;
    phone?: string;
    profile_data?: Record<string, any>;
}
