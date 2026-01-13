import React from 'react';
interface RequiredLabelProps {
    label: string;
    showStar?: boolean;
    className?: string;
    style?: React.CSSProperties;
}

export const RequiredLabel: React.FC<RequiredLabelProps> = ({
    label,
    showStar = true,
    className = '',
    style
}) => {
    return (
        <span
            className={className}
            style={{
                display: 'inline-flex',
                alignItems: 'baseline',
                gap: '2px',
                ...style
            }}
        >
            <span style={{ fontWeight: 500, color: 'inherit' }}>
                {label}
            </span>
            {showStar && (
                <span
                    style={{
                        color: '#ef4444', // Red-500 equivalent
                        marginLeft: '2px',
                        fontWeight: 'bold',
                        lineHeight: 1,
                        fontSize: 'inherit'
                    }}
                    aria-hidden="true"
                >
                    *
                </span>
            )}
        </span>
    );
};

export default RequiredLabel;
