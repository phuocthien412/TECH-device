import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button, Card, Spin, Typography, Descriptions, Tag, Divider, Row, Col, Empty } from 'antd';
import { ArrowLeftOutlined, LaptopOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';

const { Title } = Typography;

const ClientDeviceDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [device, setDevice] = useState<any>(null);

    useEffect(() => {
        if (id) fetchDevice();
    }, [id]);

    const fetchDevice = async () => {
        try {
            setLoading(true);
            const response = await axiosClient.get(`/cmp/devices/${id}`);
            // @ts-ignore
            setDevice(response.data);
        } catch (error) {
            // Handle error
        } finally {
            setLoading(false);
        }
    };

    if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;
    if (!device) return <Empty description="Device not found" />;

    // Helper to render specs
    const renderSpecs = () => {
        const specs = device.specs || {};
        // If specs is flat, we can try to group them if we have raw_data structure
        // But for now, let's just display them nicely.

        // If we have raw_data with specifications array, use that for better grouping
        if (device.raw_data && device.raw_data.specifications) {
            return device.raw_data.specifications.map((cat: any, index: number) => (
                <Card key={index} title={cat.category} style={{ marginBottom: 16 }} size="small">
                    <Descriptions column={1} bordered size="small">
                        {cat.attributes.map((attr: any, idx: number) => (
                            <Descriptions.Item key={idx} label={attr.key}>
                                {attr.value}
                            </Descriptions.Item>
                        ))}
                    </Descriptions>
                </Card>
            ));
        }

        // Fallback to flat specs
        return (
            <Card title="Specifications">
                <Descriptions column={1} bordered>
                    {Object.entries(specs).map(([key, value]: [string, any]) => (
                        <Descriptions.Item key={key} label={key}>
                            {value}
                        </Descriptions.Item>
                    ))}
                </Descriptions>
            </Card>
        );
    };

    return (
        <div style={{ padding: 24, maxWidth: 1200, margin: '0 auto' }}>
            <Button
                icon={<ArrowLeftOutlined />}
                onClick={() => navigate('/client/products')}
                style={{ marginBottom: 16 }}
            >
                Back to Catalog
            </Button>

            <Card>
                <Row gutter={[24, 24]}>
                    <Col xs={24} md={8}>
                        <div style={{ textAlign: 'center', padding: 24, background: '#f5f5f5', borderRadius: 8 }}>
                            <LaptopOutlined style={{ fontSize: 64, color: '#1890ff' }} />
                            <Title level={3} style={{ marginTop: 16 }}>{device.name}</Title>
                            {device.brand_id && <Tag color="blue">Brand: {device.brand_id}</Tag>}
                            {device.category_id && <Tag color="green">Category: {device.category_id}</Tag>}
                        </div>
                    </Col>
                    <Col xs={24} md={16}>
                        <Title level={4}>Product Overview</Title>
                        <Descriptions column={1}>
                            <Descriptions.Item label="Name">{device.name}</Descriptions.Item>
                            <Descriptions.Item label="Updated At">{new Date(device.updated_at || device.created_at).toLocaleDateString()}</Descriptions.Item>
                        </Descriptions>
                        <Divider />
                        {renderSpecs()}
                    </Col>
                </Row>
            </Card>
        </div>
    );
};

export default ClientDeviceDetail;
