// src/types/auth.ts
export const UserRole = {
    ADMIN: 'admin',
    MANAGER: 'manager',
    STAFF: 'staff',
    CLIENT: 'client',
} as const;

export type UserRole = typeof UserRole[keyof typeof UserRole];

export interface User {
    _id?: string; // Mongo ID from backend responses
    id?: string;  // Normalized ID
    email: string;
    full_name: string;
    role: UserRole;
    is_active: boolean;
    avatar?: string;
    permissions?: string[];
}

export interface AuthResponse {
    logged_in: boolean;
    role: UserRole;
}
