import React, { useEffect, useState } from 'react';
import { Card, Row, Col, Typography, Button, Space, Spin, Tag, Grid } from 'antd';
import { LaptopOutlined, AppstoreOutlined, ArrowRightOutlined, StarFilled, ThunderboltFilled } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';

const { Title, Paragraph } = Typography;

const ClientDashboard: React.FC = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [featuredDevices, setFeaturedDevices] = useState<any[]>([]);

    useEffect(() => {
        fetchFeaturedDevices();
    }, []);

    const fetchFeaturedDevices = async () => {
        try {
            const response = await axiosClient.get('/cmp/devices?limit=3');
            // @ts-ignore
            setFeaturedDevices(response.data || []);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const screens = Grid.useBreakpoint();

    return (
        <div style={{ paddingBottom: 48 }}>
            {/* Hero Section */}
            <div
                style={{
                    background: 'linear-gradient(135deg, #001529 0%, #003a8c 100%)',
                    padding: screens.md ? '64px 24px' : '32px 16px',
                    borderRadius: 16,
                    marginBottom: 48,
                    color: '#fff',
                    textAlign: 'center',
                    boxShadow: '0 10px 30px rgba(0, 21, 41, 0.3)'
                }}
            >
                <Title level={1} style={{ color: '#fff', marginBottom: 16 }}>
                    Welcome to Nexus Portal
                </Title>
                <Paragraph style={{ color: 'rgba(255, 255, 255, 0.85)', fontSize: 18, maxWidth: 600, margin: '0 auto 32px' }}>
                    Discover the latest technology, compare specifications, and find the perfect device for your enterprise needs.
                </Paragraph>
                <Space size="large">
                    <Button type="primary" size="large" icon={<LaptopOutlined />} onClick={() => navigate('/client/products')}>
                        Browse Catalog
                    </Button>
                    <Button ghost size="large" icon={<AppstoreOutlined />} onClick={() => navigate('/client/compare')}>
                        Compare Devices
                    </Button>
                </Space>
            </div>

            {/* Featured Section */}
            <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                    <Title level={3} style={{ margin: 0 }}>
                        <StarFilled style={{ color: '#faad14', marginRight: 8 }} />
                        Featured Devices
                    </Title>
                    <Button type="link" onClick={() => navigate('/client/products')}>
                        View All <ArrowRightOutlined />
                    </Button>
                </div>

                {loading ? (
                    <Spin size="large" style={{ display: 'block', margin: '50px auto' }} />
                ) : (
                    <Row gutter={[24, 24]}>
                        {featuredDevices.map((device) => (
                            <Col xs={24} sm={12} md={8} key={device._id}>
                                <Card
                                    hoverable
                                    cover={
                                        <div style={{
                                            height: 200,
                                            background: '#f0f2f5',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            borderTopLeftRadius: 12,
                                            borderTopRightRadius: 12
                                        }}>
                                            <LaptopOutlined style={{ fontSize: 64, color: '#d9d9d9' }} />
                                        </div>
                                    }
                                    actions={[
                                        <Button type="text" block onClick={() => navigate(`/client/products/${device._id}`)}>View Details</Button>,
                                        <Button type="text" block icon={<ThunderboltFilled />} onClick={() => navigate('/client/compare')}>Compare</Button>
                                    ]}
                                >
                                    <Card.Meta
                                        title={
                                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                <span>{device.name}</span>
                                                {device.brand_id && <Tag color="blue">{device.brand_id}</Tag>}
                                            </div>
                                        }
                                        description={
                                            <div style={{ height: 40, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                {/* Show a few specs if available */}
                                                {device.specs && Object.entries(device.specs).slice(0, 2).map(([k, v]) => (
                                                    <span key={k} style={{ marginRight: 8, fontSize: 12 }}>
                                                        {k}: <b>{v as any}</b>
                                                    </span>
                                                ))}
                                            </div>
                                        }
                                    />
                                </Card>
                            </Col>
                        ))}
                    </Row>
                )}
            </div>
        </div>
    );
};

export default ClientDashboard;
