// src/modules/cmp/CategoryManager.tsx
// Version: 1.1 - Category Management (Tree)
import React, { useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Input, Space, Card, Popconfirm, Tag, TreeSelect, Tooltip, Typography } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, ReloadOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import { useTranslation } from 'react-i18next';

interface Category {
    _id: string;
    name: string;
    slug: string;
    parent_id?: string;
    is_active: boolean;
    created_at?: string;
    updated_at?: string;
    children?: Category[];
}

const CategoryManager: React.FC = () => {
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [editingCategory, setEditingCategory] = useState<Category | null>(null);
    const [form] = Form.useForm();

    const { notify, contextHolder } = useNotify();
    const { t } = useTranslation();

    const fetchCategories = async () => {
        setLoading(true);
        try {
            const response = await axiosClient.get<any, Category[]>('/categories');
            // @ts-ignore
            if (response.data) {
                // Build Tree
                // @ts-ignore
                const raw = response.data;
                const tree = buildTree(raw);
                setCategories(tree);
            }
        } catch (error) {
            notify('error', t('common.error'), 'Failed to fetch categories');
        } finally {
            setLoading(false);
        }
    };

    const buildTree = (items: any[], parentId: string | null = null): Category[] => {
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

    useEffect(() => {
        fetchCategories();
    }, []);

    const handleSave = async (values: any) => {
        try {
            if (editingCategory) {
                await axiosClient.put(`/categories/${editingCategory._id}`, values);
                notify('success', t('common.success'), 'Category updated');
            } else {
                await axiosClient.post('/categories', values);
                notify('success', t('common.success'), 'Category created');
            }
            setModalVisible(false);
            form.resetFields();
            fetchCategories();
        } catch (error: any) {
            notify('error', t('common.error'), error.response?.data?.detail || 'Error saving category');
        }
    };

    const handleDelete = async (id: string) => {
        try {
            await axiosClient.delete(`/categories/${id}`);
            notify('success', t('common.success'), 'Category deleted');
            fetchCategories();
        } catch (error: any) {
            notify('error', t('common.error'), error.response?.data?.detail || 'Error deleting category');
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

    const columns: ColumnsType<Category> = [
        { title: 'Name', dataIndex: 'name', key: 'name' },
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
        { title: 'Slug', dataIndex: 'slug', key: 'slug' },
        {
            title: 'Status',
            dataIndex: 'is_active',
            key: 'is_active',
            render: (active) => <Tag color={active ? 'green' : 'red'}>{active ? 'Active' : 'Inactive'}</Tag>
        },
        {
            title: 'Created At',
            dataIndex: 'created_at',
            key: 'created_at',
            width: 150,
            render: (date) => date ? <Typography.Text type="secondary" style={{ fontSize: 12 }}>{new Date(date).toLocaleDateString()}</Typography.Text> : '-'
        },
        {
            title: 'Updated At',
            dataIndex: 'updated_at',
            key: 'updated_at',
            width: 150,
            render: (date) => date ? <Typography.Text type="secondary" style={{ fontSize: 12 }}>{new Date(date).toLocaleDateString()}</Typography.Text> : '-'
        },
        {
            title: 'Actions',
            key: 'actions',
            render: (_, record) => (
                <Space>
                    <Button icon={<EditOutlined />} onClick={() => openModal(record)} />
                    <Popconfirm title="Delete?" onConfirm={() => handleDelete(record._id)}>
                        <Button icon={<DeleteOutlined />} danger />
                    </Popconfirm>
                </Space>
            )
        }
    ];

    // Flatten for TreeSelect
    const getTreeData = (nodes: Category[]): any[] => {
        return nodes.map(node => ({
            title: node.name,
            value: node._id,
            children: node.children && node.children.length > 0 ? getTreeData(node.children) : []
        }));
    };

    return (
        <div style={{ padding: 24 }}>
            {contextHolder}
            <Card
                title="Category Management"
                extra={
                    <Space>
                        <Button icon={<ReloadOutlined />} onClick={fetchCategories} />
                        <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>Add Category</Button>
                    </Space>
                }
            >
                <Table columns={columns} dataSource={categories} rowKey="_id" loading={loading} scroll={{ x: 800 }} />
            </Card>

            <Modal
                title={editingCategory ? "Edit Category" : "New Category"}
                open={modalVisible}
                onCancel={() => setModalVisible(false)}
                onOk={form.submit}
            >
                <Form form={form} layout="vertical" onFinish={handleSave}>
                    <Form.Item name="parent_id" label="Parent Category">
                        <TreeSelect
                            treeData={getTreeData(categories)}
                            placeholder="None (Root)"
                            allowClear
                        />
                    </Form.Item>
                    <Form.Item name="name" label="Name" rules={[{ required: true }]}>
                        <Input onChange={(e) => {
                            if (!editingCategory) {
                                form.setFieldValue('slug', e.target.value.toLowerCase().replace(/ /g, '-'));
                            }
                        }} />
                    </Form.Item>
                    <Form.Item name="slug" label="Slug" rules={[{ required: true }]}>
                        <Input />
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
};

export default CategoryManager;
