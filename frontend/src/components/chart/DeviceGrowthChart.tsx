import React from 'react';
import { Card } from 'antd';

type RechartsModule = typeof import('recharts');

const useRecharts = () => {
    const [module, setModule] = React.useState<RechartsModule | null>(null);

    React.useEffect(() => {
        let active = true;
        import('recharts').then((mod) => {
            if (active) setModule(mod);
        });
        return () => {
            active = false;
        };
    }, []);

    return module;
};

export type DeviceGrowthPoint = {
    name: string;
    value: number;
};

interface DeviceGrowthChartProps {
    title: string;
    data: DeviceGrowthPoint[];
    lineLabel: string;
}

const DeviceGrowthChart: React.FC<DeviceGrowthChartProps> = ({ title, data, lineLabel }) => {
    const recharts = useRecharts();

    if (!recharts) {
        return (
            <Card title={title} variant="borderless" style={{ borderRadius: 16 }}>
                <div className="admin-dashboard-chart-container" />
            </Card>
        );
    }

    const {
        LineChart,
        Line,
        Tooltip,
        Legend,
        ResponsiveContainer,
        XAxis,
        YAxis,
        CartesianGrid
    } = recharts;

    return (
        <Card title={title} variant="borderless" style={{ borderRadius: 16 }}>
            <div className="admin-dashboard-chart-container">
                <ResponsiveContainer>
                    <LineChart data={data}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="name" />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Legend />
                        <Line
                            type="monotone"
                            dataKey="value"
                            name={lineLabel}
                            stroke="#1890ff"
                            strokeWidth={2}
                            dot={{ r: 4 }}
                            activeDot={{ r: 6 }}
                        />
                    </LineChart>
                </ResponsiveContainer>
            </div>
        </Card>
    );
};

export default DeviceGrowthChart;
