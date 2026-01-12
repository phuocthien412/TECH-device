import React from 'react';
import { PackageOpen } from 'lucide-react';

interface EmptyDataProps {
    description?: React.ReactNode;
    style?: React.CSSProperties;
    className?: string;
}

const EmptyData: React.FC<EmptyDataProps> = ({
    description,
    style,
    className
}) => {
    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '32px',
                color: '#666',
                ...style
            }}
            className={className}
        >
            <PackageOpen size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
            <div style={{ fontSize: '14px' }}>
                {description || 'No Data'}
            </div>
        </div>
    );
};

export default EmptyData;
