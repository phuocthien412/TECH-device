import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'primary' | 'secondary' | 'danger' | 'text' | 'outline' | 'ghost';
    size?: 'small' | 'medium' | 'large' | 'icon';
    loading?: boolean;
    icon?: React.ReactNode;
}

const Button: React.FC<ButtonProps> = ({
    variant = 'primary',
    size = 'medium',
    loading = false,
    icon,
    children,
    className = '',
    disabled,
    ...props
}) => {
    return (
        <button
            {...props}
            disabled={disabled || loading}
            className={`ui-button ui-button-${variant} ui-button-${size} ${loading ? 'is-loading' : ''} ${className}`}
        >
            {loading && <span className="ui-button-spinner" />}
            {icon && <span className="ui-button-icon">{icon}</span>}
            {children && <span className="ui-button-content-text">{children}</span>}
        </button>
    );
};

export default Button;
