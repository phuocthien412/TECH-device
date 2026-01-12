import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

type AlertTone = 'info' | 'warning' | 'success' | 'error';

interface AlertProps {
    message: React.ReactNode;
    description?: React.ReactNode;
    tone?: AlertTone;
    showIcon?: boolean;
    className?: string;
    style?: React.CSSProperties;
}

const iconMap: Record<AlertTone, React.ReactNode> = {
    info: <Info size={18} />,
    warning: <AlertTriangle size={18} />,
    success: <CheckCircle2 size={18} />,
    error: <AlertCircle size={18} />
};

const Alert: React.FC<AlertProps> = ({
    message,
    description,
    tone = 'info',
    showIcon = true,
    className = '',
    style
}) => {
    return (
        <div className={`ui-alert ui-alert-${tone} ${className}`.trim()} style={style}>
            {showIcon && <div className="ui-alert-icon">{iconMap[tone]}</div>}
            <div>
                <div className="ui-alert-title">{message}</div>
                {description && <div className="ui-alert-desc">{description}</div>}
            </div>
        </div>
    );
};

export default Alert;
