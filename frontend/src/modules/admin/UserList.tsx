import React, { useEffect, useMemo, useState } from 'react';
import { useNotify } from '../../hooks/useNotify';
import { useTranslation } from 'react-i18next';
import { RefreshCw } from 'lucide-react';
import type { User } from '../../types/auth';
import { useAppStore } from '../../store/useAppStore';
import { usePermissions } from '../../hooks/usePermissions';
import '../../styles/admin/user-list/admin-user-list.css';
import Button from '../../components/ui/Button';
import { useUsers, useRoles, useUpdateUserStatus, useUpdateUserRole } from '../../hooks/useUsers';
import HighlightText from '../../components/common/HighlightText';
import SearchActionInput from '../../components/common/SearchActionInput';

const UserList: React.FC = () => {
    const [searchQuery, setSearchQuery] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const { notify, contextHolder } = useNotify();
    const { t } = useTranslation();
    const currentUser = useAppStore(state => state.user);
    const { hasPermission } = usePermissions(currentUser?.role || null);
    const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;
    const pageSizes = [5, 10, 20];
    const canEdit = hasPermission('users.edit');

    const { data: users = [], isLoading: usersLoading, refetch: fetchUsers } = useUsers();
    const { data: rolesConfig = [] } = useRoles();
    const { mutateAsync: updateStatus } = useUpdateUserStatus();
    const { mutateAsync: updateRole } = useUpdateUserRole();
    
    // Fallback logic inside component to filter roles
    const roles = rolesConfig;

    const getImageUrl = (path?: string) => {
        if (!path || path.trim() === '') return '';
        if (path.startsWith('http')) return path;
        return `${FILE_BASE_URL}${path}`;
    };

    const getInitials = (user: User) => {
        const source = (user.full_name || user.email || '').trim();
        if (!source) return '?';
        if (source.includes(' ')) {
            return source
                .split(' ')
                .filter(Boolean)
                .slice(0, 2)
                .map((chunk) => chunk[0].toUpperCase())
                .join('');
        }
        return source.slice(0, 2).toUpperCase();
    };



    const confirmToggleStatus = (user: User, nextStatus: boolean) => {
        const id = user.id || user._id || '';
        if (!id) {
            notify('error', t('common.error'), t('admin.user_list.missing_user_info'));
            return;
        }
        if (user.role === 'admin') {
            notify('error', t('common.error'), t('admin.user_list.admin_edit_not_allowed'));
            return;
        }

        const name = user.full_name || user.email || t('common.na');
        const message = nextStatus
            ? t('admin.user_list.confirm_set_active', { name })
            : t('admin.user_list.confirm_set_inactive', { name });
        const confirmed = window.confirm(
            `${t('admin.user_list.confirm_status_change', 'Confirm status change')}\n\n${message}`,
        );
        if (confirmed) {
            handleToggleStatus(id, nextStatus);
        }
    };

    const [updatingId, setUpdatingId] = useState<string | null>(null);
    const handleToggleStatus = async (userId: string, isActive: boolean) => {
        if (!userId) {
            notify('error', t('common.error'), t('admin.user_list.missing_user_info'));
            return;
        }

        setUpdatingId(userId);
        try {
            await updateStatus({ userId, isActive });
            notify('success', t('common.success'), t('admin.user_list.update_success'));
        } catch (error: unknown) {
            console.error('Failed to toggle user status', error);
            notify('error', t('common.error'), t('admin.user_list.update_failed'));
        } finally {
            setUpdatingId(null);
        }
    };

    const availableRoles = useMemo(() => {
        const base = roles.length
            ? roles
            : [
                { key: 'manager', name: 'Manager' },
                { key: 'staff', name: 'Staff' },
                { key: 'client', name: 'Client' },
            ];
        if (currentUser?.role === 'manager') {
            return base.filter((r) => r.key === 'staff');
        }
        return base.filter((r) => r.key !== 'admin');
    }, [currentUser?.role, roles]);

    const [roleUpdatingId, setRoleUpdatingId] = useState<string | null>(null);
    const handleRoleChange = async (record: User, newRole: string) => {
        if (record.role === newRole) return;
        const id = record.id || record._id;
        if (!id) {
            notify('error', t('common.error'), 'Missing user id');
            return;
        }
        setRoleUpdatingId(id);
        try {
            await updateRole({ userId: id, role: newRole });
            notify('success', t('common.success'), 'Role updated');
        } catch (error: unknown) {
            console.error('Failed to update role', error);
            notify('error', t('common.error'), 'Role update failed');
        } finally {
            setRoleUpdatingId(null);
        }
    };

    const filteredUsers = useMemo(() => {
        const q = searchQuery.toLowerCase().trim();
        if (!q) return users;
        return users.filter(u => 
            (u.full_name || '').toLowerCase().includes(q) ||
            (u.email || '').toLowerCase().includes(q) ||
            (u.role || '').toLowerCase().includes(q)
        );
    }, [users, searchQuery]);

    const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
    const pagedUsers = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return filteredUsers.slice(start, start + pageSize);
    }, [currentPage, pageSize, filteredUsers]);

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    useEffect(() => {
        setCurrentPage(1);
    }, [pageSize]);

    return (
        <div className="admin-user-list-container">
            {contextHolder}
            <div className="admin-user-list-card">
                <div className="admin-user-list-card-header">
                    <div className="admin-user-list-title">{t('admin.user_list.title')}</div>
                    <Button
                        variant="secondary"
                        size="small"
                        icon={<RefreshCw size={16} />}
                        onClick={() => fetchUsers()}
                        disabled={usersLoading}
                    >
                        {t('admin.user_list.reload')}
                    </Button>
                    <SearchActionInput
                        placeholder={t('admin.user_list.search_placeholder', 'Search users...')}
                        value={searchQuery}
                        onChange={setSearchQuery}
                        onSearch={() => {}}
                        onClear={() => setSearchQuery('')}
                        size="small"
                        className="admin-user-search"
                    />
                </div>
                {usersLoading ? (
                    <div className="admin-user-list-loading">Loading...</div>
                ) : (
                    <div className="admin-user-list-table">
                        <table>
                            <thead>
                                <tr>
                                    <th>{t('admin.user_list.name')}</th>
                                    <th>Role</th>
                                    <th>{t('admin.user_list.status')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {pagedUsers.length ? (
                                    pagedUsers.map((record) => {
                                        const id = record.id || record._id || '';
                                        const isAdmin = record.role === 'admin';
                                        const isRoleUpdating = roleUpdatingId === id;
                                        return (
                                            <tr key={id || record.email}>
                                                <td>
                                                    <div className="admin-user-list-name-cell">
                                                        <div className="admin-user-list-avatar">
                                                            {record.avatar ? (
                                                                <img
                                                                    src={getImageUrl(record.avatar)}
                                                                    alt={record.full_name || record.email || 'user'}
                                                                    loading="lazy"
                                                                />
                                                            ) : (
                                                                <span>{getInitials(record)}</span>
                                                            )}
                                                        </div>
                                                        <div className="admin-user-list-name-content">
                                                            <div className="admin-user-list-name-text">
                                                                <HighlightText text={record.full_name || t('common.na')} query={searchQuery} />
                                                            </div>
                                                            <div className="admin-user-list-name-email">
                                                                <HighlightText text={record.email || ''} query={searchQuery} />
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td>
                                                    <div className="admin-user-list-role-cell">
                                                        <select
                                                            value={record.role}
                                                            className="admin-user-list-select"
                                                            disabled={!canEdit || isRoleUpdating || record.role === 'admin'}
                                                            onChange={(event) => handleRoleChange(record, event.target.value)}
                                                        >
                                                            {availableRoles.map((role) => (
                                                                <option key={role.key} value={role.key}>
                                                                    {role.name || role.key}
                                                                </option>
                                                            ))}
                                                        </select>
                                                        {isRoleUpdating ? (
                                                            <span className="admin-user-list-inline-spinner">Updating...</span>
                                                        ) : null}
                                                    </div>
                                                </td>
                                                <td>
                                                    <div className="admin-user-list-status-cell">
                                                        <span
                                                            className={`admin-user-list-tag ${record.is_active ? 'is-active' : 'is-inactive'}`}
                                                        >
                                                            {record.is_active ? t('common.active') : t('common.inactive')}
                                                        </span>
                                                        <label
                                                            className={`admin-user-list-switch ${isAdmin ? 'is-disabled' : ''}`}
                                                            title={isAdmin ? t('admin.user_list.admin_edit_not_allowed') : ''}
                                                        >
                                                            <input
                                                                type="checkbox"
                                                                checked={record.is_active}
                                                                disabled={!canEdit || isAdmin || updatingId === id}
                                                                onChange={(event) => confirmToggleStatus(record, event.target.checked)}
                                                            />
                                                            <span className="admin-user-list-slider" />
                                                        </label>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={3} className="admin-user-list-empty">
                                            {t('common.no_data', 'No data')}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
                <div className="admin-user-list-pagination">
                    <button
                        type="button"
                        className="admin-user-list-page-btn"
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        disabled={currentPage === 1}
                    >
                        Prev
                    </button>
                    <div className="admin-user-list-page-info">
                        {currentPage} / {totalPages}
                    </div>
                    <button
                        type="button"
                        className="admin-user-list-page-btn"
                        onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                        disabled={currentPage === totalPages}
                    >
                        Next
                    </button>
                    <label className="admin-user-list-page-size">
                        Rows
                        <select value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}>
                            {pageSizes.map((size) => (
                                <option key={size} value={size}>
                                    {size}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
            </div>
        </div>
    );
};

export default UserList;
