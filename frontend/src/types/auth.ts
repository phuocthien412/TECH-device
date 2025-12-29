// src/types/auth.ts
export const UserRole = {
    ADMIN: 'admin',
    MANAGER: 'manager',
    STAFF: 'staff',
} as const;

export type UserRole = typeof UserRole[keyof typeof UserRole];

export interface User {
    _id: string; // Mongo ID
    email: string;
    full_name: string;
    role: UserRole;
    is_active: boolean;
}

export interface AuthResponse {
    logged_in: boolean;
    role: UserRole;
}
