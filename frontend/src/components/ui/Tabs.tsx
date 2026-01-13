import React from 'react';

export type TabItem = {
    key: string;
    label: React.ReactNode;
    children: React.ReactNode;
};

interface TabsProps {
    items: TabItem[];
    defaultActiveKey?: string;
    activeKey?: string;
    onChange?: (key: string) => void;
    className?: string;
}

const Tabs: React.FC<TabsProps> = ({ items, defaultActiveKey, activeKey, onChange, className = '' }) => {
    const initialKey = defaultActiveKey ?? items[0]?.key ?? '';
    const [internalKey, setInternalKey] = React.useState(initialKey);

    React.useEffect(() => {
        if (defaultActiveKey && activeKey === undefined) {
            setInternalKey(defaultActiveKey);
        }
    }, [defaultActiveKey, activeKey]);

    const currentKey = activeKey ?? internalKey;
    const activeItem = items.find((item) => item.key === currentKey) ?? items[0];

    return (
        <div className={`ui-tabs ${className}`.trim()}>
            <div className="ui-tabs-nav">
                {items.map((item) => (
                    <button
                        key={item.key}
                        type="button"
                        className={`ui-tab-button ${item.key === currentKey ? 'is-active' : ''}`.trim()}
                        onClick={() => {
                            if (activeKey === undefined) {
                                setInternalKey(item.key);
                            }
                            onChange?.(item.key);
                        }}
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
