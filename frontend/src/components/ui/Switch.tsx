import React from 'react';

interface SwitchProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
    disabled?: boolean;
    className?: string;
}

const Switch: React.FC<SwitchProps> = ({ checked, onChange, disabled = false, className = '' }) => {
    return (
        <label className={`ui-switch ${disabled ? 'is-disabled' : ''} ${className}`.trim()}>
            <input
                type="checkbox"
                checked={checked}
                onChange={(event) => onChange(event.target.checked)}
                disabled={disabled}
            />
            <span className="ui-switch-slider" />
        </label>
    );
};

export default Switch;
