import React, { useMemo } from 'react';
import { Layout, Menu, Drawer } from 'antd';
import {
    DashboardOutlined,
    AppstoreOutlined,
    BellOutlined,
    UserOutlined,
    LaptopOutlined,
    TeamOutlined,
    SafetyCertificateOutlined,
    SettingOutlined,
    CalendarOutlined,
} from '@ant-design/icons';
import type { MenuProps } from 'antd';
import type { PermissionKey } from '../../types/admin';
import { USER_ROLES } from '../../utils/auth';

const { Sider } = Layout;

type NavItem = {
    key: string;
    icon?: React.ReactNode;
    label: React.ReactNode;
    children?: NavItem[];
    requiredPermission?: PermissionKey;
    forceRoles?: string[];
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

const buildMenuItems = (
    t: AppSidebarProps['t']
): NavItem[] => [
        {
            key: '/admin/dashboard',
            icon: <DashboardOutlined />,
            label: t('common.dashboard'),
        },
        {
            key: '/admin/calendar',
            icon: <CalendarOutlined />,
            label: t('admin.calendar.menu', 'Service Calendar'),
            requiredPermission: 'service.calendar.manage',
        },
        {
            key: '/admin/cmp/overview',
            icon: <AppstoreOutlined />,
            label: t('admin.overview.menu', 'Overview'),
            requiredPermission: 'devices.manage',
        },
        {
            key: '/admin/notifications',
            icon: <BellOutlined />,
            label: t('admin.notifications.title'),
        },
        {
            key: '/admin/cmp/customers',
            icon: <UserOutlined />,
            label: t('common.customers'),
            requiredPermission: 'customers.manage',
        },
        {
            key: 'cmp',
            icon: <LaptopOutlined />,
            label: t('common.cmp'),
            requiredPermission: 'devices.manage',
            children: [
                { key: '/admin/cmp/devices', label: t('common.devices'), requiredPermission: 'devices.manage' },
                { key: '/admin/cmp/expiring', label: t('admin.expiring.menu'), requiredPermission: 'devices.expiring.manage' },
                { key: '/admin/cmp/brands', label: t('common.brands'), requiredPermission: 'brands.manage' },
                { key: '/admin/cmp/categories', label: t('common.categories'), requiredPermission: 'categories.manage' },
            ]
        },
        {
            key: '/admin/hrm/employees',
            icon: <TeamOutlined />,
            label: t('common.hrm'),
            requiredPermission: 'employees.manage',
            forceRoles: [USER_ROLES.ADMIN, USER_ROLES.MANAGER],
        },
        {
            key: '/admin/settings/roles',
            icon: <SafetyCertificateOutlined />,
            label: t('admin.role_permissions.title'),
            requiredPermission: 'roles.manage',
            forceRoles: [USER_ROLES.ADMIN, USER_ROLES.MANAGER],
        },
        {
            key: 'settings',
            icon: <SettingOutlined />,
            label: t('common.settings'),
            children: [
                { key: '/admin/settings/prompts', label: t('common.ai_prompts'), requiredPermission: 'configs.manage', forceRoles: [USER_ROLES.ADMIN, USER_ROLES.MANAGER] },
            ]
        },
    ];

const filterMenuItems = (
    items: NavItem[],
    userRole: string | null,
    hasPermission: AppSidebarProps['hasPermission']
): MenuProps['items'] =>
    items
        .map((item) => {
            if (item.forceRoles && (!userRole || !item.forceRoles.includes(userRole))) {
                return null;
            }
            if (item.requiredPermission && !hasPermission(item.requiredPermission)) {
                return null;
            }

            const { requiredPermission, forceRoles, children, ...rest } = item;

            if (children) {
                const filteredChildren = children
                    .map((child) => {
                        if (child.forceRoles && (!userRole || !child.forceRoles.includes(userRole))) {
                            return null;
                        }
                        if (child.requiredPermission && !hasPermission(child.requiredPermission)) {
                            return null;
                        }
                        const { requiredPermission: _, forceRoles: __, ...childRest } = child;
                        return childRest;
                    })
                    .filter((child) => child !== null);

                if (!filteredChildren.length) return null;
                return { ...rest, children: filteredChildren } as any;
            }
            return rest as any;
        })
        .filter((item) => item !== null);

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

    if (isMobile) {
        return (
            <Drawer
                placement="left"
                onClose={onCloseDrawer}
                open={drawerOpen}
                styles={{ body: { padding: 0 } }}
            >
                <Menu
                    theme="light"
                    mode="inline"
                    selectedKeys={[selectedKey]}
                    defaultOpenKeys={['cmp']}
                    items={menuItems}
                    onClick={({ key }) => onNavigate(key)}
                />
            </Drawer>
        );
    }

    return (
        <Sider trigger={null} collapsible collapsed={collapsed}>
            <div style={{ height: 48, margin: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {collapsed ? (
                    <img src="/images/customer-logo.png" alt="NC" style={{ height: 28, objectFit: 'contain' }} />
                ) : (
                    <img src="/images/customer-logo.png" alt="AITC" style={{ height: 36, objectFit: 'contain' }} />
                )}
            </div>
            <Menu
                theme="dark"
                mode="inline"
                selectedKeys={[selectedKey]}
                defaultOpenKeys={['cmp']}
                items={menuItems}
                onClick={({ key }) => onNavigate(key)}
            />
        </Sider>
    );
};

export default AppSidebar;
