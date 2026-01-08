import React, { useState, useEffect } from 'react';
import { Card, Form, Input, DatePicker, Button, Space, message, Typography, Row, Col, Select } from 'antd';
import { SaveOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import axiosClient from '../../api/axiosClient';
import type { ApiResponse, BrandSummary, CategorySummary } from '../../types/admin';
import type { Device } from '../../types/customer';
import RequiredLabel from '../../components/common/RequiredLabel';

const { Text } = Typography;

const ManualDeviceForm: React.FC = () => {
    const [form] = Form.useForm();
    const [submitting, setSubmitting] = useState(false);
    const [brands, setBrands] = useState<BrandSummary[]>([]);
    const [categories, setCategories] = useState<CategorySummary[]>([]);
    const { t } = useTranslation();
    const navigate = useNavigate();
    const serviceStatusOptions = [
        { value: 'active', label: t('cmp.device_list.service_status_active') },
        { value: 'replaced', label: t('cmp.device_list.service_status_replaced') },
        { value: 'exchanged', label: t('cmp.device_list.service_status_exchanged') },
        { value: 'repaired', label: t('cmp.device_list.service_status_repaired') },
    ];

    useEffect(() => {
        const loadMeta = async () => {
            try {
                const [brandRes, categoryRes] = await Promise.all([
                    axiosClient.get<ApiResponse<BrandSummary[]>>('/brands'),
                    axiosClient.get<ApiResponse<CategorySummary[]>>('/categories')
                ]);
                const brandApiResponse = brandRes as unknown as ApiResponse<BrandSummary[]>;
                const categoryApiResponse = categoryRes as unknown as ApiResponse<CategorySummary[]>;
                setBrands((brandApiResponse.success && Array.isArray(brandApiResponse.data)) ? brandApiResponse.data : []);
                setCategories((categoryApiResponse.success && Array.isArray(categoryApiResponse.data)) ? categoryApiResponse.data : []);
            } catch (error) {
                console.error('Failed to load brands/categories', error);
            }
        };
        loadMeta();
    }, []);

    const onSubmit = async () => {
        try {
            const values = await form.validateFields();
            setSubmitting(true);

            const selectedBrand = brands.find((b) => b._id === values.brand);
            const selectedCategory = categories.find((c) => c._id === values.category);

            const payload = {
                name: values.name,
                brand_id: selectedBrand?._id,
                brand: selectedBrand?.name || undefined,
                category_id: selectedCategory?._id,
                category: selectedCategory?.name || undefined,
                service_status: values.service_status || undefined,
                specs: {
                    end_user: values.end_user,
                    contract_id: values.contract_id,
                    deal_name: values.deal_name,
                    product_model: values.product_model,
                    serial_number: values.serial_number,
                    quantity: values.quantity,
                    start_date: values.start_date ? values.start_date.format('YYYY-MM-DD') : undefined,
                    end_date: values.end_date ? values.end_date.format('YYYY-MM-DD') : undefined,
                    service_level_agreement: values.service_level_agreement,
                    maintenance_year: values.maintenance_year,
                    note: values.note
                },
                raw_data: {}
            };

            // Reuse import/save endpoint for manual entry
            await axiosClient.post<ApiResponse<Device[]>>('/cmp/import/save', [payload]);
            message.success(t('cmp.manual_device.success'));
            navigate('/admin/cmp/devices');
        } catch (error) {
            if ((error as Error)?.message?.includes('Validate')) {
                return;
            }
            console.error('Create device failed', error);
            message.error(t('cmp.manual_device.error'));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Card
            title={t('cmp.manual_device.title')}
            extra={
                <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/admin/cmp/devices')}>
                    {t('cmp.manual_device.back')}
                </Button>
            }
        >
            <Space direction="vertical" size="large" style={{ width: '100%' }}>
                <Text type="secondary">{t('cmp.manual_device.description')}</Text>
                <Form
                    form={form}
                    layout="vertical"
                    initialValues={{
                        quantity: 1,
                        start_date: dayjs(),
                        maintenance_year: 1,
                    }}
                    onFinish={onSubmit}
                >
                    <Row gutter={[16, 16]}>
                        <Col xs={24} md={12}>
                            <Form.Item
                                label={<RequiredLabel label={t('cmp.manual_device.fields.name')} />}
                                name="name"
                                rules={[{ required: true, message: t('cmp.manual_device.required') }]}
                                required={false} // Hide default asterisk to use ours
                            >
                                <Input placeholder={t('cmp.manual_device.placeholders.name')} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                label={<RequiredLabel label={t('cmp.manual_device.fields.end_user')} />}
                                name="end_user"
                                rules={[{ required: true, message: t('cmp.manual_device.required') }]}
                                required={false}
                            >
                                <Input placeholder={t('cmp.manual_device.placeholders.end_user')} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                label={<RequiredLabel label={t('cmp.manual_device.fields.product_model')} />}
                                name="product_model"
                                rules={[{ required: true, message: t('cmp.manual_device.required') }]}
                                required={false}
                            >
                                <Input placeholder="Aruba AP-505" />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                label={<RequiredLabel label={t('cmp.manual_device.fields.contract_id')} />}
                                name="contract_id"
                                rules={[{ required: true, message: t('cmp.manual_device.required') }]}
                                required={false}
                            >
                                <Input placeholder={t('cmp.manual_device.placeholders.contract_id')} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                label={<RequiredLabel label={t('cmp.manual_device.fields.deal_name')} />}
                                name="deal_name"
                                rules={[{ required: true, message: t('cmp.manual_device.required') }]}
                                required={false}
                            >
                                <Input placeholder={t('cmp.manual_device.placeholders.deal_name')} />
                            </Form.Item>
                        </Col>

                        <Col xs={24} md={12}>
                            <Form.Item
                                label={<RequiredLabel label={t('cmp.manual_device.fields.brand')} />}
                                name="brand"
                                rules={[{ required: true, message: t('cmp.manual_device.required') }]}
                                required={false}
                            >
                                <Select
                                    showSearch
                                    allowClear
                                    placeholder={t('cmp.manual_device.placeholders.brand')}
                                    options={brands.map((b) => ({ label: b.name, value: b._id }))}
                                    filterOption={(input, option) =>
                                        (option?.label as string).toLowerCase().includes(input.toLowerCase())
                                    }
                                />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                label={<RequiredLabel label={t('cmp.manual_device.fields.category')} />}
                                name="category"
                                rules={[{ required: true, message: t('cmp.manual_device.required') }]}
                                required={false}
                            >
                                <Select
                                    showSearch
                                    allowClear
                                    placeholder={t('cmp.manual_device.placeholders.category')}
                                    options={categories.map((c) => ({ label: c.name, value: c._id }))}
                                    filterOption={(input, option) =>
                                        (option?.label as string).toLowerCase().includes(input.toLowerCase())
                                    }
                                />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                label={t('cmp.manual_device.fields.service_status')}
                                name="service_status"
                            >
                                <Select
                                    allowClear
                                    placeholder={t('cmp.manual_device.placeholders.service_status')}
                                    options={serviceStatusOptions}
                                />
                            </Form.Item>
                        </Col>

                        <Col xs={24} md={12}>
                            <Form.Item
                                label={<RequiredLabel label={t('cmp.manual_device.fields.serial_number')} />}
                                name="serial_number"
                                rules={[{ required: true, message: t('cmp.manual_device.required') }]}
                                required={false}
                            >
                                <Input placeholder="SN123456789" />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                label={<RequiredLabel label={t('cmp.manual_device.fields.quantity')} />}
                                name="quantity"
                                rules={[{ required: true, message: t('cmp.manual_device.required') }]}
                                required={false}
                            >
                                <Input type="number" min={1} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                label={<RequiredLabel label={t('cmp.manual_device.fields.service_level_agreement')} />}
                                name="service_level_agreement"
                                rules={[{ required: true, message: t('cmp.manual_device.required') }]}
                                required={false}
                            >
                                <Input placeholder={t('cmp.manual_device.placeholders.service_level_agreement')} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                label={<RequiredLabel label={t('cmp.manual_device.fields.maintenance_year')} />}
                                name="maintenance_year"
                                rules={[{ required: true, message: t('cmp.manual_device.required') }]}
                                required={false}
                            >
                                <Input
                                    type="number"
                                    min={0}
                                    addonAfter="Year"
                                    placeholder={t('cmp.manual_device.placeholders.maintenance_year')}
                                />
                            </Form.Item>
                        </Col>

                        <Col xs={24} md={12}>
                            <Form.Item
                                label={<RequiredLabel label={t('cmp.manual_device.fields.start_date')} />}
                                name="start_date"
                                rules={[{ required: true, message: t('cmp.manual_device.required') }]}
                                required={false}
                            >
                                <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                label={<RequiredLabel label={t('cmp.manual_device.fields.end_date')} />}
                                name="end_date"
                                rules={[{ required: true, message: t('cmp.manual_device.required') }]}
                                required={false}
                            >
                                <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
                            </Form.Item>
                        </Col>

                        <Col span={24}>
                            <Form.Item label={t('cmp.manual_device.fields.note')} name="note">
                                <Input.TextArea rows={3} placeholder={t('cmp.manual_device.placeholders.note')} />
                            </Form.Item>
                        </Col>
                    </Row>

                    <Space>
                        <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={submitting}>
                            {t('cmp.manual_device.save')}
                        </Button>
                        <Button onClick={() => navigate('/admin/cmp/devices')}>
                            {t('cmp.manual_device.back')}
                        </Button>
                    </Space>
                </Form>
            </Space>
        </Card>
    );
};

export default ManualDeviceForm;
