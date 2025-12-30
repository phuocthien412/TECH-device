// src/modules/hrm/EmployeeForm.tsx
// Version: 1.2 - Employee Management Form with Status, Password Confirm & Role
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Form, Input, Row, Col, Switch, Select, Upload, Avatar, Button, Typography, message } from 'antd';
import type { UploadProps } from 'antd';
import { UploadOutlined, DeleteOutlined, UserOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import axiosClient from '../../api/axiosClient';
import type { Employee, EmployeeCreate, EmployeeUpdate } from '../../types/employee';
import { useAppStore } from '../../store/useAppStore';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';

type EmployeeFormValues = (EmployeeCreate & Partial<EmployeeUpdate> & { confirm_password?: string });

interface EmployeeFormProps {
    visible: boolean;
    onCancel: () => void;
    onSubmit: (values: EmployeeFormValues) => void;
    initialValues?: Employee | null;
    loading?: boolean;
}

const EmployeeForm: React.FC<EmployeeFormProps> = ({
    visible,
    onCancel,
    onSubmit,
    initialValues,
    loading,
}) => {
    const [form] = Form.useForm<EmployeeFormValues>();
    const isEdit = !!initialValues;
    const { t } = useTranslation();
    const { confirm } = useConfirmPopup();
    const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;
    const [avatar, setAvatar] = useState<string | undefined>();
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const { user: currentUser } = useAppStore();
    const currentRole = currentUser?.role;
    const [roles, setRoles] = useState<{ key: string; name: string }[]>([]);
    const [rolesLoading, setRolesLoading] = useState(false);

    const getImageUrl = (path?: string) => {
        if (!path || path.trim() === '') return '';
        if (path.startsWith('http')) return path;
        return `${FILE_BASE_URL}${path}`;
    };

    useEffect(() => {
        const fetchRoles = async () => {
            setRolesLoading(true);
            try {
                const res = await axiosClient.get('/roles');
                const list = (res as any).data as { key: string; name: string }[];
                setRoles(list || []);
            } catch (error) {
                console.error('Failed to fetch roles', error);
                // fallback default
                setRoles([
                    { key: 'manager', name: t('hrm.role_manager') || 'Manager' },
                    { key: 'staff', name: t('hrm.role_staff') || 'Staff' },
                ]);
            } finally {
                setRolesLoading(false);
            }
        };

        if (visible) {
            fetchRoles();
        }
        if (visible) {
            if (initialValues) {
                form.setFieldsValue({ role: initialValues.role || 'staff', ...initialValues });
                setAvatar(initialValues.avatar);
            } else {
                form.resetFields();
                form.setFieldsValue({ is_active: true, role: 'staff' });
                setAvatar(undefined);
            }
        }
    }, [visible, initialValues, form, t]);

    const availableRoles = useMemo(() => {
        const list = roles.length
            ? roles
            : [
                { key: 'manager', name: t('hrm.role_manager') || 'Manager' },
                { key: 'staff', name: t('hrm.role_staff') || 'Staff' },
            ];

        if (currentRole === 'manager') {
            return list.filter((r) => r.key === 'staff');
        }
        return list.filter((r) => r.key !== 'admin'); // không cho tạo admin
    }, [roles, currentRole, t]);

    const handleOk = () => {
        form
            .validateFields()
            .then((values) => {
                confirm({
                    title: isEdit ? t('hrm.confirm_edit_employee') : t('hrm.confirm_add_employee'),
                    content: isEdit 
                        ? t('hrm.confirm_edit_employee_message', { name: values.full_name })
                        : t('hrm.confirm_add_employee_message', { name: values.full_name }),
                    okType: 'primary',
                    onConfirm: () => {
                        onSubmit(values);
                    },
                });
            })
            .catch((info) => {
                console.log('Validate Failed:', info);
            });
    };

    const handleAvatarUpload: UploadProps['customRequest'] = async (options) => {
        const { file, onError, onSuccess } = options;
        const formData = new FormData();
        formData.append('file', file as Blob);
        setUploadingAvatar(true);
        try {
            const uploadRes = await axiosClient.post('/uploads/images', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            const uploadedPath = uploadRes?.data?.url;
            if (!uploadedPath) {
                throw new Error('No upload url returned');
            }
            form.setFieldsValue({ avatar: uploadedPath });
            setAvatar(uploadedPath);
            message.success(t('hrm.avatar_update_success'));
            onSuccess?.(uploadRes, new XMLHttpRequest());
        } catch (err) {
            console.error('Avatar upload failed:', err);
            message.error(t('hrm.avatar_update_failed'));
            // Normalize error to an Error instance before calling onError
            const uploadError = err instanceof Error ? err : new Error(String(err));
            onError?.(uploadError);
        } finally {
            setUploadingAvatar(false);
        }
    };

    const handleRemoveAvatar = () => {
        setAvatar(undefined);
        form.setFieldsValue({ avatar: '' });
    };

    const confirmRemoveAvatar = () => {
        confirm({
            title: t('admin.profile.remove_avatar'),
            content: t('admin.profile.remove_avatar_confirm', 'Remove current avatar?'),
            okType: 'danger',
            onConfirm: handleRemoveAvatar,
        });
    };

    return (
        <Modal
            title={isEdit ? t('hrm.edit_employee') : t('hrm.add_employee')}
            open={visible}
            onOk={handleOk}
            onCancel={onCancel}
            confirmLoading={loading}
            width={700}
            okText={isEdit ? t('hrm.edit_employee') : t('hrm.add_employee')}
            cancelText={t('common.cancel')}
        >
            <Form
                form={form}
                layout="vertical"
                name="employee_form"
            >
                <Form.Item name="avatar" hidden>
                    <Input />
                </Form.Item>

                <Row gutter={16} style={{ marginBottom: 12 }}>
                    <Col span={24}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                            <Avatar
                                size={80}
                                src={avatar ? getImageUrl(avatar) : undefined}
                                icon={<UserOutlined />}
                            />
                            <div>
                                <Typography.Text strong>{t('hrm.avatar')}</Typography.Text>
                                <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
                                    <Upload
                                        accept="image/*"
                                        showUploadList={false}
                                        customRequest={handleAvatarUpload}
                                        disabled={uploadingAvatar}
                                    >
                                        <Button icon={<UploadOutlined />} loading={uploadingAvatar}>
                                            {t('hrm.change_avatar')}
                                        </Button>
                                    </Upload>
                                    {avatar && (
                                        <Button
                                            icon={<DeleteOutlined />}
                                            danger
                                            onClick={confirmRemoveAvatar}
                                            disabled={uploadingAvatar}
                                        >
                                            {t('admin.profile.remove_avatar')}
                                        </Button>
                                    )}
                                </div>
                                <Typography.Text type="secondary">
                                    {t('admin.profile.avatar_hint')}
                                </Typography.Text>
                            </div>
                        </div>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item
                            name="employee_code"
                            label={t('hrm.code')}
                            rules={[{ required: true, message: t('hrm.code_required') }]}
                        >
                            <Input placeholder={t('hrm.code_placeholder')} disabled={isEdit} />
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        <Form.Item
                            name="full_name"
                            label={t('hrm.name')}
                            rules={[{ required: true, message: t('hrm.name_required') }]}
                        >
                            <Input placeholder={t('hrm.name_placeholder')} />
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item
                            name="email"
                            label="Email"
                            rules={[
                                { required: true, message: t('hrm.email_required') },
                                { type: 'email', message: t('hrm.email_invalid') },
                            ]}
                        >
                            <Input placeholder={t('hrm.email_placeholder')} disabled={isEdit} />
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        <Form.Item
                            name="phone"
                            label={t('hrm.phone')}
                        >
                            <Input placeholder={t('hrm.phone_placeholder')} />
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item
                            name="department"
                            label={t('hrm.department')}
                        >
                            <Input placeholder={t('hrm.department_placeholder')} />
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        {/* Position field removed per request */}
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item
                            name="role"
                            label={t('hrm.role')}
                            rules={[{ required: true, message: t('hrm.role_required') }]}
                            initialValue="staff"
                        >
                            <Select
                                disabled={currentRole === 'manager' && initialValues?.role === 'admin'}
                                loading={rolesLoading}
                                options={[
                                    ...(initialValues?.role === 'admin'
                                        ? [{ label: t('hrm.role_admin'), value: 'admin', disabled: true }]
                                        : []),
                                    ...availableRoles.map((r) => ({
                                        label: r.name || r.key,
                                        value: r.key,
                                    })),
                                ]}
                            />
                        </Form.Item>
                    </Col>
                </Row>

                {!isEdit && (
                    <Row gutter={16}>
                        <Col span={12}>
                            <Form.Item
                                name="password"
                                label={t('hrm.password')}
                                rules={[
                                    { required: true, message: t('hrm.password_required') },
                                    { min: 6, message: t('hrm.password_min') },
                                ]}
                            >
                                <Input.Password placeholder="********" />
                            </Form.Item>
                        </Col>
                        <Col span={12}>
                            <Form.Item
                                name="confirm_password"
                                label={t('hrm.confirm_password')}
                                dependencies={['password']}
                                rules={[
                                    { required: true, message: t('hrm.confirm_password_required') },
                                    ({ getFieldValue }) => ({
                                        validator(_, value) {
                                            const password = getFieldValue('password');
                                            if (!value || value === password) {
                                                return Promise.resolve();
                                            }
                                            return Promise.reject(new Error(t('hrm.password_mismatch')));
                                        },
                                    }),
                                ]}
                            >
                                <Input.Password placeholder="********" />
                            </Form.Item>
                        </Col>
                    </Row>
                )}

                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item
                            name="is_active"
                            label={t('hrm.status')}
                            valuePropName="checked"
                            initialValue={true}
                        >
                            <Switch checkedChildren={t('hrm.active')} unCheckedChildren={t('hrm.inactive')} />
                        </Form.Item>
                    </Col>
                </Row>
            </Form>
        </Modal>
    );
};

export default EmployeeForm;
