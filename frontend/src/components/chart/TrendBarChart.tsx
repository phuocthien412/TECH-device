import React from 'react';
import Card from '../ui/Card';
import Tag from '../ui/Tag';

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

export type TrendDataPoint = {
    label: string;
    value: number;
    key: string;
};

interface TrendBarChartProps {
    title: string;
    data: TrendDataPoint[];
    tagLabel?: string;
    footer?: React.ReactNode;
    icon?: React.ReactNode;
}

const TrendBarChart: React.FC<TrendBarChartProps> = ({ title, data, tagLabel, footer, icon }) => {
    const recharts = useRecharts();

    return (
        <Card title={title} tone="borderless" className="admin-dashboard-trend-card" extra={tagLabel && <Tag tone="blue" icon={icon}>{tagLabel}</Tag>}>
            <div className="admin-dashboard-trend-container">
                <div style={{ width: '100%', height: '140px' }}>
                    {recharts ? (
                        <recharts.ResponsiveContainer width="100%" height={140}>
                            <recharts.BarChart data={data} margin={{ top: 10, right: 20, left: 20, bottom: 0 }}>
                                <recharts.XAxis 
                                    dataKey="label" 
                                    axisLine={false} 
                                    tickLine={false} 
                                    tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
                                    dy={10}
                                />
                                <recharts.Tooltip 
                                    cursor={{ fill: 'rgba(0,0,0,0.05)', radius: 8 }}
                                    contentStyle={{ 
                                        borderRadius: '12px', 
                                        border: 'none', 
                                        boxShadow: '0 8px 24px rgba(0,0,0,0.1)',
                                        background: 'var(--bg-surface-glass)',
                                        backdropFilter: 'blur(10px)'
                                    }}
                                />
                                <recharts.Bar 
                                    dataKey="value" 
                                    shape={(props: React.ComponentProps<RechartsModule['Rectangle']>) => <recharts.Rectangle {...props} radius={[8, 8, 0, 0]} />}
                                    barSize={48}
                                >
                                    {data.map((_, index) => (
                                        <recharts.Cell key={`cell-${index}`} fill="url(#trend-gradient)" />
                                    ))}
                                </recharts.Bar>
                            </recharts.BarChart>
                        </recharts.ResponsiveContainer>
                    ) : (
                        <div className="admin-dashboard-chart-container" />
                    )}
                </div>

                {footer && (
                    <div className="admin-dashboard-trend-footer">
                        {footer}
                    </div>
                )}

                {/* SVG for Gradient */}
                <svg width="0" height="0">
                    <defs>
                        <linearGradient id="trend-gradient" x1="0" y1="1" x2="0" y2="0">
                            <stop offset="0%" stopColor="#40a9ff" stopOpacity={0.8} />
                            <stop offset="100%" stopColor="#096dd9" stopOpacity={1} />
                        </linearGradient>
                    </defs>
                </svg>
            </div>
        </Card>
    );
};

export default TrendBarChart;
