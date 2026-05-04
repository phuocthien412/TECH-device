import React from 'react';
import { CSS } from '@dnd-kit/utilities';
import { useSortable } from '@dnd-kit/sortable';
import { GripVertical, Move } from 'lucide-react';
import type { DeviceRawData, SpecAttribute } from '../../../../types/device';

export const SortableCategory = ({ id, children, isDragging }: { id: string; children: React.ReactNode; isDragging?: boolean }) => {
    const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.3 : 1,
    };
    return (
        <div ref={setNodeRef} style={style} className="visual-spec-category-wrapper">
            <div className="visual-spec-category-row">
                <button type="button" {...attributes} {...listeners} className="visual-spec-drag-handle" title="Drag">
                    <GripVertical size={18} />
                </button>
                <div className="visual-spec-category-content">{children}</div>
            </div>
        </div>
    );
};

export const SortableAttribute = ({ id, children, isDragging }: { id: string; children: React.ReactNode; isDragging?: boolean }) => {
    const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.3 : 1,
    };
    return (
        <div ref={setNodeRef} style={style} className="visual-spec-attr-card">
            <button type="button" {...attributes} {...listeners} className="visual-spec-drag-handle" title="Drag">
                <GripVertical size={16} />
            </button>
            <div className="visual-spec-attr-content">{children}</div>
        </div>
    );
};

export const CategoryOverlay = ({ category }: { category: NonNullable<DeviceRawData['specifications']>[number] }) => (
    <div className="visual-spec-overlay-card">
        <div className="visual-spec-overlay-header">
            <div className="visual-spec-overlay-title">
                <Move size={16} />
                <span>{category.category || 'Untitled Category'}</span>
            </div>
            <span className="visual-spec-badge">{category.attributes?.length || 0}</span>
        </div>
    </div>
);

export const AttributeOverlay = ({ attr }: { attr: SpecAttribute }) => (
    <div className="visual-spec-overlay-attr">
        <Move size={16} />
        <input className="visual-spec-input" value={attr.key} disabled />
        <div className="visual-spec-separator" />
        <input className="visual-spec-input" value={attr.value} disabled />
    </div>
);
