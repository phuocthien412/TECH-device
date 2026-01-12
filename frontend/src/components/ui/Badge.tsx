import React from 'react';

interface BadgeProps {
    count?: number;
    overflowCount?: number;
    showZero?: boolean;
    className?: string;
    children?: React.ReactNode;
    countStyle?: React.CSSProperties;
}

const Badge: React.FC<BadgeProps> = ({
    count = 0,
    overflowCount = 99,
    showZero = false,
    className = '',
    children,
    countStyle
}) => {
    const shouldShow = showZero ? count >= 0 : count > 0;
    const display = count > overflowCount ? `${overflowCount}+` : `${count}`;

    return (
        <span className={`ui-badge ${className}`.trim()}>
            {children}
            {shouldShow && (
                <span className="ui-badge-count" style={countStyle}>
                    {display}
                </span>
            )}
        </span>
    );
};

export default Badge;
