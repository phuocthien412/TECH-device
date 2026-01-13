import React from 'react';

type ProgressVariant = 'line' | 'circle' | 'dashboard';

interface ProgressProps {
    percent: number;
    variant?: ProgressVariant;
    size?: number;
    strokeWidth?: number;
    color?: string;
    className?: string;
    height?: number;
    children?: React.ReactNode;
}

const clampPercent = (value: number) => Math.max(0, Math.min(100, value));

const Progress: React.FC<ProgressProps> = ({
    percent,
    variant = 'line',
    size = 120,
    strokeWidth = 10,
    color,
    className = '',
    height = 8,
    children
}) => {
    const safePercent = clampPercent(percent);

    if (variant === 'circle' || variant === 'dashboard') {
        const radius = (size - strokeWidth) / 2;
        const circumference = 2 * Math.PI * radius;

        // For dashboard, we use 75% of the circle (270 degrees)
        const isDashboard = variant === 'dashboard';
        // Let's use 270 degrees visible arc.
        const visiblePercent = isDashboard ? 0.75 : 1;
        const visibleCircumference = circumference * visiblePercent;

        // Calculate offset
        // For circle: offset = C - (p/100)*C
        // For dashboard: active length = (p/100) * VC.
        // We want to draw dash array as "dash gap".
        // Dash = activeLength
        // Gap = C - activeLength.
        // But for the background track:
        // Dash = VC
        // Gap = C - VC

        const activeLength = (safePercent / 100) * visibleCircumference;

        // Rotation for dashboard (gap at bottom)
        // 270 deg arc -> 90 deg gap.
        // We want gap center at 90deg (bottom).
        // Rotate -225deg?
        // Let's stick to standard practice: rotate(135deg).

        const rotation = isDashboard ? 'rotate(135deg)' : 'rotate(-90deg)';

        return (
            <div
                className={`ui-progress ui-progress-${variant} ${className}`.trim()}
                style={{ width: size, height: size }}
            >
                <svg width={size} height={size} style={{ transform: rotation, transformOrigin: '50% 50%' }}>
                    {/* Track */}
                    <circle
                        className="ui-progress-circle-track"
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        strokeWidth={strokeWidth}
                        fill="none"
                        strokeLinecap="round"
                        strokeDasharray={isDashboard
                            ? `${visibleCircumference} ${circumference}`
                            : undefined
                        }
                        strokeDashoffset={0}
                        style={{ opacity: 0.1, stroke: color || 'currentColor' }}
                    /* Using opacity on color so the track is faint version of the active color, or just gray if preferred */
                    />
                    {/* Bar */}
                    <circle
                        className="ui-progress-circle-bar"
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        strokeWidth={strokeWidth}
                        fill="none"
                        strokeLinecap="round"
                        strokeDasharray={
                            isDashboard
                                ? `${activeLength} ${circumference}`
                                : `${circumference} ${circumference}`
                        }
                        strokeDashoffset={
                            isDashboard
                                ? 0
                                : circumference - activeLength
                        }
                        style={color ? { stroke: color } : undefined}
                    />
                </svg>
                {/* Reset rotation for label */}
                <div
                    className="ui-progress-circle-label"
                    style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                    {children || `${safePercent}%`}
                </div>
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
