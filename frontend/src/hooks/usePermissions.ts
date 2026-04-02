import { useState, useEffect, useCallback, useMemo } from 'react';
import type { PermissionKey, RoleItem } from '../types/admin';
import { USER_ROLES } from '../utils/auth';
import axiosClient from '../api/axiosClient';

export const usePermissions = (userRole: string | null) => {
    const [permissions, setPermissions] = useState<PermissionKey[] | null>(null);
    const [permissionsLoading, setPermissionsLoading] = useState(false);

    // Load permissions from backend
    const loadPermissions = useCallback(async () => {
        if (!userRole) {
            setPermissions([]);
            return;
        }
        setPermissionsLoading(true);
        try {
            const res = await axiosClient.get('/roles');
            const list = ((res as any)?.data || []) as RoleItem[];
            const currentRole = list.find((role) => role.key === userRole);
            const perms = currentRole?.permissions || [];
            console.log('Loaded permissions for role', userRole, ':', perms);
            setPermissions(perms);
        } catch (error) {
            console.error('Failed to load role permissions', error);
            setPermissions([]);
        } finally {
            setPermissionsLoading(false);
        }
    }, [userRole]);

    useEffect(() => {
        loadPermissions();

        // Listen for role permission updates
        const handlePermissionUpdate = (event: any) => {
            console.log('Received permission update event:', event.detail);
            loadPermissions();
        };

        window.addEventListener('rolePermissionsUpdated', handlePermissionUpdate);

        return () => {
            window.removeEventListener('rolePermissionsUpdated', handlePermissionUpdate);
        };
    }, [loadPermissions]);

    const hasPermission = useCallback(
        (permission?: PermissionKey) => {
            // ADMIN always has all permissions
            if (userRole === USER_ROLES.ADMIN) return true;

            if (!permission) return true;
            if (permissions === null) return false; // deny while loading
            const result = permissions.includes(permission);
            console.log('Checking permission', permission, ':', result, 'Available:', permissions);
            return result;
        },
        [permissions, userRole]
    );

    // Route permission rules
    const routePermissionRules = useMemo(
        () => [
            { pattern: /^\/admin\/cmp\/devices/, permission: 'cmp.devices.manage' as PermissionKey },
            { pattern: /^\/admin\/cmp\/expiring/, permission: 'devices.expiring.manage' as PermissionKey },
            { pattern: /^\/admin\/cmp\/overview/, permission: 'devices.manage' as PermissionKey },
            { pattern: /^\/admin\/cmp\/customers/, permission: 'customers.manage' as PermissionKey },
            { pattern: /^\/admin\/cmp\/brands/, permission: 'brands.manage' as PermissionKey },
            { pattern: /^\/admin\/cmp\/categories/, permission: 'categories.manage' as PermissionKey },
            { pattern: /^\/admin\/calendar/, permission: 'service.calendar.manage' as PermissionKey },
            { pattern: /^\/admin\/hrm\/employees/, permission: 'employees.manage' as PermissionKey },
            { pattern: /^\/admin\/hrm\/departments/, permission: 'departments.manage' as PermissionKey },
            { pattern: /^\/admin\/settings\/roles/, permission: 'roles.manage' as PermissionKey, roles: [USER_ROLES.ADMIN] },
            { pattern: /^\/admin\/settings\/prompts/, permission: 'configs.manage' as PermissionKey },
            { pattern: /^\/admin\/settings\/smtp/, permission: 'smtp.manage' as PermissionKey },
            { pattern: /^\/admin\/settings\/reports/, permission: 'configs.manage' as PermissionKey },
            { pattern: /^\/admin\/settings\/export/, permission: 'settings.export' as PermissionKey },
            { pattern: /^\/admin\/settings\/maintenance/, permission: 'maintenance.manage' as PermissionKey, roles: [USER_ROLES.ADMIN] },
            { pattern: /^\/client\/comparison/, permission: 'client.comparison.view' as PermissionKey },
            { pattern: /^\/client\/cmp-products/, permission: 'client.comparison.view' as PermissionKey },
        ],
        []
    );

    return {
        permissions,
        permissionsLoading,
        hasPermission,
        routePermissionRules,
    };
};
