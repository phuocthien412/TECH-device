import React from 'react';

interface EmptyProps {
    description?: React.ReactNode;
    className?: string;
}

const Empty: React.FC<EmptyProps> = ({ description, className = '' }) => {
    return (
        <div className={`ui-empty ${className}`.trim()}>
            <div className="ui-empty-illustration" />
            <div className="ui-empty-text">{description || 'No data'}</div>
        </div>
    );
};

export default Empty;
