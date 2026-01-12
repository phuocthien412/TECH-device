import React from 'react';

interface DividerProps {
    className?: string;
    style?: React.CSSProperties;
}

const Divider: React.FC<DividerProps> = ({ className = '', style }) => {
    return <hr className={`ui-divider ${className}`.trim()} style={style} />;
};

export default Divider;
