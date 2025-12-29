// Notification List Styles
import type { CSSProperties } from 'react';

interface NotificationStyles {
    colors: Record<string, string>;
    styles: {
        container: CSSProperties;
        card: CSSProperties;
        headerRow: CSSProperties;
        iconWrapper: CSSProperties;
        buttonGroup: CSSProperties;
        filterSpace: CSSProperties;
        emptyContainer: CSSProperties;
        listItem: (isRead: boolean) => CSSProperties;
        avatarBox: (isRead: boolean) => CSSProperties;
        titleText: (isRead: boolean) => CSSProperties;
        messageText: CSSProperties;
        tag: CSSProperties;
        button: CSSProperties;
        buttonPrimary: CSSProperties;
        buttonUnread: CSSProperties;
        buttonMarkRead: CSSProperties;
        buttonDelete: CSSProperties;
        badge: CSSProperties;
    };
}

export const getNotificationStyles = (isDark: boolean, screens: { sm?: boolean; md?: boolean }): NotificationStyles => {
    const colors = {
        containerBg: isDark ? '#0f1720' : '#f5f5f5',
        cardBg: isDark ? '#111827' : '#ffffff',
        cardShadow: isDark ? '0 1px 0 rgba(255,255,255,0.02)' : '0 2px 8px rgba(0,0,0,0.1)',
        titleColor: isDark ? '#e6eef8' : '#262626',
        textColor: isDark ? '#d1d5db' : '#595959',
        borderColor: isDark ? '#1f2937' : '#f0f0f0',
        readBg: isDark ? '#0b1220' : '#ffffff',
        unreadBg: isDark ? 'linear-gradient(to right, #071028 0%, #0b1220 100%)' : 'linear-gradient(to right, #f0f7ff 0%, #ffffff 100%)',
        readBorder: isDark ? '#111827' : '#f0f0f0',
        unreadBorder: isDark ? '#0f2a44' : '#d6e4ff',
        avatarBg: '#e6f7ff',
        avatarBgRead: '#f5f5f5',
    };

    const styles = {
        container: {
            padding: '24px',
            background: colors.containerBg,
            minHeight: '100vh',
        } as CSSProperties,
        card: {
            borderRadius: '12px',
            boxShadow: colors.cardShadow,
            background: colors.cardBg,
        } as CSSProperties,
        headerRow: {
            marginBottom: 12,
        } as CSSProperties,
        iconWrapper: {
            display: 'flex',
            alignItems: 'center',
        } as CSSProperties,
        buttonGroup: {
            marginLeft: 'auto',
        } as CSSProperties,
        filterSpace: {
            width: '100%',
        } as CSSProperties,
        emptyContainer: {
            padding: '60px 0',
        } as CSSProperties,
        listItem: (isRead: boolean): CSSProperties => ({
            background: isRead ? colors.readBg : colors.unreadBg,
            borderLeft: isRead ? '3px solid transparent' : '3px solid #1890ff',
            padding: screens.sm ? '20px 24px' : '12px',
            marginBottom: 12,
            borderRadius: '8px',
            border: '1px solid',
            borderColor: isRead ? colors.readBorder : colors.unreadBorder,
            transition: 'all 0.3s ease',
            cursor: 'pointer',
        }),
        avatarBox: (isRead: boolean): CSSProperties => ({
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: isRead ? colors.avatarBgRead : colors.avatarBg,
        }),
        titleText: (isRead: boolean): CSSProperties => ({
            fontSize: screens.sm ? 16 : 14,
            color: isDark ? (isRead ? '#9ca3af' : '#e6eef8') : isRead ? '#595959' : '#262626',
        }),
        messageText: {
            marginBottom: 8,
            color: colors.textColor,
            fontSize: screens.sm ? 14 : 13,
            lineHeight: 1.6,
            overflowWrap: 'anywhere' as const,
        } as CSSProperties,
        tag: {
            borderRadius: '4px',
            fontWeight: 500,
            padding: '2px 10px',
        } as CSSProperties,
        button: {
            borderRadius: '6px',
        } as CSSProperties,
        buttonPrimary: {
            borderRadius: '6px',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            border: 'none',
            fontWeight: 500,
        } as CSSProperties,
        buttonUnread: {
            borderRadius: '6px',
            background: isDark ? '#0b1220' : '#f0f7ff',
            border: isDark ? '1px solid #1f2937' : '1px solid #d6e4ff',
            color: isDark ? '#8ab4ff' : '#1890ff',
            fontWeight: 500,
        } as CSSProperties,
        buttonMarkRead: {
            color: '#52c41a',
            fontWeight: 500,
            borderRadius: '6px',
        } as CSSProperties,
        buttonDelete: {
            fontWeight: 500,
            borderRadius: '6px',
        } as CSSProperties,
        badge: {
            backgroundColor: isDark ? '#ff6b6b' : '#ff4d4f',
            boxShadow: isDark ? '0 0 0 1px rgba(0,0,0,0.25)' : '0 0 0 1px #fff',
        } as CSSProperties,
    };

    return { colors, styles };
};

export const ICON_COLORS = {
    success: '#52c41a',
    error: '#ff4d4f',
    warning: '#faad14',
    info: '#1890ff',
};

export const MODULE_COLORS: Record<string, string> = {
    users: 'blue',
    employees: 'green',
    devices: 'purple',
    brands: 'orange',
    categories: 'cyan',
    prompts: 'magenta',
    system: 'default',
};
