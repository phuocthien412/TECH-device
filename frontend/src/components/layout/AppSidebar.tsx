import React, { useMemo, useState } from 'react';
import {
    LayoutDashboard,
    Boxes,
    Bell,
    User,
    Laptop,
    Users,
    ShieldCheck,
    Settings,
    Mail,
    CalendarDays,
    ChevronDown,
    ChevronRight,
    Wrench,
} from 'lucide-react';
import type { PermissionKey } from '../../types/admin';
import { USER_ROLES } from '../../utils/auth';
import '../../styles/admin/app-sidebar/app-sidebar.css';

type NavItem = {
    key: string;
    icon?: React.ReactNode;
    label: React.ReactNode;
    children?: NavItem[];
    requiredPermission?: PermissionKey;
    forceRoles?: string[];
    type?: 'item' | 'group';
};

type TranslationFunction = (key: string, defaultValue?: string) => string;

type AppSidebarProps = {
    isMobile: boolean;
    collapsed: boolean;
    drawerOpen: boolean;
    onCloseDrawer: () => void;
    selectedKey: string;
    onNavigate: (key: string) => void;
    t: TranslationFunction;
    userRole: string | null;
    hasPermission: (permission?: PermissionKey) => boolean;
};

const buildMenuItems = (t: AppSidebarProps['t']): NavItem[] => [
    {
        key: 'g_general',
        type: 'group',
        label: t('admin.sidebar.general', 'General'),
        children: [
            {
                key: '/admin/dashboard',
                icon: <LayoutDashboard size={18} />,
                label: t('common.dashboard'),
            },
            {
                key: '/admin/notifications',
                icon: <Bell size={18} />,
                label: t('admin.notifications.title'),
            },
        ],
    },
    {
        key: 'g_services',
        type: 'group',
        label: t('admin.sidebar.services', 'Services'),
        children: [
            {
                key: '/admin/calendar',
                icon: <CalendarDays size={18} />,
                label: t('admin.calendar.menu', 'Service Calendar'),
                requiredPermission: 'service.calendar.manage',
            },
            {
                key: '/admin/srl/overview',
                icon: <Boxes size={18} />,
                label: t('admin.overview.menu', 'Overview'),
                requiredPermission: 'devices.manage',
            },
            {
                key: '/admin/cmp/customers',
                icon: <User size={18} />,
                label: t('common.customers'),
                requiredPermission: 'customers.manage',
            },
        ],
    },
    {
        key: 'g_assets',
        type: 'group',
        label: t('admin.sidebar.assets', 'Assets'),
        children: [
            {
                key: 'cmp',
                icon: <Laptop size={18} />,
                label: t('common.cmp'),
                requiredPermission: 'devices.manage',
                children: [
                    { key: '/admin/srl/devices', label: t('common.devices'), requiredPermission: 'devices.manage' },
                    { key: '/admin/cmp/devices', label: t('common.cmp_devices'), requiredPermission: 'cmp.devices.manage' },
                    { key: '/admin/srl/expiring', label: t('admin.expiring.menu'), requiredPermission: 'devices.expiring.manage' },
                    { key: '/admin/cmp/brands', label: t('common.brands'), requiredPermission: 'brands.manage' },
                    { key: '/admin/cmp/categories', label: t('common.categories'), requiredPermission: 'categories.manage' },
                ],
            },
        ],
    },
    {
        key: 'g_hr',
        type: 'group',
        label: t('admin.sidebar.hr', 'HR & Access'),
        children: [
            {
                key: 'hrm',
                icon: <Users size={18} />,
                label: t('common.hrm'),
                children: [
                    { key: '/admin/hrm/employees', label: t('common.employees'), requiredPermission: 'employees.manage' },
                    { key: '/admin/hrm/departments', label: t('hrm.departments.title'), requiredPermission: 'departments.manage' },
                ],
            },
            {
                key: '/admin/settings/roles',
                icon: <ShieldCheck size={18} />,
                label: t('admin.role_permissions.title'),
                requiredPermission: 'roles.manage',
                forceRoles: [USER_ROLES.ADMIN],
            },
        ],
    },
    {
        key: 'g_system',
        type: 'group',
        label: t('admin.sidebar.system', 'System'),
        children: [
            {
                key: 'settings',
                icon: <Settings size={18} />,
                label: t('common.settings'),
                children: [
                    {
                        key: '/admin/settings/prompts',
                        label: t('common.ai_prompts'),
                        requiredPermission: 'configs.manage',
                    },
                    {
                        key: '/admin/settings/export',
                        label: t('admin.export.menu'),
                        requiredPermission: 'settings.export',
                    },
                    {
                        key: '/admin/settings/backup',
                        label: t('admin.backup.menu', 'Backup & Restore'),
                        requiredPermission: 'settings.backup',
                    },
                    {
                        key: '/admin/settings/maintenance',
                        icon: <Wrench size={18} />,
                        label: t('admin.maintenance.menu', 'Bảo trì Hệ thống'),
                        requiredPermission: 'maintenance.manage',
                    },
                ],
            },
        ],
    },
    {
        key: '/admin/email',
        icon: <Mail size={18} />,
        label: t('admin.email.menu', 'Email'),
        requiredPermission: 'email.manage',
        children: [
            {
                key: '/admin/email/smtp',
                label: t('admin.smtp.menu', 'SMTP'),
                requiredPermission: 'smtp.manage',
            },
            {
                key: '/admin/email/send',
                label: t('admin.email.send_menu', 'Gửi mail'),
                requiredPermission: 'expiry.email.manage',
            },
            {
                key: '/admin/email/history',
                label: t('admin.email.history_menu', 'Lịch sử mail'),
                requiredPermission: 'expiry.email.manage',
            },
            {
                key: '/admin/email/settings',
                label: t('admin.email.settings_menu', 'Cấu hình thông báo'),
                requiredPermission: 'configs.notifications.manage',
            },
            {
                key: '/admin/email/test',
                label: t('admin.email.test_menu', 'Test auto gửi'),
                requiredPermission: 'configs.notifications.manage',
            },
        ],
    },
];

