import React from 'react';
import { useTranslation } from 'react-i18next';
import Switch from '../../../../components/ui/Switch';
import type { PermissionKey } from '../../../../types/admin';

type PermissionNode = {
    key: PermissionKey;
    children?: PermissionKey[];
};

interface PermissionGroupProps {
    title: string;
    titleClass: string;
    keys: (PermissionKey | PermissionNode)[];
    activePermissions: PermissionKey[];
    onToggle: (key: PermissionKey, checked: boolean) => void;
}

const PermissionGroup: React.FC<PermissionGroupProps> = ({
    title, titleClass, keys, activePermissions, onToggle
}) => {
    const { t } = useTranslation();

    return (
        <div>
            <div className={`permission-group-title ${titleClass}`}>{title}</div>
            <div className="permission-list">
                {keys.map((item) => {
                    const isNode = typeof item === 'object';
                    const permKey = isNode ? item.key : item;
                    const normalized = permKey.split('.').join('_');
                    const children = isNode ? (item.children ?? []) : [];
                    const hasChildren = children.length > 0;

                    const parentChecked = activePermissions.includes(permKey);
                    const activeChildren = hasChildren
                        ? children.filter((c) => activePermissions.includes(c))
                        : [];
                    const someChildrenActive = activeChildren.length > 0 && activeChildren.length < children.length;
                    const allChildrenActive = hasChildren && activeChildren.length === children.length;

                    // Nếu tất cả children active → parent phải được check
                    // Dùng allChildrenActive OR parentChecked để hiển thị đúng
                    const displayChecked = parentChecked || allChildrenActive;

                    return (
                        <div key={permKey} className="permission-group">
                            <div className={`permission-row ${hasChildren ? 'permission-row-parent' : ''}`}>
                                <div className="permission-info">
                                    <span className="permission-label">
                                        {t(`admin.role_permissions.features.${normalized}_label` as string)}
                                    </span>
                                    <div className="permission-desc">
                                        {t(`admin.role_permissions.features.${normalized}_desc` as string)}
                                    </div>
                                </div>
                                <div className="permission-switch-wrap">
                                    {someChildrenActive && (
                                        <span className="permission-indeterminate-dot" title="Một số quyền con đang bật" />
                                    )}
                                    <Switch
                                        checked={displayChecked}
                                        onChange={(checked) => onToggle(permKey, checked)}
                                    />
                                </div>
                            </div>

                            {hasChildren && (
                                <div className={`permission-children ${!displayChecked ? 'permission-children-collapsed' : ''}`}>
                                    {children.map((childKey) => {
                                        const childNorm = childKey.split('.').join('_');
                                        return (
                                            <div key={childKey} className="permission-row permission-child">
                                                <div className="permission-info">
                                                    <span className="permission-label">
                                                        {t(`admin.role_permissions.features.${childNorm}_label` as string)}
                                                    </span>
                                                    <div className="permission-desc">
                                                        {t(`admin.role_permissions.features.${childNorm}_desc` as string)}
                                                    </div>
                                                </div>
                                                <Switch
                                                    checked={activePermissions.includes(childKey)}
                                                    onChange={(checked) => onToggle(childKey, checked)}
                                                    disabled={!displayChecked}
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default PermissionGroup;
