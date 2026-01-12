import React from 'react';

interface SpinnerProps {
    size?: number;
    className?: string;
    label?: string;
}

const Spinner: React.FC<SpinnerProps> = ({ size = 32, className = '', label }) => {
    return (
        <div className={`ui-spinner ${className}`.trim()} aria-live="polite">
            <svg
                className="ui-spinner-icon"
                width={size}
                height={size}
                viewBox="0 0 50 50"
                aria-hidden="true"
            >
                <circle
                    className="ui-spinner-track"
                    cx="25"
                    cy="25"
                    r="20"
                    fill="none"
                    strokeWidth="5"
                />
                <circle
                    className="ui-spinner-head"
                    cx="25"
                    cy="25"
                    r="20"
                    fill="none"
                    strokeWidth="5"
                />
            </svg>
            {label && <span className="ui-spinner-label">{label}</span>}
        </div>
    );
};

export default Spinner;