const filterMenuItems = (
    items: NavItem[],
    userRole: string | null,
    hasPermission: AppSidebarProps['hasPermission']
): NavItem[] =>
    items
        .map((item) => {
            if (item.forceRoles && (!userRole || !item.forceRoles.includes(userRole))) {
                return null;
            }
            if (item.requiredPermission && !hasPermission(item.requiredPermission)) {
                return null;
            }

            const { children, ...rest } = item;

            if (children) {
                const filteredChildren = filterMenuItems(children, userRole, hasPermission);

                if (!filteredChildren.length) return null;
                return { ...rest, children: filteredChildren } as NavItem;
            }
            return rest as NavItem;
        })
        .filter((item): item is NavItem => item !== null);

const AppSidebar: React.FC<AppSidebarProps> = ({
    isMobile,
    collapsed,
    drawerOpen,
    onCloseDrawer,
    selectedKey,
    onNavigate,
    t,
    userRole,
    hasPermission,
}) => {
    const menuItems = useMemo(
        () => filterMenuItems(buildMenuItems(t), userRole, hasPermission),
        [hasPermission, t, userRole]
    );
    const [openGroups, setOpenGroups] = useState<string[]>(['cmp', 'settings', 'hrm', '/admin/email']);

    const toggleGroup = (key: string) => {
        setOpenGroups((prev) =>
            prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
        );
    };

    const renderItems = (items: NavItem[]) => (
        <ul className="app-sidebar-nav">
            {items.map((item) => {
                if (item.type === 'group') {
                    if (collapsed) {
                        return (
                            <li key={item.key} className="app-sidebar-group collapsed-group">
                                <div className="app-sidebar-divider"></div>
                                {item.children && renderItems(item.children)}
                            </li>
                        );
                    }
                    return (
                        <li key={item.key} className="app-sidebar-group">
                            <div className="app-sidebar-group-label">
                                {item.label}
                            </div>
                            {item.children && renderItems(item.children)}
                        </li>
                    );
                }

                const isActive = selectedKey === item.key;
                const hasChildren = Boolean(item.children?.length);
                const isOpen = hasChildren && openGroups.includes(item.key);

                return (
                    <li key={item.key} className={`app-sidebar-item-wrapper ${isActive ? 'is-active' : ''}`}>
                        <button
                            type="button"
                            className={`app-sidebar-item ${hasChildren ? 'has-children' : ''} ${isActive ? 'active' : ''}`}
                            onClick={() => {
                                if (hasChildren) {
                                    toggleGroup(item.key);
                                    return;
                                }
                                onNavigate(item.key);
                            }}
                            title={collapsed ? (item.label as string) : undefined}
                        >
                            {item.icon && <span className="app-sidebar-icon">{item.icon}</span>}
                            {!collapsed && <span className="app-sidebar-label">{item.label}</span>}
                            {hasChildren && !collapsed && (
                                <span className="app-sidebar-caret">
                                    {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                                </span>
                            )}
                        </button>

                        {hasChildren && !collapsed && isOpen && (
                            <div className="app-sidebar-subnav-wrapper">
                                <ul className="app-sidebar-subnav">
                                    {item.children!.map((child) => {
                                        const childActive = selectedKey === child.key;
                                        return (
                                            <li key={child.key} className={childActive ? 'is-active' : ''}>
                                                <button
                                                    type="button"
                                                    className={`app-sidebar-subitem ${childActive ? 'active' : ''}`}
                                                    onClick={() => onNavigate(child.key)}
                                                >
                                                    {child.label}
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        )}
                    </li>
                );
            })}
        </ul>
    );

    if (isMobile) {
        return (
            <div className={`app-sidebar-drawer ${drawerOpen ? 'is-open' : ''}`}>
                <div className="app-sidebar-drawer-overlay" onClick={onCloseDrawer} />
                <div className="app-sidebar-panel">
                    <div className="app-sidebar-logo">
                        <img src="/images/customer-logo.png" alt="AITC" />
                    </div>
                    {renderItems(menuItems)}
                </div>
            </div>
        );
    }

    return (
        <aside className={`app-sidebar ${collapsed ? 'is-collapsed' : ''}`}>
            <div className="app-sidebar-logo">
                {collapsed ? (
                    <img src="/images/customer-logo.png" alt="NC" />
                ) : (
                    <img src="/images/customer-logo.png" alt="AITC" />
                )}
            </div>
            {renderItems(menuItems)}
        </aside>
    );
};

export default AppSidebar;
