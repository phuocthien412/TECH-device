import React from 'react';
import { Lock, Eye, EyeOff } from 'lucide-react';

interface PasswordFieldProps {
    id: string;
    label: string;
    value: string | undefined;
    placeholder?: string;
    autoComplete?: string;
    error?: string;
    show: boolean;
    onToggle: () => void;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

const PasswordField: React.FC<PasswordFieldProps> = ({
    id, label, value, placeholder, autoComplete, error, show, onToggle, onChange
}) => (
    <div className="admin-profile-field">
        <label className="admin-profile-label" htmlFor={id}>{label}</label>
        <div className={`admin-input ${error ? 'is-error' : ''}`}>
            <Lock className="admin-input-icon" />
            <input
                id={id}
                type={show ? 'text' : 'password'}
                value={value ?? ''}
                onChange={onChange}
                placeholder={placeholder}
                className="admin-input-control"
                autoComplete={autoComplete}
            />
            <button
                type="button"
                className="admin-password-toggle"
                onClick={onToggle}
            >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
        </div>
        {error && <span className="admin-profile-error">{error}</span>}
    </div>
);

export default PasswordField;
