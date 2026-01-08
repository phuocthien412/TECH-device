import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    Card,
    Typography,
    Badge,
    Button,
    Space,
    Empty,
    Tag,
    Select,
    Divider,
    Spin,
    Row,
    Col,
    Grid,
    Pagination,
} from 'antd';
import {
    CheckCircleOutlined,
    ExclamationCircleOutlined,
    InfoCircleOutlined,
    DeleteOutlined,
    CheckOutlined,
    BellOutlined,
    ReloadOutlined
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { notificationApi, type Notification } from '../../api/notificationApi';
import { useNotify } from '../../hooks/useNotify';
import { useAppStore } from '../../store/useAppStore';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { getNotificationStyles, ICON_COLORS, MODULE_COLORS } from '../../styles/notificationStyles';
import { useNavigate } from 'react-router-dom';

const { Title, Text, Paragraph } = Typography;
const { Option } = Select;

const NotificationList: React.FC = () => {
    const { t } = useTranslation();
    const { notify, contextHolder } = useNotify();
    const { theme: appTheme } = useAppStore();
    const isDark = appTheme === 'dark';
    const { confirm } = useConfirmPopup();
    const navigate = useNavigate();
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<{
        is_read?: boolean;
        module?: string;
    }>({});
    const [unreadCount, setUnreadCount] = useState(0);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const screens = Grid.useBreakpoint();
    const iconSize = screens.sm ? 28 : 22;
    const avatarBoxSize = screens.sm ? 48 : 40;

    const { colors, styles } = getNotificationStyles(isDark, screens);

    const fetchNotifications = useCallback(async () => {
        try {
            setLoading(true);
            const data = await notificationApi.getNotifications({
                limit: 100,
                ...filter
            });
            setNotifications(data || []);
        } catch (err) {
            console.error('Failed to fetch notifications:', err);
            notify('error', t('common.error'), t('admin.notifications.load_error'));
        } finally {
            setLoading(false);
        }
    }, [filter, notify, t]);

    const fetchUnreadCount = useCallback(async () => {
        try {
            const count = await notificationApi.getUnreadCount();
            setUnreadCount(count);
        } catch (err) {
            console.error('Failed to fetch unread count:', err);
        }
    }, []);

    useEffect(() => {
        fetchNotifications();
        fetchUnreadCount();
    }, [fetchNotifications, fetchUnreadCount]);

    // Reset pagination when filters change or data reloads
    useEffect(() => {
        setCurrentPage(1);
    }, [notifications.length, filter]);

    const handleMarkAsRead = async (id: string) => {
        try {
            await notificationApi.markAsRead(id);
            notify('success', t('common.success'), t('admin.notifications.mark_read_success'));
            fetchNotifications();
            fetchUnreadCount();
        } catch (err) {
            console.error('Failed to mark as read:', err);
            notify('error', t('common.error'), t('admin.notifications.mark_read_error'));
        }
    };

    const handleMarkAllAsRead = async () => {
        confirm({
            title: t('admin.notifications.confirm_mark_all_title', 'Confirm Mark All as Read'),
            content: t('admin.notifications.confirm_mark_all_content', 'Are you sure you want to mark all notifications as read?'),
            okType: 'primary',
            onConfirm: async () => {
                try {
                    await notificationApi.markAllAsRead();
                    notify('success', t('common.success'), t('admin.notifications.mark_all_success'));
                    fetchNotifications();
                    fetchUnreadCount();
                } catch (err) {
                    console.error('Failed to mark all as read:', err);
                    notify('error', t('common.error'), t('admin.notifications.mark_all_error'));
                }
            },
        });
    };

    const handleDelete = async (id: string) => {
        confirm({
            title: t('common.confirm_delete'),
            content: t('admin.notifications.confirm_delete_content', 'This notification will be permanently deleted. This action cannot be undone.'),
            okType: 'danger',
            onConfirm: async () => {
                try {
                    await notificationApi.deleteNotification(id);
                    notify('success', t('common.success'), t('admin.notifications.delete_success'));
                    fetchNotifications();
                    fetchUnreadCount();
                } catch (err) {
                    console.error('Failed to delete notification:', err);
                    notify('error', t('common.error'), t('admin.notifications.delete_error'));
                }
            },
        });
    };

    const getIcon = (type: Notification['type']) => {
        const iconStyle = { fontSize: 20 };
        switch (type) {
            case 'success':
                return <CheckCircleOutlined style={{ ...iconStyle, color: ICON_COLORS.success }} />;
            case 'error':
                return <ExclamationCircleOutlined style={{ ...iconStyle, color: ICON_COLORS.error }} />;
            case 'warning':
                return <ExclamationCircleOutlined style={{ ...iconStyle, color: ICON_COLORS.warning }} />;
            case 'info':
                return <InfoCircleOutlined style={{ ...iconStyle, color: ICON_COLORS.info }} />;
            default:
                return <BellOutlined style={{ ...iconStyle, color: ICON_COLORS.info }} />;
        }
    };

    const getModuleColor = (module: Notification['module']) => MODULE_COLORS[module] || 'default';

    const paginatedNotifications = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return notifications.slice(start, start + pageSize);
    }, [currentPage, notifications, pageSize]);

    const renderChanges = (changes?: Array<{ field: string; from?: string; to?: string }>) => {
        if (!changes || !Array.isArray(changes) || changes.length === 0) return null;
        return (
            <div style={{ marginTop: 6 }}>
                {changes.map((change, index) => (
                    <Text key={`${change.field}-${index}`} type="secondary" style={{ display: 'block', fontSize: 12 }}>
                        {change.field}: {change.from ?? '-'} {'->'} {change.to ?? '-'}
                    </Text>
                ))}
            </div>
        );
    };

    const resolveNotificationRoute = (item: Notification): string => {
        if (item.module === 'devices') {
            if (item.action !== 'delete' && item.target_id) {
                return `/admin/cmp/devices/${item.target_id}`;
            }
            return '/admin/cmp/devices';
        }
        if (item.module === 'brands') return '/admin/cmp/brands';
        if (item.module === 'categories') return '/admin/cmp/categories';
        if (item.module === 'employees') return '/admin/hrm/employees';
        if (item.module === 'prompts') return '/admin/settings/prompts';
        return '/admin/dashboard';
    };

    const handleOpenNotification = async (item: Notification) => {
        const route = resolveNotificationRoute(item);
        if (!item.is_read) {
            try {
                await notificationApi.markAsRead(item.id);
                fetchUnreadCount();
            } catch (err) {
                console.error('Failed to mark as read:', err);
            }
        }
        navigate(route);
    };

    return (
        <div style={styles.container as React.CSSProperties}>
            {contextHolder}
            <Card
                variant="borderless"
                style={styles.card as React.CSSProperties}
            >
                <div style={{ marginBottom: 24 }}>
                    <Row style={styles.headerRow as React.CSSProperties} align="middle" gutter={[12, 12]}>
                        <Col xs={24} sm="auto" style={styles.iconWrapper as React.CSSProperties}>
                            <Space align="center">
                                <BellOutlined style={{ fontSize: iconSize, color: '#1890ff' }} />
                                <Title level={screens.sm ? 2 : 4} style={{ margin: 0, color: colors.titleColor }}>
                                    {t('admin.notifications.title')}
                                </Title>
                            </Space>
                        </Col>
                        <Col xs={24} sm="auto" style={styles.buttonGroup as React.CSSProperties}>
                            <Space size="middle" orientation={screens.sm ? 'horizontal' : 'vertical'}>
                                <Button
                                    icon={<ReloadOutlined />}
                                    onClick={() => {
                                        fetchNotifications();
                                        fetchUnreadCount();
                                    }}
                                    style={styles.button as React.CSSProperties}
                                    block={!screens.sm}
                                >
                                    {t('admin.notifications.refresh')}
                                </Button>
                                <Badge
                                    count={unreadCount}
                                    overflowCount={99}
                                    style={styles.badge as React.CSSProperties}
                                >
                                    <Button
                                        style={styles.buttonUnread as React.CSSProperties}
                                        block={!screens.sm}
                                    >
                                        {t('admin.notifications.unread')}
                                    </Button>
                                </Badge>
                                {unreadCount > 0 && (
                                    <Button
                                        type="primary"
                                        icon={<CheckOutlined />}
                                        onClick={handleMarkAllAsRead}
                                        style={styles.buttonPrimary as React.CSSProperties}
                                        block={!screens.sm}
                                    >
                                        {t('admin.notifications.mark_all_read')}
                                    </Button>
                                )}
                            </Space>
                        </Col>
                    </Row>

                    <Space wrap size="middle" style={{ width: '100%' }}>
                        <Select
                            placeholder={t('admin.notifications.filter_status')}
                            style={{
                                width: screens.sm ? 180 : '100%',
                                borderRadius: '6px',
                            }}
                            allowClear
                            value={filter.is_read}
                            onChange={(value) => setFilter({ ...filter, is_read: value })}
                        >
                            <Option value={false}>
                                <Space>
                                    <Badge status="processing" />
                                    {t('admin.notifications.unread_only')}
                                </Space>
                            </Option>
                            <Option value={true}>
                                <Space>
                                    <CheckCircleOutlined style={{ color: '#52c41a' }} />
                                    {t('admin.notifications.read_only')}
                                </Space>
                            </Option>
                        </Select>

                        <Select
                            placeholder={t('admin.notifications.filter_module')}
                            style={{
                                width: screens.sm ? 180 : '100%',
                                borderRadius: '6px',
                            }}
                            allowClear
                            value={filter.module}
                            onChange={(value) => setFilter({ ...filter, module: value })}
                        >
                            <Option value="users">{t('admin.notifications.module_users')}</Option>
                            <Option value="employees">{t('admin.notifications.module_employees')}</Option>
                            <Option value="devices">{t('admin.notifications.module_devices')}</Option>
                            <Option value="brands">{t('admin.notifications.module_brands')}</Option>
                            <Option value="categories">{t('admin.notifications.module_categories')}</Option>
                            <Option value="prompts">{t('admin.notifications.module_prompts')}</Option>
                            <Option value="system">{t('admin.notifications.module_system')}</Option>
                        </Select>
                    </Space>
                </div>

                <Divider style={{ margin: '24px 0', borderColor: isDark ? '#1f2937' : undefined }} />

                <Spin spinning={loading} size="large">
                    {notifications.length === 0 ? (
                        <Empty
                            description={
                                <Space orientation="vertical" size="small">
                                    <Text type="secondary" style={{ fontSize: 16 }}>
                                        {t('admin.notifications.no_notifications')}
                                    </Text>
                                    <Text type="secondary" style={{ fontSize: 14 }}>
                                        {t('admin.notifications.caught_up')}
                                    </Text>
                                </Space>
                            }
                            image={Empty.PRESENTED_IMAGE_SIMPLE}
                            style={{ padding: '60px 0' }}
                        />
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            {paginatedNotifications.map((item) => (
                                <div
                                    key={item.id}
                                    style={{
                                        ...styles.listItem(item.is_read) as React.CSSProperties,
                                        display: 'flex',
                                        flexDirection: screens.sm ? 'row' : 'column',
                                        gap: 12,
                                        cursor: 'pointer',
                                    }}
                                    onClick={() => handleOpenNotification(item)}
                                    onMouseEnter={(e) => {
                                        e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.1)';
                                        e.currentTarget.style.transform = 'translateY(-2px)';
                                    }}
                                    onMouseLeave={(e) => {
                                        e.currentTarget.style.boxShadow = 'none';
                                        e.currentTarget.style.transform = 'translateY(0)';
                                    }}
                                >
                                    <div
                                        style={{
                                            ...styles.avatarBox(item.is_read) as React.CSSProperties,
                                            width: avatarBoxSize,
                                            height: avatarBoxSize,
                                            flexShrink: 0,
                                        }}
                                    >
                                        {getIcon(item.type)}
                                    </div>

                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <Space
                                            size="middle"
                                            wrap
                                            style={{
                                                width: '100%',
                                                justifyContent: 'space-between',
                                                alignItems: screens.sm ? 'center' : 'flex-start',
                                            }}
                                        >
                                            <Space size="middle" wrap>
                                                <Text
                                                    strong={!item.is_read}
                                                    style={styles.titleText(item.is_read) as React.CSSProperties}
                                                >
                                                    {item.title}
                                                </Text>
                                                {!item.is_read && (
                                                    <Badge
                                                        status="processing"
                                                        text={
                                                            <Text style={{ color: '#1890ff', fontSize: 12 }}>
                                                                {t('admin.notifications.new_label')}
                                                            </Text>
                                                        }
                                                    />
                                                )}
                                                <Tag
                                                    color={getModuleColor(item.module)}
                                                    style={styles.tag as React.CSSProperties}
                                                >
                                                    {item.module.toUpperCase()}
                                                </Tag>
                                            </Space>

                                            <Space size="small" wrap>
                                                {!item.is_read && (
                                                    <Button
                                                        type="text"
                                                        icon={<CheckOutlined />}
                                                        onClick={(event) => {
                                                            event.stopPropagation();
                                                            handleMarkAsRead(item.id);
                                                        }}
                                                        style={styles.buttonMarkRead as React.CSSProperties}
                                                    >
                                                        {t('admin.notifications.mark_read')}
                                                    </Button>
                                                )}
                                                <Button
                                                    type="text"
                                                    danger
                                                    icon={<DeleteOutlined />}
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        handleDelete(item.id);
                                                    }}
                                                    style={styles.buttonDelete as React.CSSProperties}
                                                >
                                                    {t('common.delete')}
                                                </Button>
                                            </Space>
                                        </Space>

                                        <div style={{ marginTop: 8 }}>
                                            <Paragraph style={styles.messageText as React.CSSProperties}>
                                                {item.message}
                                            </Paragraph>
                                            {renderChanges(item.metadata?.changes)}
                                            <Space separator={<Divider orientation="vertical" />} wrap>
                                                <Text type="secondary" style={{ fontSize: 12 }}>
                                                    {new Date(item.created_at).toLocaleString('vi-VN', {
                                                        hour: '2-digit',
                                                        minute: '2-digit',
                                                        day: '2-digit',
                                                        month: '2-digit',
                                                        year: 'numeric',
                                                    })}
                                                </Text>
                                                {item.target_name && (
                                                    <Text type="secondary" style={{ fontSize: 12 }}>
                                                        {t('admin.notifications.target', { name: item.target_name })}
                                                    </Text>
                                                )}
                                            </Space>
                                        </div>
                                    </div>
                                </div>
                            ))}

                            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 12 }}>
                                <Pagination
                                    current={currentPage}
                                    pageSize={pageSize}
                                    total={notifications.length}
                                    onChange={(page, size) => {
                                        setCurrentPage(page);
                                        setPageSize(size);
                                    }}
                                    showSizeChanger
                                    showTotal={(total) => t('admin.notifications.total', { count: total })}
                                />
                            </div>
                        </div>
                    )}
                </Spin>
            </Card>
        </div>
    );
};

export default NotificationList;

