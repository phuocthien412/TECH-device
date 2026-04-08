import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import '../../styles/admin/app-pagination/app-pagination.css';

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

const DEFAULT_PAGE_SIZES = [8, 10, 12, 20, 24, 50];

const getJustifyContent = (align?: 'left' | 'center' | 'right') => {
    if (align === 'left') return 'flex-start';
    if (align === 'center') return 'center';
    return 'flex-end';
};

const buildPages = (current: number, totalPages: number) => {
    if (totalPages <= 7) {
        return Array.from({ length: totalPages }, (_, idx) => idx + 1);
    }

    const pages = new Set<number>();
    pages.add(1);
    pages.add(totalPages);
    pages.add(current);
    pages.add(current - 1);
    pages.add(current + 1);
    pages.add(2);
    pages.add(totalPages - 1);

    const filtered = Array.from(pages)
        .filter((page) => page >= 1 && page <= totalPages)
        .sort((a, b) => a - b);

    const result: Array<number | 'ellipsis'> = [];
    let last = 0;
    filtered.forEach((page) => {
        if (page - last > 1) {
            result.push('ellipsis');
        }
        result.push(page);
        last = page;
    });

    return result;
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
    useConfirmPopup();
    const [jumpValue, setJumpValue] = useState('');
    const [activeEllipsis, setActiveEllipsis] = useState<string | null>(null);
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safeCurrent = Math.min(Math.max(current, 1), totalPages);
    const pages = useMemo(() => buildPages(safeCurrent, totalPages), [safeCurrent, totalPages]);
    const sizes = pageSizeOptions && pageSizeOptions.length > 0 ? pageSizeOptions : DEFAULT_PAGE_SIZES;
    const pageOptions = useMemo(() => Array.from({ length: totalPages }, (_, idx) => idx + 1), [totalPages]);

    const start = total === 0 ? 0 : (safeCurrent - 1) * pageSize + 1;
    const end = Math.min(total, safeCurrent * pageSize);

    if (hideOnSinglePage && totalPages <= 1) {
        return null;
    }

    const handlePageChange = (page: number) => {
        const nextPage = Math.min(Math.max(page, 1), totalPages);
        setActiveEllipsis(null);
        setJumpValue('');
        onChange(nextPage, pageSize);
    };

    const handleSizeChange = (value: number) => {
        const nextPage = 1;
        onChange(nextPage, value);
    };

    return (
        <div
            className={`app-pagination app-pagination-${size} ${className || ''}`.trim()}
            style={{
                display: 'flex',
                justifyContent: getJustifyContent(align),
                marginTop: 16,
                ...style
            }}
        >
            <div className="app-pagination-inner">
                {showTotal && (
                    <div className="app-pagination-total">
                        {showTotal(total, [start, end])}
                    </div>
                )}

                <div className="app-pagination-controls">
                    <div className="app-pagination-nav-pair">
                        <button
                            type="button"
                            className="app-pagination-button app-pagination-button-nav"
                            onClick={() => handlePageChange(1)}
                            disabled={safeCurrent === 1}
                            aria-label="First page"
                        >
                            <ChevronsLeft size={16} />
                        </button>
                        <button
                            type="button"
                            className="app-pagination-button app-pagination-button-nav"
                            onClick={() => handlePageChange(safeCurrent - 1)}
                            disabled={safeCurrent === 1}
                            aria-label="Previous page"
                        >
                            <ChevronLeft size={16} />
                        </button>
                    </div>

                    <div className="app-pagination-pages">
                        {pages.map((page, idx) =>
                            page === 'ellipsis' ? (
                                <div key={`ellipsis-${idx}`} className="app-pagination-ellipsis-wrap">
                                    <button
                                        type="button"
                                        className="app-pagination-ellipsis"
                                        aria-label="Jump to page"
                                        onClick={() => {
                                            const key = `ellipsis-${idx}`;
                                            setActiveEllipsis((prev) => (prev === key ? null : key));
                                        }}
                                    >
                                        ...
                                    </button>

                                    {activeEllipsis === `ellipsis-${idx}` && (
                                        <div className="app-pagination-ellipsis-panel">
                                            <input
                                                type="number"
                                                min={1}
                                                max={totalPages}
                                                placeholder="Page"
                                                value={jumpValue}
                                                onChange={(event) => setJumpValue(event.target.value)}
                                                onKeyDown={(event) => {
                                                    if (event.key === 'Enter') {
                                                        const value = Number(jumpValue);
                                                        if (!Number.isNaN(value)) {
                                                            handlePageChange(value);
                                                        }
                                                    }
                                                }}
                                            />
                                            <select
                                                defaultValue=""
                                                onChange={(event) => {
                                                    const value = Number(event.target.value);
                                                    if (!Number.isNaN(value) && value > 0) {
                                                        handlePageChange(value);
                                                    }
                                                }}
                                            >
                                                <option value="" disabled>
                                                    Chọn trang
                                                </option>
                                                {pageOptions.map((pageOption) => (
                                                    <option key={pageOption} value={pageOption}>
                                                        Trang {pageOption}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <button
                                    key={page}
                                    type="button"
                                    className={`app-pagination-page ${page === safeCurrent ? 'is-active' : ''}`}
                                    onClick={() => handlePageChange(page)}
                                >
                                    {page}
                                </button>
                            )
                        )}
                    </div>

                    <div className="app-pagination-nav-pair">
                        <button
                            type="button"
                            className="app-pagination-button app-pagination-button-nav"
                            onClick={() => handlePageChange(safeCurrent + 1)}
                            disabled={safeCurrent === totalPages}
                            aria-label="Next page"
                        >
                            <ChevronRight size={16} />
                        </button>
                        <button
                            type="button"
                            className="app-pagination-button app-pagination-button-nav"
                            onClick={() => handlePageChange(totalPages)}
                            disabled={safeCurrent === totalPages}
                            aria-label="Last page"
                        >
                            <ChevronsRight size={16} />
                        </button>
                    </div>
                </div>

                {showSizeChanger && (
                    <div className="app-pagination-size">
                        <span>Rows</span>
                        <select
                            value={pageSize}
                            onChange={(event) => handleSizeChange(Number(event.target.value))}
                        >
                            {sizes.map((sizeOption) => (
                                <option key={sizeOption} value={sizeOption}>
                                    {sizeOption}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                {showQuickJumper && (
                    <div className="app-pagination-jumper">
                        <span>Go</span>
                        <input
                            type="number"
                            min={1}
                            max={totalPages}
                            value={jumpValue}
                            onChange={(event) => setJumpValue(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    const value = Number(jumpValue);
                                    if (!Number.isNaN(value)) {
                                        handlePageChange(value);
                                    }
                                }
                            }}
                        />
                    </div>
                )}
            </div>
        </div>
    );
};

export default AppPagination;
