import React, { useState, useEffect } from 'react';
import { Table, Input, Space, Tag, Button, Typography, message } from 'antd';
import { SearchOutlined, PlusOutlined, CheckOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { useNavigate } from 'react-router-dom';

const { Title } = Typography;

interface Device {
    _id: string;
    name: string;
    brand_id?: string;
}

const ClientProductList: React.FC = () => {
    const [loading, setLoading] = useState(false);
    const [devices, setDevices] = useState<Device[]>([]);
    const [searchText, setSearchText] = useState('');
    const [compareList, setCompareList] = useState<string[]>([]);
    const navigate = useNavigate();

    useEffect(() => {
        fetchDevices();
    }, []);

    const fetchDevices = async () => {
        try {
            setLoading(true);
            const response = await axiosClient.get('/cmp/devices');
            // @ts-ignore
            setDevices(response.data || []);

            // Load compare list from Backend
            try {
                const cmpRes = await axiosClient.get('/comparisons');
                // @ts-ignore
                const savedIds = cmpRes.data || [];
                setCompareList(savedIds);
                localStorage.setItem('compareList', JSON.stringify(savedIds));
            } catch (e) {
                // Fallback to local storage if not logged in or error
                const saved = localStorage.getItem('compareList');
                if (saved) {
                    setCompareList(JSON.parse(saved));
                }
            }
        } catch (error) {
            message.error('Failed to load products');
        } finally {
            setLoading(false);
        }
    };

    const toggleCompare = async (id: string) => {
        let newList;
        if (compareList.includes(id)) {
            newList = compareList.filter(item => item !== id);
        } else {
            if (compareList.length >= 3) {
                message.warning('You can compare up to 3 devices');
                return;
            }
            newList = [...compareList, id];
        }
        setCompareList(newList);
        localStorage.setItem('compareList', JSON.stringify(newList));

        // Sync with Backend
        try {
            await axiosClient.put('/comparisons', { device_ids: newList });
        } catch (error) {
            console.error('Failed to sync compare list', error);
        }
    };

    const handleClearAll = async () => {
        setCompareList([]);
        localStorage.removeItem('compareList');
        try {
            await axiosClient.put('/comparisons', { device_ids: [] });
            message.success('Selection cleared');
        } catch (error) {
            console.error('Failed to clear compare list', error);
        }
    };

    const columns = [
        {
            title: 'Name',
            dataIndex: 'name',
            key: 'name',
            filteredValue: [searchText],
            onFilter: (value: any, record: Device) => {
                return record.name.toLowerCase().includes((value as string).toLowerCase());
            },
            render: (text: string) => <b>{text}</b>
        },
        {
            title: 'Brand',
            dataIndex: 'brand_id', // This might be an ID, ideally backend populates name or we fetch brands
            key: 'brand',
            render: (brandId: string) => <Tag>{brandId || 'N/A'}</Tag> // Placeholder until population
        },
        {
            title: 'Action',
            key: 'action',
            render: (_: any, record: Device) => (
                <Space>
                    <Button onClick={() => navigate(`/client/products/${record._id}`)}>
                        View
                    </Button>
                    <Button
                        type={compareList.includes(record._id) ? 'primary' : 'default'}
                        icon={compareList.includes(record._id) ? <CheckOutlined /> : <PlusOutlined />}
                        onClick={() => toggleCompare(record._id)}
                    >
                        {compareList.includes(record._id) ? 'Selected' : 'Compare'}
                    </Button>
                </Space>
            )
        }
    ];

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                <Title level={2}>Product Catalog</Title>
                <Space>
                    <Input
                        placeholder="Search products..."
                        prefix={<SearchOutlined />}
                        onChange={e => setSearchText(e.target.value)}
                        style={{ width: 300 }}
                    />
                    <Button type="primary" onClick={() => navigate('/client/compare')} disabled={compareList.length < 2}>
                        Compare Selected ({compareList.length})
                    </Button>
                    {compareList.length > 0 && (
                        <Button danger onClick={handleClearAll}>
                            Clear Selection
                        </Button>
                    )}
                </Space>
            </div>

            <Table
                columns={columns}
                dataSource={devices}
                rowKey="_id"
                loading={loading}
                pagination={{ pageSize: 10 }}
            />
        </div>
    );
};

export default ClientProductList;
