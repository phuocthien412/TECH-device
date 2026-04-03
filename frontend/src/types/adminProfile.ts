import { UserRole } from './auth';

export interface ProfileFormValues {
    full_name: string;
    old_password?: string;
    password?: string;
    confirm_password?: string;
    email?: string;
    avatar?: string;
    phone?: string;
}

export interface ApiResponse<T> {
    success: boolean;
    message: string;
    data: T;
    error_code?: string;
}

export interface UserData {
    full_name?: string;
    email?: string;
    avatar?: string;
    role?: UserRole;
    department?: string;
    phone?: string;
}
