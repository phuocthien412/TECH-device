import React from 'react';
import type { LegendProps } from 'recharts';


export type CustomerPieSlice = {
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

interface CustomerPieChartProps {
    data: CustomerPieSlice[];
    colors: string[];
    height?: number;
    innerRadius?: number;
    outerRadius?: number;
    paddingAngle?: number;
    activeIndex?: number;
    onSliceHover?: (index: number) => void;
    showLegend?: boolean;
    legendProps?: Partial<LegendProps>;
    showTooltip?: boolean;
    useActiveShape?: boolean;
}

interface ActiveShapeProps {
    cx?: number;
    cy?: number;
    innerRadius?: number;
    outerRadius?: number;
    startAngle?: number;
    endAngle?: number;
    fill?: string;
    payload?: { name: string };
    percent?: number;
    value?: number;
    [key: string]: unknown;
}

const renderActiveShape = (SectorComp: React.ComponentType<Record<string, unknown>>) => (props: ActiveShapeProps) => {
    const { cx = 0, cy = 0, innerRadius = 0, outerRadius = 0, startAngle = 0, endAngle = 0, fill, payload, percent = 0, value = 0 } = props;
    return (
        <g>
            <text x={cx} y={cy} dy={-16} textAnchor="middle" fill="#666" fontSize={14}>
                {payload?.name || ''}
            </text>
            <text x={cx} y={cy} dy={16} textAnchor="middle" fill="#333" fontSize={28} fontWeight={700}>
                {value}
            </text>
            <text x={cx} y={cy} dy={40} textAnchor="middle" fill="#999" fontSize={12}>
                {`(${(percent * 100).toFixed(1)}%)`}
            </text>
            <SectorComp
                cx={cx}
                cy={cy}
                innerRadius={innerRadius}
                outerRadius={outerRadius + 6}
                startAngle={startAngle}
                endAngle={endAngle}
                fill={fill}
            />
            <SectorComp
                cx={cx}
                cy={cy}
                startAngle={startAngle}
                endAngle={endAngle}
                innerRadius={innerRadius - 8}
                outerRadius={innerRadius - 4}
                fill={fill}
            />
        </g>
    );
};

const CustomerPieChart: React.FC<CustomerPieChartProps> = ({
    data,
    colors,
    height = 320,
    innerRadius = 60,
    outerRadius = 80,
    paddingAngle = 4,
    activeIndex,
    onSliceHover,
    showLegend = true,
    legendProps,
    showTooltip = false,
    useActiveShape = false
}) => {
    const recharts = useRecharts();

    if (!recharts) {
        return <div style={{ width: '100%', height }} />;
    }

    const { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip, Sector } = recharts;
    const PieAny = Pie as unknown as React.ComponentType<Record<string, unknown>>;
    const activeShape = useActiveShape ? renderActiveShape(Sector) : undefined;

    return (
        <div style={{ width: '100%', height }}>
            <ResponsiveContainer>
                <PieChart>
                    <PieAny
                        data={data}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={innerRadius}
                        outerRadius={outerRadius}
                        paddingAngle={paddingAngle}
                        activeIndex={typeof activeIndex === 'number' ? activeIndex : undefined}
                        activeShape={activeShape}
                        onMouseEnter={
                            onSliceHover
                                ? (_: unknown, index: number) => onSliceHover(index)
                                : undefined
                        }
                    >
                        {data.map((entry, index) => (
                            <Cell key={entry.name || `slice-${index}`} fill={colors[index % colors.length]} />
                        ))}
                    </PieAny>
                    {showTooltip && <Tooltip />}
                    {showLegend && <Legend {...legendProps} />}
                </PieChart>
            </ResponsiveContainer>
        </div>
    );
};

export default CustomerPieChart;
