// src/theme/themeConfig.ts

// This file serves as the Single Source of Truth for the Application's Custom Design System.
// It replaces the previous Ant Design configuration.

export const theme = {
    colors: {
        primary: '#3b82f6', // Bright Blue
        secondary: '#64748b', // Slate
        success: '#22c55e', // Green
        warning: '#f59e0b', // Amber
        error: '#ef4444', // Red
        info: '#0ea5e9', // Sky

        background: {
            layout: '#f1f5f9',
            paper: '#ffffff',
            subtle: '#f8fafc',
        },

        text: {
            primary: '#0f172a',
            secondary: '#475569',
            disabled: '#94a3b8',
        },

        border: '#e2e8f0',
    },

    typography: {
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        fontSize: {
            xs: '12px',
            sm: '13px',
            base: '14px',
            lg: '16px',
            xl: '20px',
            '2xl': '24px',
        },
        fontWeight: {
            normal: 400,
            medium: 500,
            semibold: 600,
            bold: 700,
        },
    },

    borderRadius: {
        sm: '6px',
        md: '8px',
        lg: '12px',
        xl: '16px',
        full: '9999px',
    },

    shadows: {
        sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
        md: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
        lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
        xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
    },

    breakpoints: {
        xs: '480px',
        sm: '640px',
        md: '768px',
        lg: '1024px',
        xl: '1280px',
        '2xl': '1536px',
    },
};

// Helper for media queries
export const media = {
    sm: `@media (min-width: ${theme.breakpoints.sm})`,
    md: `@media (min-width: ${theme.breakpoints.md})`,
    lg: `@media (min-width: ${theme.breakpoints.lg})`,
    xl: `@media (min-width: ${theme.breakpoints.xl})`,
};

// Export as default for convenience
export default theme;

