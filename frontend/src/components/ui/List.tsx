import React from 'react';

interface ListProps<T> {
    dataSource: T[];
    renderItem: (item: T, index: number) => React.ReactNode;
    className?: string;
}

const List = <T,>({ dataSource, renderItem, className = '' }: ListProps<T>) => {
    return (
        <ul className={`ui-list ${className}`.trim()}>
            {dataSource.map((item, index) => (
                <li key={index} className="ui-list-item">
                    {renderItem(item, index)}
                </li>
            ))}
        </ul>
    );
};

export default List;
