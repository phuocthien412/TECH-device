import React from 'react';

export type TabItem = {
    key: string;
    label: React.ReactNode;
    children: React.ReactNode;
};

interface TabsProps {
    items: TabItem[];
    defaultActiveKey?: string;
    className?: string;
}

const Tabs: React.FC<TabsProps> = ({ items, defaultActiveKey, className = '' }) => {
    const initialKey = defaultActiveKey ?? items[0]?.key ?? '';
    const [activeKey, setActiveKey] = React.useState(initialKey);

    React.useEffect(() => {
        if (defaultActiveKey) {
            setActiveKey(defaultActiveKey);
        }
    }, [defaultActiveKey]);

    const activeItem = items.find((item) => item.key === activeKey) ?? items[0];

    return (
        <div className={`ui-tabs ${className}`.trim()}>
            <div className="ui-tabs-nav">
                {items.map((item) => (
                    <button
                        key={item.key}
                        type="button"
                        className={`ui-tab-button ${item.key === activeKey ? 'is-active' : ''}`.trim()}
                        onClick={() => setActiveKey(item.key)}
                    >
                        {item.label}
                    </button>
                ))}
            </div>
            <div className="ui-tab-panel">{activeItem?.children}</div>
        </div>
    );
};

export default Tabs;
