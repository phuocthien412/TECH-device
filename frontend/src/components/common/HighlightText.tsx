import React from 'react';

interface HighlightTextProps {
    text: string;
    query: string;
}

/**
 * A component that highlights substrings within a text based on a search query.
 * It is case-insensitive and handles multiple search terms if separated by spaces.
 */
const HighlightText: React.FC<HighlightTextProps> = ({ text, query }) => {
    if (!query || !query.trim() || !text) {
        return <>{text}</>;
    }

    // Split query into terms and escape special regex characters
    const terms = query
        .trim()
        .split(/\s+/)
        .filter((t) => t.length > 0)
        .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

    if (terms.length === 0) {
        return <>{text}</>;
    }

    // Combine terms into a single regex (OR logic)
    const regex = new RegExp(`(${terms.join('|')})`, 'gi');
    const parts = text.split(regex);

    return (
        <>
            {parts.map((part, i) => {
                const isMatch = regex.test(part);
                return isMatch ? (
                    <mark
                        key={i}
                        style={{
                            backgroundColor: 'rgba(20, 184, 166, 0.2)', // Teal-500 equivalent with opacity
                            color: '#0d9488', // Teal-600
                            padding: '0 2px',
                            borderRadius: '2px',
                            fontWeight: '600'
                        }}
                    >
                        {part}
                    </mark>
                ) : (
                    <span key={i}>{part}</span>
                );
            })}
        </>
    );
};

export default HighlightText;
