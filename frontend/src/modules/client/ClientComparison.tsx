import React, { useState, useEffect } from 'react';
import { Table, Button, Typography, message, Empty } from 'antd';
import { ArrowLeftOutlined, DeleteOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { useNavigate } from 'react-router-dom';

const { Title } = Typography;

const ClientComparison: React.FC = () => {
    const [loading, setLoading] = useState(false);
    const [comparisonData, setComparisonData] = useState<{ devices: any[], matrix: any } | null>(null);
    const navigate = useNavigate();

    useEffect(() => {
        loadComparisonList();
    }, []);

    const loadComparisonList = async () => {
        try {
            setLoading(true);
            // 1. Get list from Comparisons Collection
            const userRes = await axiosClient.get('/comparisons');
            // @ts-ignore
            const savedIds = userRes.data || [];

            if (savedIds.length > 0) {
                await fetchDevices(savedIds);
            } else {
                setComparisonData(null);
            }
        } catch (error) {
            // Fallback to LocalStorage
            const saved = localStorage.getItem('compareList');
            if (saved) {
                const ids = JSON.parse(saved);
                if (ids.length > 0) {
                    await fetchDevices(ids);
                }
            }
        } finally {
            setLoading(false);
        }
    };

    const fetchDevices = async (ids: string[]) => {
        try {
            const response = await axiosClient.post('/cmp/compare', { device_ids: ids });
            // @ts-ignore
            setComparisonData(response.data);
        } catch (error) {
            console.error(error);
            message.error('Failed to load comparison data');
        }
    };

    const handleClear = async () => {
        try {
            await axiosClient.put('/comparisons', { device_ids: [] });
            localStorage.removeItem('compareList');
            setComparisonData(null);
            message.success('Comparison list cleared');
            navigate('/client/products');
        } catch (error) {
            message.error('Failed to clear list');
        }
    };

    const handleRemove = async (deviceId: string) => {
        try {
            // 1. Filter out the device
            const newDevices = (comparisonData?.devices || []).filter((d: any) => d.id !== deviceId);
            const newIds = newDevices.map((d: any) => d.id);

            // 2. Update Backend
            await axiosClient.put('/comparisons', { device_ids: newIds });

            // 3. Update Local Storage
            localStorage.setItem('compareList', JSON.stringify(newIds));

            // 4. Update State
            if (newIds.length > 0) {
                // Optimistically update or refetch. Refetch is safer for matrix.
                await fetchDevices(newIds);
                message.success('Device removed');
            } else {
                setComparisonData(null);
                message.info('Comparison list is empty');
            }
        } catch (error) {
            console.error(error);
            message.error('Failed to remove device');
        }
    };

    if (!comparisonData && !loading) {
        return (
            <div style={{ textAlign: 'center', padding: 50 }}>
                <Empty description="No devices selected for comparison" />
                <Button type="primary" onClick={() => navigate('/client/products')} style={{ marginTop: 16 }}>
                    Go to Products
                </Button>
            </div>
        );
    }

    const { devices = [], matrix = {} } = comparisonData || {};

    // Columns: [Feature, Device 1, Device 2, ...]
    const columns = [
        {
            title: 'Feature',
            dataIndex: 'feature',
            key: 'feature',
            fixed: 'left' as const,
            width: 200,
            render: (text: string) => <b>{text}</b>
        },
        ...devices.map((d: any, index: number) => ({
            title: (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>{d.name}</span>
                    <Button
                        type="text"
                        danger
                        size="small"
                        icon={<DeleteOutlined />}
                        onClick={() => handleRemove(d.id)}
                    />
                </div>
            ),
            dataIndex: `device_${index}`,
            key: `device_${index}`,
            width: 250
        }))
    ];

    // Rows: Transform matrix { "Feature": ["Val1", "Val2"] } to [{ feature: "Feature", device_0: "Val1", device_1: "Val2" }]
    const dataSource = Object.entries(matrix).map(([feature, values]) => {
        const row: any = { feature, key: feature };
        (values as any[]).forEach((val, index) => {
            row[`device_${index}`] = val;
        });
        return row;
    });

    return (
        <div>
            <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/client/products')} style={{ marginRight: 16 }}>
                        Back to Products
                    </Button>
                    <Title level={2} style={{ display: 'inline-block', margin: 0 }}>Device Comparison</Title>
                </div>
                <Button danger onClick={handleClear}>
                    Clear Comparison
                </Button>
            </div>

            <Table
                columns={columns}
                dataSource={dataSource}
                pagination={false}
                scroll={{ x: 'max-content' }}
                loading={loading}
                bordered
            />
        </div>
    );
};

export default ClientComparison;
