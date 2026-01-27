import React from 'react';

type AvatarShape = 'circle' | 'square';

interface AvatarProps {
    src?: string;
    alt?: string;
    size?: number;
    shape?: AvatarShape;
    fallback?: React.ReactNode;
    className?: string;
}

const Avatar: React.FC<AvatarProps> = ({
    src,
    alt,
    size = 40,
    shape = 'circle',
    fallback,
    className = ''
}) => {
    return (
        <div
            className={`ui-avatar ui-avatar-${shape} ${className}`.trim()}
            style={{ width: size, height: size }}
        >
            {src ? (
                <img src={src} alt={alt || ''} />
            ) : (
                <span className="ui-avatar-fallback">{fallback}</span>
            )}
        </div>
    );
};

export default Avatar;
