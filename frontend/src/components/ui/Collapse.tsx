import React from 'react';
import { ChevronDown } from 'lucide-react';

export type CollapseItem = {
    key: string;
    label: React.ReactNode;
    children: React.ReactNode;
};

interface CollapseProps {
    items: CollapseItem[];
    defaultActiveKeys?: string[];
    accordion?: boolean;
    className?: string;
}

const Collapse: React.FC<CollapseProps> = ({
    items,
    defaultActiveKeys = [],
    accordion = false,
    className = ''
}) => {
    const [openKeys, setOpenKeys] = React.useState<string[]>(defaultActiveKeys);

    const toggleKey = (key: string) => {
        setOpenKeys((prev) => {
            if (prev.includes(key)) {
                return prev.filter((item) => item !== key);
            }
            return accordion ? [key] : [...prev, key];
        });
    };

    return (
        <div className={`ui-collapse ${className}`.trim()}>
            {items.map((item) => {
                const isOpen = openKeys.includes(item.key);
                return (
                    <div key={item.key} className="ui-collapse-item">
                        <button
                            type="button"
                            className="ui-collapse-header"
                            onClick={() => toggleKey(item.key)}
                        >
                            <span>{item.label}</span>
                            <ChevronDown className={`ui-collapse-icon ${isOpen ? 'is-open' : ''}`} size={16} />
                        </button>
                        {isOpen && <div className="ui-collapse-content">{item.children}</div>}
                    </div>
                );
            })}
        </div>
    );
};

export default Collapse;
