import React from 'react';
import '../../styles/ui.css';

interface SkeletonProps {
    width?: string | number;
    height?: string | number;
    borderRadius?: string | number;
    margin?: string | number;
    className?: string;
    variant?: 'text' | 'rect' | 'circle';
    animation?: 'pulse' | 'wave' | 'none';
}

/**
 * Skeleton component to show a placeholder for content while it's loading.
 * Provides a smoother transition than simple spinners.
 */
const Skeleton: React.FC<SkeletonProps> = ({
    width = '100%',
    height = 20,
    borderRadius = 4,
    margin = 0,
    className = '',
    variant = 'rect',
    animation = 'pulse',
}) => {
    const style: React.CSSProperties = {
        width,
        height,
        borderRadius: variant === 'circle' ? '50%' : borderRadius,
        margin,
    };

    const classes = [
        'ui-skeleton',
        `ui-skeleton-${variant}`,
        `ui-skeleton-animation-${animation}`,
        className
    ].filter(Boolean).join(' ');

    return <div className={classes} style={style} />;
};

export default Skeleton;
