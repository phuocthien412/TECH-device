import React from 'react';

type CardTone = 'default' | 'soft' | 'borderless';

interface CardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
    title?: React.ReactNode;
    extra?: React.ReactNode;
    tone?: CardTone;
}

const Card: React.FC<CardProps> = ({ title, extra, className = '', tone = 'default', style, children, ...props }) => {
    return (
        <div 
            className={`ui-card ui-card-${tone} ${className}`.trim()} 
            style={style} 
            {...props}
        >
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
