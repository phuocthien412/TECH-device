import React from 'react';

type InputAffixProps = {
    suffix?: React.ReactNode;
    prefix?: React.ReactNode;
    rows?: number;
};

type SingleLineProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'prefix'> & {
    multiline?: false;
};

type MultiLineProps = Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'prefix'> & {
    multiline: true;
};

type InputProps = (SingleLineProps | MultiLineProps) & InputAffixProps;

const Input: React.FC<InputProps> = ({
    multiline = false,
    rows,
    suffix,
    prefix,
    className = '',
    style,
    ...props
}) => {
    if (multiline) {
        return (
            <textarea
                {...(props as React.TextareaHTMLAttributes<HTMLTextAreaElement>)}
                rows={rows ?? 3}
                className={`ui-input ui-textarea ${className}`}
                style={style}
            />
        );
    }

    const hasAffix = suffix || prefix;

    if (hasAffix) {
        return (
            <div className={`ui-input-wrapper ${className}`} style={style}>
                {prefix && <span className="ui-input-prefix">{prefix}</span>}
                <input
                    {...(props as React.InputHTMLAttributes<HTMLInputElement>)}
                    className="ui-input"
                />
                {suffix && <span className="ui-input-suffix">{suffix}</span>}
            </div>
        );
    }

    return (
        <input
            {...(props as React.InputHTMLAttributes<HTMLInputElement>)}
            className={`ui-input ${className}`}
            style={style}
        />
    );
};

export default Input;
