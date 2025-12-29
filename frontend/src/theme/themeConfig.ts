import type { ThemeConfig } from 'antd';

export const premiumTheme: ThemeConfig = {
    token: {
        colorPrimary: '#1890ff', // Vibrant Accent
        colorSuccess: '#52c41a',
        colorWarning: '#faad14',
        colorError: '#f5222d',
        colorInfo: '#1890ff',

        // Typography
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
        fontSize: 14,

        // Layout
        borderRadius: 8, // Softer corners
        wireframe: false,
    },
    components: {
        Button: {
            borderRadius: 6,
            controlHeight: 40, // Taller buttons for premium feel
            boxShadow: '0 2px 0 rgba(0, 0, 0, 0.045)',
        },
        Card: {
            borderRadius: 12, // Very soft corners for cards
            boxShadowTertiary: '0 1px 2px 0 rgba(0, 0, 0, 0.03), 0 1px 6px -1px rgba(0, 0, 0, 0.02), 0 2px 4px 0 rgba(0, 0, 0, 0.02)',
        },
        Table: {
            borderRadiusLG: 12,
            headerSplitColor: 'transparent', // Cleaner look
        },
        Layout: {
            // bodyBg: '#f0f2f5', // Let algorithm handle it
            headerBg: '#001529', // Deep Blue for Header (Keep for brand identity, or change if needed)
        },
        Menu: {
            darkItemBg: '#001529',
        }
    }
};
