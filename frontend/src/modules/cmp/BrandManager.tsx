// src/modules/cmp/BrandManager.tsx
// Version: 1.0 - Brand Management
import React, { useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Input, Space, Card, Popconfirm, Tag, Tooltip, Typography } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, ReloadOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import { useTranslation } from 'react-i18next';

interface Brand {
    _id: string;
    name: string;
    slug: string;
    logo?: string;
    is_active: boolean;
    created_at?: string;
    updated_at?: string;
}

const BrandManager: React.FC = () => {
    const [brands, setBrands] = useState<Brand[]>([]);
    const [loading, setLoading] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [editingBrand, setEditingBrand] = useState<Brand | null>(null);
    const [form] = Form.useForm();

    const { notify, contextHolder } = useNotify();
    const { t } = useTranslation();

    const fetchBrands = async () => {
        setLoading(true);
        try {
            const response = await axiosClient.get<any, Brand[]>('/brands');
            // @ts-ignore
            if (response.data) setBrands(response.data);
        } catch (error) {
            notify('error', t('common.error'), 'Failed to fetch brands');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchBrands();
    }, []);

    const handleSave = async (values: any) => {
        try {
            if (editingBrand) {
                await axiosClient.put(`/brands/${editingBrand._id}`, values);
                notify('success', t('common.success'), 'Brand updated');
            } else {
                await axiosClient.post('/brands', values);
                notify('success', t('common.success'), 'Brand created');
            }
            setModalVisible(false);
            form.resetFields();
            fetchBrands();
        } catch (error: any) {
            notify('error', t('common.error'), error.response?.data?.detail || 'Error saving brand');
        }
    };

    const handleDelete = async (id: string) => {
        try {
            await axiosClient.delete(`/brands/${id}`);
            notify('success', t('common.success'), 'Brand deleted');
            fetchBrands();
        } catch (error: any) {
            notify('error', t('common.error'), error.response?.data?.detail || 'Error deleting brand');
        }
    };

    const openModal = (brand?: Brand) => {
        setEditingBrand(brand || null);
        if (brand) {
            form.setFieldsValue(brand);
        } else {
            form.resetFields();
        }
        setModalVisible(true);
    };

    const columns: ColumnsType<Brand> = [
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
        { title: 'Name', dataIndex: 'name', key: 'name' },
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

    return (
        <div style={{ padding: 24 }}>
            {contextHolder}
            <Card
                title="Brand Management"
                extra={
                    <Space>
                        <Button icon={<ReloadOutlined />} onClick={fetchBrands} />
                        <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>Add Brand</Button>
                    </Space>
                }
            >
                <Table columns={columns} dataSource={brands} rowKey="_id" loading={loading} scroll={{ x: 800 }} />
            </Card>

            <Modal
                title={editingBrand ? "Edit Brand" : "New Brand"}
                open={modalVisible}
                onCancel={() => setModalVisible(false)}
                onOk={form.submit}
            >
                <Form form={form} layout="vertical" onFinish={handleSave}>
                    <Form.Item name="name" label="Name" rules={[{ required: true }]}>
                        <Input onChange={(e) => {
                            if (!editingBrand) {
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

export default BrandManager;
