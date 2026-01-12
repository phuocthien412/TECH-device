import React from 'react';

type ProgressVariant = 'line' | 'circle';

interface ProgressProps {
    percent: number;
    variant?: ProgressVariant;
    size?: number;
    strokeWidth?: number;
    color?: string;
    className?: string;
    height?: number;
}

const clampPercent = (value: number) => Math.max(0, Math.min(100, value));

const Progress: React.FC<ProgressProps> = ({
    percent,
    variant = 'line',
    size = 120,
    strokeWidth = 10,
    color,
    className = '',
    height = 8
}) => {
    const safePercent = clampPercent(percent);

    if (variant === 'circle') {
        const radius = (size - strokeWidth) / 2;
        const circumference = 2 * Math.PI * radius;
        const offset = circumference - (safePercent / 100) * circumference;

        return (
            <div
                className={`ui-progress ui-progress-circle ${className}`.trim()}
                style={{ width: size, height: size }}
            >
                <svg width={size} height={size}>
                    <circle
                        className="ui-progress-circle-track"
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        strokeWidth={strokeWidth}
                        fill="none"
                    />
                    <circle
                        className="ui-progress-circle-bar"
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        strokeWidth={strokeWidth}
                        fill="none"
                        strokeDasharray={`${circumference} ${circumference}`}
                        strokeDashoffset={offset}
                        style={color ? { stroke: color } : undefined}
                    />
                </svg>
                <div className="ui-progress-circle-label">{safePercent}%</div>
            </div>
        );
    }

    return (
        <div
            className={`ui-progress ui-progress-line ${className}`.trim()}
            style={{ height }}
            aria-hidden="true"
        >
            <span
                className="ui-progress-line-bar"
                style={{ width: `${safePercent}%`, background: color }}
            />
        </div>
    );
};

export default Progress;
