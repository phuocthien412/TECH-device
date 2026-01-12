import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Table, Button, Modal, Form, Input, Space, Card, Tag, Tooltip, Typography, Upload, Image, Switch } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, ReloadOutlined, UploadOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { UploadChangeParam } from 'antd/es/upload';
import type { UploadFile } from 'antd/es/upload/interface';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import { useTranslation } from 'react-i18next';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import type { Brand, BrandFormData, ApiResponse, UploadResponse, ApiError } from '../../types/brand';
import RequiredLabel from '../../components/common/RequiredLabel';
import AppPagination from '../../components/common/AppPagination';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    return path.startsWith('http') ? path : `${FILE_BASE_URL}${path}`;
};

const BrandManager: React.FC = () => {
    const [brands, setBrands] = useState<Brand[]>([]);
    const [loading, setLoading] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [editingBrand, setEditingBrand] = useState<Brand | null>(null);
    const [form] = Form.useForm();
    const [pagination, setPagination] = useState({ current: 1, pageSize: 10 });

    const { notify, contextHolder } = useNotify();
    const { t } = useTranslation();
    const { confirm, confirmDelete } = useConfirmPopup();

    const fetchBrands = useCallback(async () => {
        setLoading(true);
        try {
            const response = await axiosClient.get<ApiResponse<Brand[]>>('/brands');
            // @ts-expect-error - axiosClient response structure may vary
            if (response.data) setBrands(response.data);
        } catch {
            notify('error', t('common.error'), t('cmp.brand_manager.fetch_error'));
        } finally {
            setLoading(false);
        }
    }, [notify, t]);

    useEffect(() => {
        fetchBrands();
    }, [fetchBrands]);

    const handleSave = async (values: BrandFormData) => {
        try {
            if (editingBrand) {
                await axiosClient.put(`/brands/${editingBrand._id}`, values);
                notify('success', t('common.success'), t('cmp.brand_manager.update_success'));
            } else {
                await axiosClient.post('/brands', values);
                notify('success', t('common.success'), t('cmp.brand_manager.create_success'));
            }
            setModalVisible(false);
            form.resetFields();
            fetchBrands();
        } catch (error: unknown) {
            const apiError = error as ApiError;
            notify('error', t('common.error'), apiError.response?.data?.detail || t('cmp.brand_manager.save_error'));
        }
    };

    const handleDelete = async (id: string) => {
        try {
            await axiosClient.delete(`/brands/${id}`);
            notify('success', t('common.success'), t('cmp.brand_manager.delete_success'));
            fetchBrands();
        } catch (error: unknown) {
            const apiError = error as ApiError;
            notify('error', t('common.error'), apiError.response?.data?.detail || t('cmp.brand_manager.delete_error'));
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

    const handleLogoUpload = (info: UploadChangeParam<UploadFile>) => {
        if (info.file.status === 'uploading') return;
        if (info.file.status === 'done') {
            const url = (info.file.response as UploadResponse)?.data?.url;
            if (url) {
                form.setFieldValue('logo', url);
                notify('success', t('common.success'), t('cmp.device_detail.upload_success'));
            } else {
                notify('error', t('common.error'), t('cmp.device_detail.upload_failed'));
            }
        } else if (info.file.status === 'error') {
            notify('error', t('common.error'), t('cmp.device_detail.upload_failed'));
        }
    };

    const columns: ColumnsType<Brand> = [
        {
            title: t('cmp.device_list.image'),
            dataIndex: 'logo',
            key: 'logo',
            width: 120,
            render: (logo) => logo ? (
                <Image
                    src={getImageUrl(logo)}
                    width={64}
                    height={64}
                    style={{ objectFit: 'contain', border: '1px solid #f0f0f0', borderRadius: 8, padding: 4, background: '#fafafa' }}
                    alt="Brand logo"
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
        { title: t('common.name'), dataIndex: 'name', key: 'name' },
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
                                content: `This will delete ${record.name || 'this brand'}.`,
                                onConfirm: () => handleDelete(record._id)
                            });
                        }}
                    />
                </Space>
            )
        }
    ];

    const pagedBrands = useMemo(() => {
        const start = (pagination.current - 1) * pagination.pageSize;
        return brands.slice(start, start + pagination.pageSize);
    }, [brands, pagination.current, pagination.pageSize]);

    return (
        <div style={{ padding: 24 }}>
            {contextHolder}
            <Card
                title={t('cmp.brand_manager.title')}
                extra={
                    <Space>
                        <Button icon={<ReloadOutlined />} onClick={fetchBrands} />
                        <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>{t('cmp.brand_manager.add_brand')}</Button>
                    </Space>
                }
            >
                <Table
                    columns={columns}
                    dataSource={pagedBrands}
                    rowKey="_id"
                    loading={loading}
                    scroll={{ x: 800 }}
                    pagination={false}
                />
                <AppPagination
                    current={pagination.current}
                    pageSize={pagination.pageSize}
                    total={brands.length}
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
                title={editingBrand ? t('cmp.brand_manager.edit_brand') : t('cmp.brand_manager.new_brand')}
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
                        title: editingBrand ? t('cmp.brand_manager.edit_brand') : t('cmp.brand_manager.new_brand'),
                        content: editingBrand ? 'Confirm update this brand?' : 'Confirm create new brand?',
                        onConfirm: () => form.submit()
                    });
                }}
            >
                <Form form={form} layout="vertical" onFinish={handleSave}>
                    <Form.Item name="name" label={<RequiredLabel label={t('common.name')} />} required={false} rules={[{ required: true }]}>
                        <Input onChange={(e) => {
                            if (!editingBrand) {
                                form.setFieldValue('slug', e.target.value.toLowerCase().replace(/ /g, '-'));
                            }
                        }} />
                    </Form.Item>
                    <Form.Item name="slug" label={<RequiredLabel label={t('common.slug')} />} required={false} rules={[{ required: true }]}>
                        <Input />
                    </Form.Item>
                    <Form.Item
                        name="is_active"
                        label={t('common.status')}
                        valuePropName="checked"
                        initialValue={true}
                    >
                        <Switch checkedChildren={t('common.active')} unCheckedChildren={t('common.inactive')} />
                    </Form.Item>
                    <Form.Item label={t('cmp.device_list.image')}>
                        <Space align="start">
                            <Form.Item name="logo" noStyle>
                                <Input placeholder="/static/uploads/xxx.jpg" />
                            </Form.Item>
                            <Upload
                                name="file"
                                action={`${FILE_BASE_URL}/api/v1/uploads/images`}
                                showUploadList={false}
                                onChange={handleLogoUpload}
                                accept="image/*"
                            >
                                <Button icon={<UploadOutlined />}>{t('cmp.device_detail.upload')}</Button>
                            </Upload>
                        </Space>
                        <Form.Item shouldUpdate noStyle>
                            {() => {
                                const logo = form.getFieldValue('logo');
                                return logo ? (
                                    <div style={{ marginTop: 12 }}>
                                        <Image
                                            src={getImageUrl(logo)}
                                            width={180}
                                            height={110}
                                            style={{ objectFit: 'contain', borderRadius: 8, border: '1px solid #f0f0f0', padding: 8, background: '#fafafa' }}
                                        />
                                    </div>
                                ) : null;
                            }}
                        </Form.Item>
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
};

export default BrandManager;
