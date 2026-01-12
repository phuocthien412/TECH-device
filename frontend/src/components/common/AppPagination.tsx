import React from 'react';
import { Pagination } from 'antd';

export interface AppPaginationProps {
    current: number;
    pageSize: number;
    total: number;
    onChange: (page: number, pageSize?: number) => void;
    showSizeChanger?: boolean;
    showQuickJumper?: boolean;
    showTotal?: (total: number, range: [number, number]) => React.ReactNode;
    size?: 'default' | 'small';
    pageSizeOptions?: number[];
    hideOnSinglePage?: boolean;
    align?: 'left' | 'center' | 'right';
    className?: string;
    style?: React.CSSProperties;
}

const getJustifyContent = (align?: 'left' | 'center' | 'right') => {
    if (align === 'left') return 'flex-start';
    if (align === 'center') return 'center';
    return 'flex-end';
};

const AppPagination: React.FC<AppPaginationProps> = ({
    current,
    pageSize,
    total,
    onChange,
    showSizeChanger = true,
    showQuickJumper = false,
    showTotal,
    size = 'default',
    pageSizeOptions,
    hideOnSinglePage = false,
    align = 'right',
    className,
    style
}) => {
    return (
        <div
            className={className}
            style={{
                display: 'flex',
                justifyContent: getJustifyContent(align),
                marginTop: 16,
                ...style
            }}
        >
            <Pagination
                current={current}
                pageSize={pageSize}
                total={total}
                onChange={onChange}
                showSizeChanger={showSizeChanger}
                showQuickJumper={showQuickJumper}
                showTotal={showTotal}
                size={size}
                pageSizeOptions={pageSizeOptions}
                hideOnSinglePage={hideOnSinglePage}
            />
        </div>
    );
};

export default AppPagination;
