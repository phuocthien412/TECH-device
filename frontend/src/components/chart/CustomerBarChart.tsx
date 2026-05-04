import React from 'react';
import type { LegendProps } from 'recharts';

export type CustomerChartData = {
    name: string;
    value: number;
};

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

interface CustomerBarChartProps {
    data: CustomerChartData[];
    colors: string[];
    height?: number;
    showLegend?: boolean;
    legendProps?: Partial<LegendProps>;
    showTooltip?: boolean;
}

const CustomerBarChart: React.FC<CustomerBarChartProps> = ({
    data,
    colors,
    height = 320,
    showLegend = true,
    legendProps,
    showTooltip = true,
}) => {
    const recharts = useRecharts();

    if (!recharts) {
        return <div style={{ width: '100%', height }} />;
    }

    const { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } = recharts;
    const BarChartAny = BarChart as unknown as React.ComponentType<Record<string, unknown>>;
    const BarAny = Bar as unknown as React.ComponentType<Record<string, unknown>>;

    // Calculate dynamic margin based on label length to avoid clipping
    const maxNameLength = Math.max(...data.map((d) => d.name.length), 0);
    const bottomMargin = Math.min(Math.max(maxNameLength * 5, 20), 80);

    return (
        <div style={{ width: '100%', height }}>
            <ResponsiveContainer>
                <BarChartAny
                    data={data}
                    margin={{
                        top: 20,
                        right: 30,
                        left: 20,
                        bottom: bottomMargin,
                    }}
                >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                    <XAxis 
                        dataKey="name" 
                        axisLine={false}
                        tickLine={false}
                        tickMargin={10}
                        tick={{ fill: '#6B7280', fontSize: 12 }}
                        interval={0}
                        angle={-45}
                        textAnchor="end"
                    />
                    <YAxis 
                        axisLine={false}
                        tickLine={false}
                        tickMargin={10}
                        tick={{ fill: '#6B7280', fontSize: 12 }}
                    />
                    {showTooltip && (
                        <Tooltip 
                            cursor={{ fill: '#F3F4F6' }}
                            contentStyle={{ borderRadius: 8, border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                        />
                    )}
                    {showLegend && <Legend {...legendProps} />}
                    <BarAny dataKey="value" radius={[4, 4, 0, 0]} barSize={40}>
                        {data.map((_, index) => (
                            <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                        ))}
                    </BarAny>
                </BarChartAny>
            </ResponsiveContainer>
        </div>
    );
};

export default CustomerBarChart;
