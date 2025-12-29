// src/modules/admin/Dashboard.tsx
// Version: 1.1 - Compact Widgets
import React, { useEffect, useState } from 'react';
import { Card, Col, Row, Statistic, Typography, Progress, Spin } from 'antd';
import { UserOutlined, LaptopOutlined, DashboardOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';

const { Title } = Typography;

interface SystemStats {
    users: number;
    devices: number;
    system: {
        cpu: number;
        ram_percent: number;
        ram_used: number;
        ram_total: number;
    };
}

const Dashboard: React.FC = () => {
    const [stats, setStats] = useState<SystemStats | null>(null);
    const [loading, setLoading] = useState(true);
    const { notify, contextHolder } = useNotify();

    const fetchStats = async () => {
        try {
            const response = await axiosClient.get('/admin/stats');
            // @ts-ignore
            setStats(response.data);
        } catch (error) {
            console.error('Fetch stats error:', error);
            notify('error', 'Failed to load stats');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchStats();
        // Refresh every 30 seconds
        const interval = setInterval(fetchStats, 30000);
        return () => clearInterval(interval);
    }, []);

    if (loading && !stats) {
        return <Spin size="large" style={{ display: 'block', margin: '50px auto' }} />;
    }

    return (
        <div>
            {contextHolder}
            <Title level={2} style={{ marginBottom: 24 }}>
                <DashboardOutlined /> System Overview
            </Title>

            <Row gutter={[16, 16]}>
                {/* Key Metrics */}
                <Col xs={24} sm={12} md={6}>
                    <Card bordered={false} style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
                        <Statistic
                            title="Total Users"
                            value={stats?.users || 0}
                            prefix={<UserOutlined />}
                            valueStyle={{ color: '#3f8600' }}
                        />
                    </Card>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Card bordered={false} style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
                        <Statistic
                            title="Total Devices"
                            value={stats?.devices || 0}
                            prefix={<LaptopOutlined />}
                            valueStyle={{ color: '#1890ff' }}
                        />
                    </Card>
                </Col>
            </Row>

            <Title level={4} style={{ marginTop: 32, marginBottom: 16 }}>
                Server Resources
            </Title>
            <Row gutter={[16, 16]}>
                {/* CPU Usage */}
                <Col xs={24} md={6}>
                    <Card title="CPU Usage" bordered={false} style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
                        <div style={{ textAlign: 'center' }}>
                            <Progress
                                type="dashboard"
                                percent={stats?.system.cpu}
                                strokeColor={stats?.system.cpu && stats.system.cpu > 80 ? '#ff4d4f' : '#1890ff'}
                                size={120}
                            />
                            <div style={{ marginTop: 8 }}>Core Load</div>
                        </div>
                    </Card>
                </Col>

                {/* RAM Usage */}
                <Col xs={24} md={6}>
                    <Card title="Memory Usage (RAM)" bordered={false} style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
                        <div style={{ textAlign: 'center' }}>
                            <Progress
                                type="dashboard"
                                percent={stats?.system.ram_percent}
                                strokeColor={stats?.system.ram_percent && stats.system.ram_percent > 80 ? '#ff4d4f' : '#52c41a'}
                                size={120}
                            />
                            <div style={{ marginTop: 8 }}>
                                {stats?.system.ram_used} GB / {stats?.system.ram_total} GB
                            </div>
                        </div>
                    </Card>
                </Col>
            </Row>
        </div>
    );
};

export default Dashboard;
