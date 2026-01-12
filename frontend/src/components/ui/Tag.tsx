import React from 'react';

type TagTone = 'blue' | 'green' | 'yellow' | 'red' | 'cyan' | 'neutral' | 'purple' | 'orange' | 'magenta';

interface TagProps {
    children: React.ReactNode;
    tone?: TagTone;
    className?: string;
    icon?: React.ReactNode;
    style?: React.CSSProperties;
}

const Tag: React.FC<TagProps> = ({ children, tone = 'neutral', className = '', icon, style }) => {
    return (
        <span className={`ui-tag ui-tag-${tone} ${className}`.trim()} style={style}>
            {icon && <span className="ui-tag-icon">{icon}</span>}
            {children}
        </span>
    );
};

export default Tag;
