import React, { useEffect, useMemo, useState } from 'react';
import { Table, Card, Space, Button, Typography, Tooltip, Grid, Tag, Popconfirm, message } from 'antd';
import type { TableProps } from 'antd';
import { ReloadOutlined, EditOutlined, PlusOutlined, UpOutlined, DownOutlined, DeleteOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import SmartImport from './SmartImport';
import { formatDate, truncateText } from '../../utils/commonHelpers';
import SearchInput from '../../components/common/SearchInput';
import AppPagination from '../../components/common/AppPagination';
import '../../styles/device-list.css';
import type { Device, ApiResponse } from '../../types/device';
const { Text } = Typography;


const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string): string => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${FILE_BASE_URL}${path}`;
};

const getSpecValue = (record: Device, key: string): string => {
    const rawValue = record.specs?.[key];
    if (rawValue === null || rawValue === undefined) return '';
    if (typeof rawValue === 'string') return rawValue;
    if (typeof rawValue === 'number') return String(rawValue);
    if (Array.isArray(rawValue)) return rawValue.join(', ');
    return String(rawValue);
};

const parseDateSafe = (value: string): Date | null => {
    if (!value) return null;
    // ISO-like
    const iso = new Date(value);
    if (!Number.isNaN(iso.getTime())) return iso;

    // dd/MM/yyyy or MM/dd/yyyy
    const parts = value.split(/[/-]/).map((p) => Number(p));
    if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
        const [a, b, c] = parts;
        // Heuristic: if first part > 12 -> dd/MM/yyyy, else assume MM/dd/yyyy
        const day = a > 12 ? a : b;
        const month = a > 12 ? b : a;
        const year = c;
        const parsed = new Date(Date.UTC(year, month - 1, day));
        if (!Number.isNaN(parsed.getTime())) return parsed;
    }

    return null;
};

const getDaysRemaining = (endDateValue: string): number | null => {
    if (!endDateValue) return null;
    const end = parseDateSafe(endDateValue);
    if (!end) return null;
    const today = new Date();
    const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    const diffMs = end.getTime() - todayUTC;
    return Math.floor(diffMs / (1000 * 60 * 60 * 24));
};

const DeviceList: React.FC = () => {
    const [devices, setDevices] = useState<Device[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchValue, setSearchValue] = useState('');
    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 20,
        total: 0
    });
    const [useClientPagination, setUseClientPagination] = useState(false);
    const [sortState, setSortState] = useState<{ columnKey?: string; order?: 'ascend' | 'descend' }>({});
    const screens = Grid.useBreakpoint();
    const isMobile = !screens.md;
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [showActions, setShowActions] = useState(false);

    const fetchDevices = async (
        page = 1,
        pageSize = 20,
        searchText = searchValue,
        fetchAll = false,
        viewPageSize?: number
    ) => {
        setLoading(true);
        try {
            const fetchLimit = fetchAll ? pageSize : pageSize;
            const skip = fetchAll ? 0 : (page - 1) * pageSize;
            const response = await axiosClient.get<ApiResponse<Device[]>>('/cmp/devices', {
                params: {
                    skip,
                    limit: fetchLimit,
                    ...(searchText ? { search: searchText } : {})
                }
            });
            // Type assertion since interceptor unwraps response.data
            const apiResponse = response as unknown as ApiResponse<Device[]>;

            if (apiResponse.success && Array.isArray(apiResponse.data)) {
                setDevices(apiResponse.data);

                // Fetch total count for pagination
                const countResponse = await axiosClient.get<ApiResponse<{ count: number }>>('/cmp/devices/count', {
                    params: searchText ? { search: searchText } : undefined
                });
                const countApiResponse = countResponse as unknown as ApiResponse<{ count: number }>;
                const total = countApiResponse.success ? countApiResponse.data.count : apiResponse.data.length;

                setPagination(prev => ({
                    ...prev,
                    current: page,
                    pageSize: fetchAll ? (viewPageSize ?? prev.pageSize) : pageSize,
                    total
                }));
                setUseClientPagination(fetchAll);
            } else {
                console.error('Invalid response format:', response);
                setDevices([]);
            }
        } catch (error) {
            console.error('Failed to fetch devices', error);
            setDevices([]);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id: string) => {
        setLoading(true);
        try {
            await axiosClient.delete(`/cmp/devices/${id}`);
            message.success(t('common.success'));
            const page = useClientPagination ? 1 : pagination.current;
            fetchDevices(page, pagination.pageSize, searchValue);
        } catch (error) {
            console.error('Delete device failed', error);
            message.error(t('common.error'));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDevices(pagination.current, pagination.pageSize);
    }, []);

    const handleSearch = (value: string) => {
        const trimmed = value.trim();
        setSearchValue(trimmed);
        fetchDevices(1, pagination.pageSize, trimmed);
        setUseClientPagination(false);
    };

    const extractImages = (record: Device): string[] => {
        if (!record.raw_data) return [];
        if (Array.isArray(record.raw_data.images)) {
            return record.raw_data.images.filter((img): img is string => Boolean(img));
        }
        if (record.raw_data.image) {
            return [record.raw_data.image].filter(Boolean);
        }
        return [];
    };

    const getPrimaryImage = (record: Device): string | undefined => {
        const images = extractImages(record);
        return images.length > 0 ? images[0] : undefined;
    };

    const getServiceStatusMeta = (value?: string): { color?: string; label: string } | null => {
        if (!value) return null;
        switch (value) {
            case 'active':
                return { color: 'green', label: t('cmp.device_list.service_status_active') };
            case 'replaced':
                return { color: 'blue', label: t('cmp.device_list.service_status_replaced') };
            case 'exchanged':
                return { color: 'purple', label: t('cmp.device_list.service_status_exchanged') };
            case 'repaired':
                return { color: 'gold', label: t('cmp.device_list.service_status_repaired') };
            default:
                return { label: value };
        }
    };

    const sortedDevices = useMemo(() => {
        if (!useClientPagination) return devices;
        if (sortState.columnKey !== 'days_remaining' || !sortState.order) return devices;
        const copy = [...devices];
        copy.sort((a, b) => {
            const endA = getSpecValue(a, 'End Date') || getSpecValue(a, 'end_date');
            const endB = getSpecValue(b, 'End Date') || getSpecValue(b, 'end_date');
            const daysA = getDaysRemaining(endA);
            const daysB = getDaysRemaining(endB);
            const normalizedA = daysA === null ? Number.POSITIVE_INFINITY : daysA;
            const normalizedB = daysB === null ? Number.POSITIVE_INFINITY : daysB;
            return sortState.order === 'descend' ? normalizedB - normalizedA : normalizedA - normalizedB;
        });
        return copy;
    }, [devices, sortState, useClientPagination]);

    const pagedDevices = useMemo(() => {
        if (!useClientPagination) return devices;
        const start = (pagination.current - 1) * pagination.pageSize;
        return sortedDevices.slice(start, start + pagination.pageSize);
    }, [devices, pagination.current, pagination.pageSize, sortedDevices, useClientPagination]);

    const columns: ColumnsType<Device> = [
        {
            title: t('cmp.device_list.image'),
            dataIndex: 'raw_data',
            key: 'image',
            width: isMobile ? 60 : 80,
            responsive: ['sm'],
            render: (_, record) => {
                const primaryImage = getPrimaryImage(record);
                const imgSrc = primaryImage ? getImageUrl(primaryImage) : '/images/customer-logo.png';

                return (
                    <img
                        src={imgSrc}
                        alt={record.name}
                        className={`device-list-image-preview ${isMobile ? 'mobile' : 'desktop'}`}
                        onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            if (target.src !== window.location.origin + '/images/customer-logo.png') {
                                target.src = '/images/customer-logo.png';
                            }
                        }}
                    />
                );
            }
        },
        {
            title: t('cmp.device_list.device_name'),
            dataIndex: 'name',
            key: 'name',
            sorter: (a, b) => a.name.localeCompare(b.name),
            render: (text, record) => (
                <a
                    onClick={() => navigate(`/admin/cmp/devices/${record._id}`)}
                    className={`device-list-name-link ${isMobile ? 'mobile' : 'desktop'}`}
                    title={text}
                >
                    {text}
                </a>
            ),
        },

        {
            title: t('cmp.device_list.contract'),
            key: 'contract',
            width: 200,
            render: (_, record) => {
                const contractId = getSpecValue(record, 'Contract ID') || getSpecValue(record, 'contract_id');
                const dealName = getSpecValue(record, 'Deal Name') || getSpecValue(record, 'deal_name');
                return (
                    <div className="device-list-spec-container">
                        <Text code className="device-list-code-text">{contractId || '-'}</Text>
                        {dealName ? <Text>{dealName}</Text> : <Text type="secondary">-</Text>}
                    </div>
                );
            }
        },
        {
            title: t('cmp.device_list.serial'),
            key: 'serial',
            width: 160,
            render: (_, record) => {
                const serial = getSpecValue(record, 'Serial Number') || getSpecValue(record, 'serial_number');
                return serial ? <Text>{serial}</Text> : <Text type="secondary">-</Text>;
            }
        },
        {
            title: 'SLA',
            key: 'sla',
            width: 200,
            render: (_, record) => {
                const slaDetail = getSpecValue(record, 'Service Level Agreement') || getSpecValue(record, 'SLA') || getSpecValue(record, 'service_level_agreement') || getSpecValue(record, 'sla');
                const year = getSpecValue(record, 'Maintenance Year') || getSpecValue(record, 'year') || getSpecValue(record, 'maintenance_year');
                return (
                    <div className="device-list-spec-container">
                        {slaDetail ? <Text>{slaDetail}</Text> : <Text type="secondary">-</Text>}
                        {year && <Text type="secondary">{year}</Text>}
                    </div>
                );
            }
        },
        {
            title: t('cmp.device_list.timeline'),
            key: 'timeline',
            width: 200,
            render: (_, record) => {
                const start = getSpecValue(record, 'Start Date') || getSpecValue(record, 'start_date');
                const end = getSpecValue(record, 'End Date') || getSpecValue(record, 'end_date');
                const startText = start ? formatDate(start) : '-';
                const endText = end ? formatDate(end) : '-';
                return (
                    <div className="device-list-timeline-container">
                        <Text type="secondary">Start: {startText}</Text>
                        <Text type="secondary">End: {endText}</Text>
                    </div>
                );
            },
            responsive: ['md']
        },
        {
            title: t('cmp.device_list.days_remaining'),
            key: 'days_remaining',
            width: 140,
            defaultSortOrder: 'ascend',
            sorter: (a, b) => {
                const endA = getSpecValue(a, 'End Date') || getSpecValue(a, 'end_date');
                const endB = getSpecValue(b, 'End Date') || getSpecValue(b, 'end_date');
                const daysA = getDaysRemaining(endA);
                const daysB = getDaysRemaining(endB);
                const normalizedA = daysA === null ? Number.POSITIVE_INFINITY : daysA;
                const normalizedB = daysB === null ? Number.POSITIVE_INFINITY : daysB;
                return normalizedA - normalizedB;
            },
            render: (_, record) => {
                const end = getSpecValue(record, 'End Date') || getSpecValue(record, 'end_date');
                const days = getDaysRemaining(end);
                if (days === null) return <Text type="secondary">-</Text>;
                let color: string = 'green';
                let label = t('cmp.device_list.active', { days });
                if (days < 0) {
                    color = 'red';
                    label = t('cmp.device_list.expired');
                } else if (days <= 90) {
                    color = 'orange';
                    label = t('cmp.device_list.expiring_soon', { days });
                }
                return <Tag color={color}>{label}</Tag>;
            }
        },
        {
            title: t('cmp.device_list.status'),
            key: 'status',
            width: 120,
            render: (_, record) => {
                const end = getSpecValue(record, 'End Date') || getSpecValue(record, 'end_date');
                const days = getDaysRemaining(end);
                if (days === null) return <Tag>{t('cmp.device_list.status_unknown')}</Tag>;
                if (days < 0) return <Tag color="red">{t('cmp.device_list.expired')}</Tag>;
                if (days <= 90) return <Tag color="orange">{t('cmp.device_list.expiring_label')}</Tag>;
                return <Tag color="green">{t('cmp.device_list.active_short')}</Tag>;
            }
        },
        {
            title: t('cmp.device_list.service_status'),
            key: 'service_status',
            width: 160,
            render: (_, record) => {
                const meta = getServiceStatusMeta(record.service_status);
                if (!meta) return <Text type="secondary">-</Text>;
                return <Tag color={meta.color}>{meta.label}</Tag>;
            }
        },
        {
            title: t('cmp.device_list.note'),
            key: 'note',
            width: 200,
            render: (_, record) => {
                const note = getSpecValue(record, 'Note') || getSpecValue(record, 'note');
                if (!note) {
                    return <Text type="secondary">-</Text>;
                }
                const preview = truncateText(note, 60);
                return (
                    <Tooltip title={note}>
                        <Text>{preview}</Text>
                    </Tooltip>
                );
            }
        },

        {
            title: t('cmp.device_list.actions'),
            key: 'actions',
            width: 100,
            fixed: 'right',
            hidden: !showActions,
            render: (_, record) => (
                <Space size="small">
                    <Tooltip title={t('common.edit')}>
                        <Button
                            type="link"
                            size={isMobile ? 'small' : 'middle'}
                            icon={<EditOutlined />}
                            onClick={() => navigate(`/admin/cmp/devices/${record._id}/edit`)}
                        />
                    </Tooltip>
                    <Popconfirm
                        title={t('common.confirm_delete')}
                        onConfirm={() => handleDelete(record._id)}
                    >
                        <Button
                            type="link"
                            danger
                            size={isMobile ? 'small' : 'middle'}
                            icon={<DeleteOutlined />}
                            className={`device-list-action-button ${isMobile ? 'mobile' : 'desktop'}`}
                        />
                    </Popconfirm>
                </Space>
            )
        }
    ];

    const handleTableChange: TableProps<Device>['onChange'] = (pager, _filters, sorter) => {
        if (Array.isArray(sorter)) return;
        setSortState({ columnKey: sorter?.columnKey?.toString(), order: sorter?.order || undefined });
        const page = pager?.current || pagination.current || 1;
        const pageSize = pager?.pageSize || pagination.pageSize;

        // When using client pagination for days remaining sort, just update page locally
        if (useClientPagination && sorter?.columnKey === 'days_remaining' && sorter.order) {
            setPagination(prev => ({
                ...prev,
                current: page,
                pageSize
            }));
            return;
        }

        if (sorter?.columnKey === 'days_remaining' && sorter.order) {
            const totalToFetch = pagination.total || pager?.total || pageSize;
            const fetchLimit = totalToFetch || pageSize;
            fetchDevices(1, fetchLimit, searchValue, true, pageSize);
        } else {
            setUseClientPagination(false);
            fetchDevices(page, pageSize, searchValue);
        }
    };

    return (
        <div className={`device-list-container ${isMobile ? 'is-mobile' : ''}`}>
            <Card
                title={
                    <Space>
                        {t('common.cmp')}
                    </Space>
                }
                className="device-list-card"
                extra={
                    <Space wrap size={[8, 8]} className="device-list-toolbar" align="center">
                        {showActions && (
                            <>
                                <Tooltip title={t('cmp.device_list.add_manual')}>
                                    <Button
                                        type="primary"
                                        icon={<PlusOutlined />}
                                        onClick={() => navigate('/admin/cmp/devices/manual')}
                                        size={isMobile ? 'small' : 'middle'}
                                        className={`device-list-toolbar-button ${isMobile ? 'mobile' : 'desktop'}`}
                                    />
                                </Tooltip>
                                <Button
                                    icon={<ReloadOutlined />}
                                    onClick={() => fetchDevices(pagination.current, pagination.pageSize, searchValue)}
                                    size={isMobile ? 'small' : 'middle'}
                                    className={`device-list-toolbar-button ${isMobile ? 'mobile' : 'desktop'}`}
                                    style={{ minWidth: '40px' }}
                                />
                                <SmartImport onSuccess={() => fetchDevices(1, pagination.pageSize, searchValue)} />
                            </>
                        )}
                        <SearchInput
                            allowClear
                            value={searchValue}
                            placeholder={t('cmp.device_list.search_placeholder')}
                            onChange={(nextValue) => {
                                setSearchValue(nextValue);
                                if (!nextValue.trim()) {
                                    fetchDevices(1, pagination.pageSize, '');
                                }
                            }}
                            onSearch={handleSearch}
                            style={{
                                minWidth: isMobile ? '100%' : 260,
                                maxWidth: isMobile ? '100%' : 320
                            }}
                        />
                        <Tooltip title={showActions ? t('common.hide_actions') : t('common.show_actions')}>
                            <Button
                                type="text"
                                shape="circle"
                                icon={showActions ? <DownOutlined /> : <UpOutlined />}
                                onClick={() => setShowActions(!showActions)}
                                size="middle"
                                style={{
                                    border: '1px solid #d9d9d9',
                                    color: showActions ? '#1890ff' : 'rgba(0, 0, 0, 0.45)',
                                    borderColor: showActions ? '#1890ff' : '#d9d9d9'
                                }}
                            />
                        </Tooltip>

                    </Space>
                }
            >
                <Table
                    columns={columns}
                    dataSource={pagedDevices}
                    rowKey="_id"
                    loading={loading}
                    scroll={{
                        x: 'max-content',
                        y: isMobile ? 'calc(100vh - 200px)' : 'calc(100vh - 250px)'
                    }}
                    pagination={false}
                    onChange={handleTableChange}
                    size={isMobile ? 'small' : 'middle'}
                />
                <AppPagination
                    current={pagination.current}
                    pageSize={pagination.pageSize}
                    total={useClientPagination ? devices.length : pagination.total}
                    showSizeChanger={!isMobile}
                    showQuickJumper={!isMobile}
                    showTotal={(total, range) =>
                        isMobile
                            ? `${total} items`
                            : `${range[0]}-${range[1]} of ${total} items`}
                    onChange={(page, pageSize) => {
                        if (useClientPagination) {
                            setPagination(prev => ({
                                ...prev,
                                current: page,
                                pageSize: pageSize || prev.pageSize
                            }));
                        } else {
                            fetchDevices(page, pageSize || pagination.pageSize, searchValue);
                        }
                    }}
                    size={isMobile ? 'small' : 'default'}
                    align={isMobile ? 'center' : 'right'}
                />
            </Card>
        </div>
    );
};

export default DeviceList;
