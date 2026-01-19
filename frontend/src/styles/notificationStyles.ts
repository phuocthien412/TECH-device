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
        headerTitle: CSSProperties;
        select: CSSProperties;
        loadingContainer: CSSProperties;
        emptyStateContainer: CSSProperties;
        emptyStateIcon: CSSProperties;
        emptyStateTextWrapper: CSSProperties;
        emptyStateTitle: CSSProperties;
        emptyStateSubtitle: CSSProperties;
        listWrapper: CSSProperties;
        itemContent: CSSProperties;
        titleStrong: CSSProperties;
        messageWrapper: CSSProperties;
        changesWrapper: CSSProperties;
        changeItem: CSSProperties;
        deleteAllButton: CSSProperties;
        divider: CSSProperties;
        headerIcon: (size: number) => CSSProperties;
        topSection: CSSProperties;
        statusIcon: (color: string) => CSSProperties;
        headerRowContent: CSSProperties;
        notificationRow: CSSProperties;
        newBadge: CSSProperties;
        newBadgeDot: CSSProperties;
        meta: CSSProperties;
        metaSep: CSSProperties;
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
            padding: screens.sm ? '24px' : '12px',
            background: colors.containerBg,
            minHeight: '100vh',
            maxWidth: '100%',
            overflowX: 'hidden',
        } as CSSProperties,
        card: {
            borderRadius: '12px',
            boxShadow: colors.cardShadow,
            background: colors.cardBg,
            overflow: 'hidden',
        } as CSSProperties,
        headerRow: {
            marginBottom: screens.sm ? 24 : 16,
            display: 'flex',
            flexDirection: screens.sm ? 'row' : 'column',
            justifyContent: 'space-between',
            alignItems: screens.sm ? 'center' : 'flex-start',
            gap: screens.sm ? 0 : 16,
        } as CSSProperties,
        iconWrapper: {
            display: 'flex',
            alignItems: 'center',
        } as CSSProperties,
        buttonGroup: {
            marginLeft: screens.sm ? 'auto' : 0,
            width: screens.sm ? 'auto' : '100%',
        } as CSSProperties,
        filterSpace: {
            width: '100%',
        } as CSSProperties,
        emptyContainer: {
            padding: '60px 0',
        } as CSSProperties,
        listItem: (isRead: boolean): CSSProperties => ({
            display: 'flex',
            flexDirection: 'row',
            gap: 12,
            background: isRead ? colors.readBg : colors.unreadBg,
            borderLeft: isRead ? '3px solid transparent' : '3px solid #1890ff',
            padding: screens.sm ? '20px 24px' : '16px',
            marginBottom: 12,
            borderRadius: '8px',
            border: '1px solid',
            borderColor: isRead ? colors.readBorder : colors.unreadBorder,
            transition: 'all 0.3s ease',
            cursor: 'pointer',
        }),
        avatarBox: (isRead: boolean): CSSProperties => ({
            width: screens.sm ? 48 : 40,
            height: screens.sm ? 48 : 40,
            flexShrink: 0,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: isRead ? colors.avatarBgRead : colors.avatarBg,
        }),
        titleText: (isRead: boolean): CSSProperties => ({
            fontSize: screens.sm ? 16 : 15,
            color: isDark ? (isRead ? '#9ca3af' : '#e6eef8') : isRead ? '#595959' : '#262626',
        }),
        messageText: {
            marginBottom: 8,
            color: colors.textColor,
            fontSize: screens.sm ? 14 : 14,
            lineHeight: 1.6,
            overflowWrap: 'anywhere' as const,
        } as CSSProperties,
        tag: {
            borderRadius: '4px',
            fontWeight: 500,
            padding: '2px 10px',
            fontSize: 12,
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
        headerTitle: {
            margin: 0,
            color: colors.titleColor,
        } as CSSProperties,
        select: {
            width: screens.sm ? 180 : '100%',
        } as CSSProperties,
        loadingContainer: {
            padding: '40px 0',
            textAlign: 'center',
        } as CSSProperties,
        emptyStateContainer: {
            padding: '60px 0',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 16,
        } as CSSProperties,
        emptyStateIcon: {
            width: 80,
            height: 80,
            borderRadius: '50%',
            backgroundColor: isDark ? '#1f2937' : '#f3f4f6',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 8,
        } as CSSProperties,
        emptyStateTextWrapper: {
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
        } as CSSProperties,
        emptyStateTitle: {
            fontSize: 16,
            color: colors.textColor,
            fontWeight: 500,
        } as CSSProperties,
        emptyStateSubtitle: {
            fontSize: 14,
            color: colors.textColor,
            opacity: 0.7,
        } as CSSProperties,
        listWrapper: {
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
        } as CSSProperties,
        itemContent: {
            flex: 1,
            minWidth: 0,
        } as CSSProperties,
        titleStrong: {
            fontWeight: 600,
        } as CSSProperties,
        messageWrapper: {
            marginTop: 8
        } as CSSProperties,
        changesWrapper: {
            marginTop: 6,
        } as CSSProperties,
        changeItem: {
            display: 'block',
            fontSize: 12,
            color: colors.textColor
        } as CSSProperties,
        deleteAllButton: {
            borderRadius: '6px',
            backgroundColor: '#FEE2E2',
            color: '#DC2626',
            borderColor: '#FEE2E2',
            fontWeight: 500,
        } as CSSProperties,
        divider: {
            margin: '24px 0',
            borderColor: colors.borderColor,
        } as CSSProperties,
        headerIcon: (size: number): CSSProperties => ({
            width: size,
            height: size,
            color: '#1890ff',
        }),
        topSection: {
            marginBottom: 24,
        } as CSSProperties,
        statusIcon: (color: string): CSSProperties => ({
            width: 20,
            height: 20,
            color: color,
        }),
        headerRowContent: {
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 12,
            width: screens.sm ? 'auto' : '100%',
            flexDirection: screens.sm ? 'row' : 'column',
        } as CSSProperties,
        notificationRow: {
            width: '100%',
            justifyContent: 'space-between',
            alignItems: screens.sm ? 'center' : 'flex-start',
            display: 'flex',
            flexDirection: screens.sm ? 'row' : 'column',
            gap: screens.sm ? 0 : 8,
        } as CSSProperties,
        newBadge: {
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            color: isDark ? '#69b1ff' : '#1890ff',
        } as CSSProperties,
        newBadgeDot: {
            width: 6,
            height: 6,
            borderRadius: '50%',
            backgroundColor: 'currentColor',
        } as CSSProperties,
        meta: {
            display: 'flex',
            flexWrap: 'wrap',
            gap: screens.sm ? 8 : 4,
            fontSize: 12,
            color: colors.textColor,
            opacity: 0.7, // Assuming text-secondary maps to this or similar
            flexDirection: screens.sm ? 'row' : 'column',
        } as CSSProperties,
        metaSep: {
            display: screens.sm ? 'inline' : 'none',
            color: colors.borderColor,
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
