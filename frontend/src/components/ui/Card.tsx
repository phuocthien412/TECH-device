import React from 'react';

type CardTone = 'default' | 'soft' | 'borderless';

interface CardProps {
    title?: React.ReactNode;
    extra?: React.ReactNode;
    className?: string;
    tone?: CardTone;
    style?: React.CSSProperties;
    children: React.ReactNode;
}

const Card: React.FC<CardProps> = ({ title, extra, className = '', tone = 'default', style, children }) => {
    return (
        <div className={`ui-card ui-card-${tone} ${className}`.trim()} style={style}>
            {(title || extra) && (
                <div className="ui-card-header">
                    {title && <div className="ui-card-title">{title}</div>}
                    {extra && <div className="ui-card-extra">{extra}</div>}
                </div>
            )}
            <div className="ui-card-body">{children}</div>
        </div>
    );
};

export default Card;
