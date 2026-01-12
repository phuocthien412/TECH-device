// src/modules/cmp/CategoryManager.tsx
// Version: 1.3 - Category Management (Tree + Image + Status Toggle)
import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Table, Button, Modal, Form, Input, Space, Card, Tag, TreeSelect, Tooltip, Typography, Upload, Image, Switch } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, ReloadOutlined, UploadOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { UploadChangeParam } from 'antd/es/upload';
import type { UploadFile } from 'antd/es/upload/interface';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import { useTranslation } from 'react-i18next';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import type { Category, CategoryFormData, ApiResponse, UploadResponse, ApiError, TreeSelectOption } from '../../types/category';
import RequiredLabel from '../../components/common/RequiredLabel';
import AppPagination from '../../components/common/AppPagination';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    return path.startsWith('http') ? path : `${FILE_BASE_URL}${path}`;
};

const buildTree = (items: Category[], parentId: string | null = null): Category[] => {
    return items
        .filter(item => {
            if (parentId === null) {
                return !item.parent_id; // Matches null, undefined, or empty
            }
            return item.parent_id === parentId;
        })
        .map(item => ({
            ...item,
            children: buildTree(items, item._id)
        }));
};

const CategoryManager: React.FC = () => {
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [editingCategory, setEditingCategory] = useState<Category | null>(null);
    const [form] = Form.useForm();
    const [pagination, setPagination] = useState({ current: 1, pageSize: 10 });

    const { notify, contextHolder } = useNotify();
    const { t } = useTranslation();
    const { confirm, confirmDelete } = useConfirmPopup();

    const fetchCategories = useCallback(async () => {
        setLoading(true);
        try {
            const response = await axiosClient.get<ApiResponse<Category[]>>('/categories');
            if (response.data) {
                // Build Tree
                const raw = (response.data as unknown) as Category[];
                const tree = buildTree(raw);
                setCategories(tree);
            }
        } catch {
            notify('error', t('common.error'), t('cmp.category_manager.fetch_error'));
        } finally {
            setLoading(false);
        }
    }, [notify, t]);

    useEffect(() => {
        fetchCategories();
    }, [fetchCategories]);

    const handleSave = async (values: CategoryFormData) => {
        try {
            if (editingCategory) {
                await axiosClient.put(`/categories/${editingCategory._id}`, values);
                notify('success', t('common.success'), t('cmp.category_manager.update_success'));
            } else {
                await axiosClient.post('/categories', values);
                notify('success', t('common.success'), t('cmp.category_manager.create_success'));
            }
            setModalVisible(false);
            form.resetFields();
            fetchCategories();
        } catch (error: unknown) {
            const apiError = error as ApiError;
            notify('error', t('common.error'), apiError.response?.data?.detail || t('cmp.category_manager.save_error'));
        }
    };

    const handleDelete = async (id: string) => {
        try {
            await axiosClient.delete(`/categories/${id}`);
            notify('success', t('common.success'), t('cmp.category_manager.delete_success'));
            fetchCategories();
        } catch (error: unknown) {
            const apiError = error as ApiError;
            notify('error', t('common.error'), apiError.response?.data?.detail || t('cmp.category_manager.delete_error'));
        }
    };

    const openModal = (category?: Category) => {
        setEditingCategory(category || null);
        if (category) {
            form.setFieldsValue(category);
        } else {
            form.resetFields();
        }
        setModalVisible(true);
    };

    const handleImageUpload = (info: UploadChangeParam<UploadFile>) => {
        if (info.file.status === 'uploading') return;
        if (info.file.status === 'done') {
            const url = (info.file.response as UploadResponse)?.data?.url;
            if (url) {
                form.setFieldValue('image', url);
                notify('success', t('common.success'), t('cmp.device_detail.upload_success'));
            } else {
                notify('error', t('common.error'), t('cmp.device_detail.upload_failed'));
            }
        } else if (info.file.status === 'error') {
            notify('error', t('common.error'), t('cmp.device_detail.upload_failed'));
        }
    };

    const columns: ColumnsType<Category> = [
        { title: t('common.name'), dataIndex: 'name', key: 'name' },
        {
            title: t('cmp.device_list.image'),
            dataIndex: 'image',
            key: 'image',
            width: 120,
            render: (image) => image ? (
                <Image
                    src={getImageUrl(image)}
                    width={64}
                    height={64}
                    style={{ objectFit: 'contain', border: '1px solid #f0f0f0', borderRadius: 8, padding: 4, background: '#fafafa' }}
                    alt="Category image"
                />
            ) : <Tag>{t('cmp.device_list.no_image')}</Tag>
        },
        {
            title: 'ID',
            dataIndex: '_id',
            key: '_id',
            width: 100,
            render: (text) => (
                <Tooltip title={text}>
                    <Typography.Text code style={{ fontSize: 12 }}>{text.substring(text.length - 6)}</Typography.Text>
                </Tooltip>
            )
        },
        { title: t('common.slug'), dataIndex: 'slug', key: 'slug' },
        {
            title: t('common.status'),
            dataIndex: 'is_active',
            key: 'is_active',
            render: (active) => <Tag color={active ? 'green' : 'red'}>{active ? t('common.active') : t('common.inactive')}</Tag>
        },
        {
            title: t('cmp.device_list.created_at'),
            dataIndex: 'created_at',
            key: 'created_at',
            width: 150,
            render: (date) => date ? <Typography.Text type="secondary" style={{ fontSize: 12 }}>{new Date(date).toLocaleDateString()}</Typography.Text> : '-'
        },
        {
            title: t('cmp.device_list.updated_at'),
            dataIndex: 'updated_at',
            key: 'updated_at',
            width: 150,
            render: (date) => date ? <Typography.Text type="secondary" style={{ fontSize: 12 }}>{new Date(date).toLocaleDateString()}</Typography.Text> : '-'
        },
        {
            title: t('cmp.device_list.actions'),
            key: 'actions',
            render: (_, record) => (
                <Space>
                    <Button icon={<EditOutlined />} onClick={() => openModal(record)} />
                    <Button
                        icon={<DeleteOutlined />}
                        danger
                        onClick={() => {
                            confirmDelete({
                                title: t('common.confirm_delete'),
                                content: `This will delete ${record.name || 'this category'}.`,
                                onConfirm: () => handleDelete(record._id)
                            });
                        }}
                    />
                </Space>
            )
        }
    ];

    // Flatten for TreeSelect
    const getTreeData = (nodes: Category[]): TreeSelectOption[] => {
        return nodes.map(node => ({
            title: node.name,
            value: node._id,
            children: node.children && node.children.length > 0 ? getTreeData(node.children) : []
        }));
    };

    const pagedCategories = useMemo(() => {
        const start = (pagination.current - 1) * pagination.pageSize;
        return categories.slice(start, start + pagination.pageSize);
    }, [categories, pagination.current, pagination.pageSize]);

    return (
        <div style={{ padding: 24 }}>
            {contextHolder}
            <Card
                title={t('cmp.category_manager.title')}
                extra={
                    <Space>
                        <Button icon={<ReloadOutlined />} onClick={fetchCategories} />
                        <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>{t('cmp.category_manager.add_category')}</Button>
                    </Space>
                }
            >
                <Table
                    columns={columns}
                    dataSource={pagedCategories}
                    rowKey="_id"
                    loading={loading}
                    scroll={{ x: 800 }}
                    pagination={false}
                />
                <AppPagination
                    current={pagination.current}
                    pageSize={pagination.pageSize}
                    total={categories.length}
                    onChange={(page, pageSize) => {
                        setPagination({
                            current: page,
                            pageSize: pageSize || pagination.pageSize
                        });
                    }}
                    size="default"
                    align="right"
                />
            </Card>

            <Modal
                title={editingCategory ? t('cmp.category_manager.edit_category') : t('cmp.category_manager.new_category')}
                open={modalVisible}
                onCancel={() => {
                    confirm({
                        title: t('common.cancel'),
                        content: 'Are you sure you want to cancel? All changes will be lost.',
                        okType: 'danger',
                        onConfirm: () => {
                            setModalVisible(false);
                            form.resetFields();
                        }
                    });
                }}
                onOk={() => {
                    confirm({
                        title: editingCategory ? t('cmp.category_manager.edit_category') : t('cmp.category_manager.new_category'),
                        content: editingCategory ? 'Confirm update this category?' : 'Confirm create new category?',
                        onConfirm: () => form.submit()
                    });
                }}
            >
                <Form form={form} layout="vertical" onFinish={handleSave}>
                    <Form.Item name="parent_id" label={t('cmp.category_manager.parent_category')}>
                        <TreeSelect
                            treeData={getTreeData(categories)}
                            placeholder={t('cmp.category_manager.root_category')}
                            allowClear
                        />
                    </Form.Item>
                    <Form.Item name="name" label={<RequiredLabel label={t('common.name')} />} required={false} rules={[{ required: true }]}>
                        <Input onChange={(e) => {
                            if (!editingCategory) {
                                form.setFieldValue('slug', e.target.value.toLowerCase().replace(/ /g, '-'));
                            }
                        }} />
                    </Form.Item>
                    <Form.Item name="slug" label={<RequiredLabel label={t('common.slug')} />} required={false} rules={[{ required: true }]}>
                        <Input />
                    </Form.Item>
                    <Form.Item label={t('cmp.device_list.image')}>
                        <Space align="start">
                            <Form.Item name="image" noStyle>
                                <Input placeholder="/static/uploads/category.jpg" />
                            </Form.Item>
                            <Upload
                                name="file"
                                action={`${FILE_BASE_URL}/api/v1/uploads/images`}
                                showUploadList={false}
                                onChange={handleImageUpload}
                                accept="image/*"
                            >
                                <Button icon={<UploadOutlined />}>{t('cmp.device_detail.upload')}</Button>
                            </Upload>
                        </Space>
                        <Form.Item shouldUpdate noStyle>
                            {() => {
                                const image = form.getFieldValue('image');
                                return image ? (
                                    <div style={{ marginTop: 12 }}>
                                        <Image
                                            src={getImageUrl(image)}
                                            width={180}
                                            height={110}
                                            style={{ objectFit: 'contain', borderRadius: 8, border: '1px solid #f0f0f0', padding: 8, background: '#fafafa' }}
                                        />
                                    </div>
                                ) : null;
                            }}
                        </Form.Item>
                    </Form.Item>
                    <Form.Item
                        name="is_active"
                        label={t('common.status')}
                        valuePropName="checked"
                        initialValue={true}
                    >
                        <Switch checkedChildren={t('common.active')} unCheckedChildren={t('common.inactive')} />
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
};

export default CategoryManager;
