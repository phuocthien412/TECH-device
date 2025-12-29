// src/modules/hrm/EmployeeForm.tsx
// Version: 1.0 - Employee Management Form (Modal)
import React, { useEffect } from 'react';
import { Modal, Form, Input, Row, Col } from 'antd';
import type { Employee, EmployeeCreate, EmployeeUpdate } from '../../types/employee';

interface EmployeeFormProps {
    visible: boolean;
    onCancel: () => void;
    onSubmit: (values: EmployeeCreate | EmployeeUpdate) => void;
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
    const [form] = Form.useForm();
    const isEdit = !!initialValues;

    useEffect(() => {
        if (visible) {
            if (initialValues) {
                form.setFieldsValue(initialValues);
            } else {
                form.resetFields();
            }
        }
    }, [visible, initialValues, form]);

    const handleOk = () => {
        form
            .validateFields()
            .then((values) => {
                onSubmit(values);
            })
            .catch((info) => {
                console.log('Validate Failed:', info);
            });
    };

    return (
        <Modal
            title={isEdit ? 'Cập nhật Nhân viên' : 'Thêm mới Nhân viên'}
            open={visible}
            onOk={handleOk}
            onCancel={onCancel}
            confirmLoading={loading}
            width={700}
            okText={isEdit ? 'Cập nhật' : 'Thêm mới'}
            cancelText="Hủy bỏ"
        >
            <Form
                form={form}
                layout="vertical"
                name="employee_form"
            >
                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item
                            name="employee_code"
                            label="Mã Nhân viên"
                            rules={[{ required: true, message: 'Vui lòng nhập mã nhân viên!' }]}
                        >
                            <Input placeholder="NV001" disabled={isEdit} />
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        <Form.Item
                            name="full_name"
                            label="Họ và Tên"
                            rules={[{ required: true, message: 'Vui lòng nhập họ tên!' }]}
                        >
                            <Input placeholder="Nguyễn Văn A" />
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item
                            name="email"
                            label="Email"
                            rules={[
                                { required: true, message: 'Vui lòng nhập email!' },
                                { type: 'email', message: 'Email không hợp lệ!' },
                            ]}
                        >
                            <Input placeholder="example@nexus.com" disabled={isEdit} />
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        <Form.Item
                            name="phone"
                            label="Số điện thoại"
                        >
                            <Input placeholder="0901234567" />
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item
                            name="department"
                            label="Phòng ban"
                        >
                            <Input placeholder="IT, HR, Sales..." />
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        <Form.Item
                            name="position"
                            label="Chức vụ"
                        >
                            <Input placeholder="Developer, Manager..." />
                        </Form.Item>
                    </Col>
                </Row>
            </Form>
        </Modal>
    );
};

export default EmployeeForm;
