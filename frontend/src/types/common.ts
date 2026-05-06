/**
 * Shared utility types used across the entire frontend.
 * Import from here to avoid duplicate definitions.
 *
 * ┌─────────────────────────────────────────────────────────────────────┐
 * │  DO NOT add domain-specific types here (e.g. Device, User, Role).  │
 * │  This file is for generic, cross-cutting type utilities only.       │
 * └─────────────────────────────────────────────────────────────────────┘
 */

// ────────────────────────────────────────────────────────────
// API Response wrapper
// Canonical single source of truth for all backend responses.
// All fields except `data` are optional to accommodate different
// endpoint shapes without breaking consumers.
// ────────────────────────────────────────────────────────────
export interface ApiResponse<T> {
    success?: boolean;
    message?: string;
    data: T;
    error_code?: string;
}

// ────────────────────────────────────────────────────────────
// Responsive breakpoint flags
// Used by layout-aware components that need to react to screen size.
// "sm" = ≥576px, "md" = ≥768px
// ────────────────────────────────────────────────────────────
export type Breakpoints = {
    sm: boolean;
    md: boolean;
};
