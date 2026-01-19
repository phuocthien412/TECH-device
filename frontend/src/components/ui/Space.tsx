import React from 'react';

type SpaceSize = 'small' | 'middle' | 'large' | number;
type SpaceDirection = 'horizontal' | 'vertical';

interface SpaceProps {
    children: React.ReactNode;
    size?: SpaceSize;
    direction?: SpaceDirection;
    wrap?: boolean;
    className?: string;
    style?: React.CSSProperties;
}

const sizeMap: Record<'small' | 'middle' | 'large', number> = {
    small: 8,
    middle: 12,
    large: 16
};

const Space: React.FC<SpaceProps> = ({
    children,
    size = 'middle',
    direction = 'horizontal',
    wrap = false,
    className = '',
    style
}) => {
    const gap = typeof size === 'number' ? size : sizeMap[size];
    return (
        <div
            className={`ui-space ${direction === 'vertical' ? 'is-vertical' : ''} ${wrap ? 'is-wrap' : ''} ${className}`.trim()}
            style={{ gap, ...style }}
        >
            {children}
        </div>
    );
};

export default Space;
