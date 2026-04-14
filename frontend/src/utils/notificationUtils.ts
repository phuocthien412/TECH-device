// src/utils/notificationUtils.ts
// Shared notification utilities used by both AdminLayout (header dropdown)
// and NotificationList (full page). Update logic HERE once to affect both places.

import type { i18n as I18nType, TFunction } from 'i18next';
import type { Notification } from '../api/notificationApi';

// ─── Route Resolution ────────────────────────────────────────────────────────
// Single source of truth: maps notification module/action → admin route.
// Add new modules here so both header dropdown and NotificationList stay in sync.

export function resolveNotificationRoute(notif: {
    module?: string;
    action?: string;
    target_id?: string | number | null;
}): string {
    const { module, action, target_id } = notif;
    if (!module) return '/admin/notifications';

    switch (module) {
        case 'devices':
            return action !== 'delete' && target_id
                ? `/admin/srl/devices/${target_id}`
                : '/admin/srl/devices';

        case 'cmp.devices':
            return action !== 'delete' && target_id
                ? `/admin/cmp/devices/${target_id}`
                : '/admin/cmp/devices';

        case 'brands':
            return '/admin/cmp/brands';

        case 'categories':
            return '/admin/cmp/categories';

        case 'employees':
            return '/admin/hrm/employees';

        case 'prompts':
            return '/admin/settings/prompts';

        case 'roles':
            return '/admin/settings/roles';

        case 'system':
            // Service calendar actions are emitted with module='system'
            return '/admin/calendar';

        // 'users' has no dedicated admin page yet → fallback
        default:
            return '/admin/notifications';
    }
}

// ─── Content Translation ─────────────────────────────────────────────────────
// Single source of truth: resolves the display title & message for a notification.
// Priority: metadata translation keys → module/action i18n → raw title/message.

export interface NotificationContent {
    title: string;
    message: string;
}

export function getNotificationContent(
    notif: {
        title: string;
        message: string;
        module?: string;
        action?: string;
        target_name?: string | null;
        metadata?: Notification['metadata'];
    },
    t: TFunction,
    i18n: I18nType,
): NotificationContent {
    const { metadata, module, action, target_name, title, message } = notif;

    // 1st priority: explicit translation keys stored in metadata
    if (metadata?.title_translation_key && i18n.exists(metadata.title_translation_key)) {
        const translatedTitle = t(metadata.title_translation_key, metadata.title_translation_params);
        const baseMessage =
            metadata.translation_key && i18n.exists(metadata.translation_key)
                ? t(metadata.translation_key, metadata.translation_params)
                : message;

        // Include first change detail in the summary line (used by header dropdown)
        const firstChange = Array.isArray(metadata.changes) ? metadata.changes[0] : undefined;
        const detail = firstChange
            ? ` ${firstChange.field}: ${firstChange.from ?? '-'} → ${firstChange.to ?? '-'}`
            : '';

        return { title: translatedTitle, message: `${baseMessage}${detail}`.trim() };
    }

    // 2nd priority: derive from module + action keys
    if (module && action) {
        const resourceKey = `admin.notifications.module_${module}`;
        const actionTitleKey = `admin.notifications.crud.${action}_title`;
        const actionMsgKey = `admin.notifications.crud.${action}_message`;

        if (i18n.exists(resourceKey) && i18n.exists(actionTitleKey)) {
            const resourceName = t(resourceKey);
            const derivedTitle = t(actionTitleKey, { resource: resourceName });
            let derivedMessage = t(actionMsgKey, { resource: resourceName });
            if (target_name) {
                derivedMessage = `${derivedMessage} (${target_name})`;
            }
            return { title: derivedTitle, message: derivedMessage };
        }
    }

    // 3rd priority: raw values from DB
    return { title, message };
}
