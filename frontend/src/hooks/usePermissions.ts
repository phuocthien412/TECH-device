import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { PermissionKey, RoleItem } from '../types/admin';
import { USER_ROLES } from '../utils/auth';
import axiosClient from '../api/axiosClient';
import { useAppStore } from '../store/useAppStore';
import { getAuthSessionId } from '../utils/auth';
import type { ApiResponse } from '../types/device';

type RoutePermissionRule = {
    pattern: RegExp;
    permission?: PermissionKey;
    roles?: string[];
};

export const usePermissions = (userRole: string | null) => {
    const permissions = useAppStore(state => state.permissions);
    const setPermissions = useAppStore(state => state.setPermissions);
    const [permissionsLoading, setPermissionsLoading] = useState(false);
    const lastLoadedRoleRef = useRef<string | null>(null);
    const lastLoadedSessionRef = useRef<string | null>(getAuthSessionId());
    const authSessionId = getAuthSessionId();

    // Load permissions from backend
    const loadPermissions = useCallback(async (force = false) => {
        if (!userRole) {
            setPermissions([]);
            lastLoadedRoleRef.current = null;
            lastLoadedSessionRef.current = authSessionId;
            return;
        }
        
        // Skip only when permissions were loaded for the same role and not forced.
        if (
            permissions !== null &&
            !force &&
            lastLoadedRoleRef.current === userRole &&
            lastLoadedSessionRef.current === authSessionId
        ) {
            return;
        }

        setPermissionsLoading(true);
        try {
            const res = await axiosClient.get<ApiResponse<RoleItem[]>>('/roles');
            const list = res.data ?? [];
            const currentRole = list.find((role) => role.key === userRole);
            const perms = currentRole?.permissions || [];
            console.log('Loaded permissions for role', userRole, ':', perms);
            setPermissions(perms);
            lastLoadedRoleRef.current = userRole;
            lastLoadedSessionRef.current = authSessionId;
        } catch (error) {
            console.error('Failed to load role permissions', error);
            setPermissions([]);
            lastLoadedRoleRef.current = userRole;
            lastLoadedSessionRef.current = authSessionId;
        } finally {
            setPermissionsLoading(false);
        }
    }, [authSessionId, userRole, permissions, setPermissions]);

    useEffect(() => {
        loadPermissions();

        // Listen for role permission updates
        const handlePermissionUpdate = (event: Event) => {
            const customEvent = event as CustomEvent<{ roleKey?: string }>;
            const roleKey = customEvent.detail?.roleKey;
            if (!userRole) return;
            if (roleKey && roleKey !== userRole) return;

            console.log('Received permission update event:', customEvent.detail);
            loadPermissions(true);
        };

        window.addEventListener('rolePermissionsUpdated', handlePermissionUpdate);

        return () => {
            window.removeEventListener('rolePermissionsUpdated', handlePermissionUpdate);
        };
    }, [authSessionId, loadPermissions, userRole]);

    const hasPermission = useCallback(
        (permission?: PermissionKey) => {
            // ADMIN always has all permissions
            if (userRole === USER_ROLES.ADMIN) return true;

            if (!permission) return true;
            if (permissions === null) return false; // deny while loading

            const result = permissions.includes(permission) || (
                permission.endsWith('.view') && permissions.includes(permission.replace(/\.view$/, '.manage'))
            );
            console.log('Checking permission', permission, ':', result, 'Available:', permissions);
            return result;
        },
        [permissions, userRole]
    );

    // Route permission rules
    const routePermissionRules = useMemo<RoutePermissionRule[]>(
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
            { pattern: /^\/admin\/settings\/roles/, permission: 'roles.manage' as PermissionKey },
            { pattern: /^\/admin\/settings\/prompts/, permission: 'prompts.manage' as PermissionKey },
            { pattern: /^\/admin\/settings\/smtp/, permission: 'smtp.manage' as PermissionKey },
            { pattern: /^\/admin\/settings\/email\/send(\/|$)/, permission: 'expiry.email.manage' as PermissionKey },
            { pattern: /^\/admin\/settings\/email\/history(\/|$)/, permission: 'expiry.email.manage' as PermissionKey },
            { pattern: /^\/admin\/settings\/email\/test(\/|$)/, permission: 'configs.notifications.test' as PermissionKey },
            { pattern: /^\/admin\/settings\/email(\/|$)/, permission: 'smtp.manage' as PermissionKey },
            { pattern: /^\/admin\/email\/send(\/|$)/, permission: 'expiry.email.manage' as PermissionKey },
            { pattern: /^\/admin\/email\/history(\/|$)/, permission: 'expiry.email.manage' as PermissionKey },
            { pattern: /^\/admin\/email\/smtp(\/|$)/, permission: 'smtp.manage' as PermissionKey },
            { pattern: /^\/admin\/email\/test(\/|$)/, permission: 'configs.notifications.test' as PermissionKey },
            { pattern: /^\/admin\/email(\/|$)/, permission: 'smtp.manage' as PermissionKey },
            { pattern: /^\/admin\/settings\/reports/, permission: 'configs.manage' as PermissionKey },
            { pattern: /^\/admin\/settings\/export/, permission: 'settings.export' as PermissionKey },
            { pattern: /^\/admin\/settings\/maintenance/, permission: 'maintenance.manage' as PermissionKey },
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
