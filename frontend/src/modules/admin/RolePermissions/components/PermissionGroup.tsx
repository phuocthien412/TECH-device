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

                    return (
                        <div key={permKey} className="permission-group">
                            <div className="permission-row">
                                <div className="permission-info">
                                    <span className="permission-label">
                                        {t(`admin.role_permissions.features.${normalized}_label` as any)}
                                    </span>
                                    <div className="permission-desc">
                                        {t(`admin.role_permissions.features.${normalized}_desc` as any)}
                                    </div>
                                </div>
                                <Switch
                                    checked={activePermissions.includes(permKey)}
                                    onChange={(checked) => onToggle(permKey, checked)}
                                />
                            </div>

                            {isNode && item.children && item.children.length > 0 && (
                                <div className="permission-children">
                                    {item.children.map((childKey) => {
                                        const childNorm = childKey.split('.').join('_');
                                        return (
                                            <div key={childKey} className="permission-row permission-child">
                                                <div className="permission-info">
                                                    <span className="permission-label">
                                                        {t(`admin.role_permissions.features.${childNorm}_label` as any)}
                                                    </span>
                                                    <div className="permission-desc">
                                                        {t(`admin.role_permissions.features.${childNorm}_desc` as any)}
                                                    </div>
                                                </div>
                                                <Switch
                                                    checked={activePermissions.includes(childKey)}
                                                    onChange={(checked) => onToggle(childKey, checked)}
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
