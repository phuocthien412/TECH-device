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

export type StatusPieSlice = {
    name: string;
    value: number;
};

interface StatusPieChartProps {
    title: string;
    data: StatusPieSlice[];
    colors: string[];
}

const StatusPieChart: React.FC<StatusPieChartProps> = ({ title, data, colors }) => {
    const recharts = useRecharts();

    if (!recharts) {
        return (
            <Card title={title} variant="borderless" style={{ borderRadius: 16 }}>
                <div className="admin-dashboard-chart-container" />
            </Card>
        );
    }

    const { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } = recharts;

    return (
        <Card title={title} variant="borderless" style={{ borderRadius: 16 }}>
            <div className="admin-dashboard-chart-container">
                <ResponsiveContainer>
                    <PieChart>
                        <Pie
                            data={data}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                        >
                            {data.map((_, index) => (
                                <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                            ))}
                        </Pie>
                        <Tooltip />
                        <Legend verticalAlign="bottom" height={36} />
                    </PieChart>
                </ResponsiveContainer>
            </div>
        </Card>
    );
};

export default StatusPieChart;
