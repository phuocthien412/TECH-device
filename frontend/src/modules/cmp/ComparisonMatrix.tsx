// src/modules/cmp/ComparisonMatrix.tsx
// Version: 1.1 - Comparison Matrix
import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Table, Button, Card, Space, Typography } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import { useTranslation } from 'react-i18next';

const { Text } = Typography;

const ComparisonMatrix: React.FC = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const [matrixData, setMatrixData] = useState<any>(null);
    const { notify, contextHolder } = useNotify();
    const { t } = useTranslation();

    useEffect(() => {
        const ids = searchParams.get('ids');
        if (ids) {
            fetchComparison(ids.split(','));
        }
    }, [searchParams]);

    const fetchComparison = async (ids: string[]) => {
        try {
            const response = await axiosClient.post('/cmp/compare', { device_ids: ids });
            // @ts-ignore
            setMatrixData(response.data);
        } catch (error: any) {
            notify('error', t('common.error'), error.response?.data?.detail || 'Comparison failed');
        }
    };

    if (!matrixData) return null;

    const devices = matrixData.devices;
    const matrix = matrixData.matrix;

    // Columns: Feature Name + One column per device
    const columns = [
        {
            title: 'Feature',
            dataIndex: 'feature',
            key: 'feature',
            fixed: 'left' as const,
            width: 200,
            render: (text: string) => <Text strong>{text}</Text>
        },
        ...devices.map((d: any, index: number) => ({
            title: d.name,
            dataIndex: `device_${index}`,
            key: `device_${index}`,
            width: 200,
            render: (text: string) => text
        }))
    ];

    const dataSource = Object.keys(matrix).map((key) => {
        const row: any = { key: key, feature: key };
        const values: string[] = [];
        matrix[key].forEach((val: string, index: number) => {
            row[`device_${index}`] = val;
            values.push(val);
        });
        // Check if all values are the same
        const isDifferent = values.some(v => v !== values[0]);
        row.isDifferent = isDifferent;
        return row;
    });

    return (
        <div style={{ padding: 24 }}>
            {contextHolder}
            <Card
                title={
                    <Space>
                        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/cmp/devices')} />
                        <span>Comparison Matrix</span>
                    </Space>
                }
            >
                <Table
                    // @ts-ignore
                    columns={columns}
                    dataSource={dataSource}
                    pagination={false}
                    scroll={{ x: 1000, y: 600 }}
                    bordered
                    rowClassName={(record: any) => record.isDifferent ? 'bg-yellow-50' : ''} // Tailwind or style
                    onRow={(record: any) => ({
                        style: { background: record.isDifferent ? '#fffbe6' : 'inherit' }
                    })}
                />
            </Card>
        </div>
    );
};

export default ComparisonMatrix;
