import React, { useEffect, useState } from 'react';
import { Table, Tag, Switch, Card, Space, Button, Avatar, Tooltip, Typography, Modal, Grid } from 'antd';
import { ReloadOutlined, UserOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import { useTranslation } from 'react-i18next';
import type { User } from '../../types/auth';
import { useAppStore } from '../../store/useAppStore';
import '../../styles/admin-user-list.css';

interface ApiResponse<T> {
    data: T;
    message?: string;
    success?: boolean;
}

const roleColors: Record<string, string> = {
    admin: 'red',
    manager: 'blue',
    staff: 'purple',
    client: 'green',
};

const UserList: React.FC = () => {
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(false);
    const [updatingId, setUpdatingId] = useState<string | null>(null);
    const { notify, contextHolder } = useNotify();
    const { t } = useTranslation();
    const { user: currentUser } = useAppStore();
    const { Text } = Typography;
    const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;
    const screens = Grid.useBreakpoint();
    const avatarSize = screens.sm ? 40 : 32;

    const getImageUrl = (path?: string) => {
        if (!path || path.trim() === '') return '';
        if (path.startsWith('http')) return path;
        return `${FILE_BASE_URL}${path}`;
    };

    const fetchUsers = async () => {
        setLoading(true);
        try {
            const response = await axiosClient.get<ApiResponse<User[]>>('/users');
            const data = response as unknown as ApiResponse<User[]>;

            const currentId = currentUser?.id || currentUser?._id;
            const currentEmail = currentUser?.email;

            const filtered = (data.data ?? []).filter((u) => {
                if (u.role === 'admin') return false;
                const uid = u.id || u._id;
                if (currentId && uid && uid === currentId) return false;
                if (currentEmail && u.email === currentEmail) return false;
                return true;
            });

            setUsers(filtered);
        } catch (error: unknown) {
            console.error('Failed to fetch users', error);
            notify('error', t('common.error'), t('admin.user_list.fetch_failed'));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUsers();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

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
        Modal.confirm({
            title: t('admin.user_list.confirm_status_change', 'Confirm status change'),
            content: nextStatus
                ? t('admin.user_list.confirm_set_active', { name })
                : t('admin.user_list.confirm_set_inactive', { name }),
            okText: t('common.confirm', 'Yes'),
            cancelText: t('common.cancel', 'No'),
            onOk: () => handleToggleStatus(id, nextStatus),
        });
    };

    const handleToggleStatus = async (userId: string, isActive: boolean) => {
        if (!userId) {
            notify('error', t('common.error'), t('admin.user_list.missing_user_info'));
            return;
        }

        setUpdatingId(userId);
        try {
            await axiosClient.patch(`/users/${userId}/status`, null, {
                params: { is_active: isActive },
            });
            notify('success', t('common.success'), t('admin.user_list.update_success'));
            fetchUsers();
        } catch (error: unknown) {
            console.error('Failed to toggle user status', error);
            notify('error', t('common.error'), t('admin.user_list.update_failed'));
        } finally {
            setUpdatingId(null);
        }
    };

    const columns: ColumnsType<User> = [
        {
            title: t('admin.user_list.name'),
            dataIndex: 'full_name',
            key: 'full_name',
            render: (text: string, record) => (
                <Space className={screens.sm ? 'admin-user-list-name-cell' : 'admin-user-list-name-cell admin-user-list-name-cell-mobile'}>
                    <Avatar
                        size={avatarSize}
                        src={record.avatar ? getImageUrl(record.avatar) : undefined}
                        icon={<UserOutlined />}
                    />
                    <div className="admin-user-list-name-content">
                        <Text strong className="admin-user-list-name-text">{text || t('common.na')}</Text>
                        <div className="admin-user-list-name-email">{record.email}</div>
                    </div>
                </Space>
            ),
        },
        {
            title: t('admin.user_list.role'),
            dataIndex: 'role',
            key: 'role',
            width: 120,
            render: (role: string) => (
                <Tag color={roleColors[role] || 'default'} className="admin-user-list-role-tag">
                    {role || t('common.na')}
                </Tag>
            ),
        },
        {
            title: t('admin.user_list.status'),
            dataIndex: 'is_active',
            key: 'is_active',
            width: 180,
            render: (isActive: boolean, record) => {
                const id = record.id || record._id || '';
                const isAdmin = record.role === 'admin';
                return (
                    <Space className="admin-user-list-status-cell">
                        <Tag color={isActive ? 'success' : 'error'} className="admin-user-list-status-tag">
                            {isActive ? t('common.active') : t('common.inactive')}
                        </Tag>
                        <Tooltip title={isAdmin ? t('admin.user_list.admin_edit_not_allowed') : undefined}>
                            <Switch
                                size="small"
                                checked={isActive}
                                loading={updatingId === id}
                                disabled={isAdmin}
                                onChange={(checked) => confirmToggleStatus(record, checked)}
                            />
                        </Tooltip>
                    </Space>
                );
            },
        },
    ];

    const cardClassName = screens.md 
        ? 'admin-user-list-card-desktop' 
        : screens.sm 
            ? 'admin-user-list-card-tablet' 
            : 'admin-user-list-card-mobile';

    return (
        <div className="admin-user-list-container">
            {contextHolder}
            <Card
                title={t('admin.user_list.title')}
                extra={
                    <Tooltip title={t('admin.user_list.reload')}>
                        <Button icon={<ReloadOutlined />} onClick={fetchUsers} />
                    </Tooltip>
                }
                className={`admin-user-list-card ${cardClassName}`}
            >
                <Table
                    columns={columns}
                    dataSource={users}
                    rowKey={(record) => record.id || record._id || record.email}
                    loading={loading}
                    pagination={{ pageSize: 10 }}
                    scroll={{ x: 'max-content' }}
                />
            </Card>
        </div>
    );
};

export default UserList;
