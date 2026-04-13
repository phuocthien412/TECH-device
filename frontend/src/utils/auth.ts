// src/utils/auth.ts
// Role-based access control utilities

export const USER_ROLES = {
    ADMIN: 'admin',
    MANAGER: 'manager', 
    STAFF: 'staff',
    CLIENT: 'client'
} as const;

export type UserRole = typeof USER_ROLES[keyof typeof USER_ROLES];

export const AUTH_SESSION_STORAGE_KEY = 'auth_session_id';
export const POST_LOGIN_TARGET_STORAGE_KEY = 'post_login_target';

const createAuthSessionId = (): string => {
    try {
        return crypto.randomUUID();
    } catch {
        return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    }
};

export const getAuthSessionId = (): string | null => {
    try {
        return sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    } catch {
        return null;
    }
};

export const rotateAuthSessionId = (): string => {
    const nextId = createAuthSessionId();
    try {
        sessionStorage.setItem(AUTH_SESSION_STORAGE_KEY, nextId);
    } catch {
        // noop
    }
    return nextId;
};

export const clearAuthSessionId = (): void => {
    try {
        sessionStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    } catch {
        // noop
    }
};

export const setPostLoginTarget = (path: string): void => {
    try {
        sessionStorage.setItem(POST_LOGIN_TARGET_STORAGE_KEY, path);
    } catch {
        // noop
    }
};

export const getPostLoginTarget = (): string | null => {
    try {
        return sessionStorage.getItem(POST_LOGIN_TARGET_STORAGE_KEY);
    } catch {
        return null;
    }
};

export const clearPostLoginTarget = (): void => {
    try {
        sessionStorage.removeItem(POST_LOGIN_TARGET_STORAGE_KEY);
    } catch {
        // noop
    }
};

// Get user role from localStorage or API response
export const getUserRole = (): UserRole | null => {
    try {
        const userRole = localStorage.getItem('userRole');
        return userRole as UserRole || null;
    } catch {
        return null;
    }
};

// Set user role in localStorage
export const setUserRole = (role: UserRole): void => {
    localStorage.setItem('userRole', role);
};

// Clear user role from localStorage
export const clearUserRole = (): void => {
    localStorage.removeItem('userRole');
};

// Clear app caches and persisted state on logout
export const clearAppCaches = (): void => {
    try {
        localStorage.clear();
        sessionStorage.clear();
    } catch {
        // noop
    }
};

// Check if user has admin access (admin, manager, staff)
export const hasAdminAccess = (role: UserRole | null): boolean => {
    if (!role) return false;
    return (role === USER_ROLES.ADMIN || role === USER_ROLES.MANAGER || role === USER_ROLES.STAFF);
};

// Check if user has manager-or-above access (admin or manager)
export const hasManagerAccess = (role: UserRole | null): boolean => {
    if (!role) return false;
    return role === USER_ROLES.ADMIN || role === USER_ROLES.MANAGER;
};

// Check if user is client only
export const isClientOnly = (role: UserRole | null): boolean => {
    return role === USER_ROLES.CLIENT;
};

// Check specific role
export const hasRole = (role: UserRole | null, requiredRole: UserRole): boolean => {
    return role === requiredRole;
};
