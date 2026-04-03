import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Grip } from 'lucide-react';

interface SortableWidgetWrapperProps {
    id: string;
    children: React.ReactNode;
    colSpan?: number;
    isEditMode?: boolean;
}

const SortableWidgetWrapper: React.FC<SortableWidgetWrapperProps> = ({
    id,
    children,
    colSpan = 12,
    isEditMode = false,
}) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id });

    const style = {
        transform: CSS.Translate.toString(transform),
        transition,
        zIndex: isDragging ? 10 : 1,
        opacity: isDragging ? 0.8 : 1,
        position: 'relative' as const,
    };

    return (
        <div ref={setNodeRef} style={style} className={`sortable-widget widget-span-${colSpan} ${isEditMode ? 'is-edit-mode' : ''}`}>
            {isEditMode && (
                <div
                    className="sortable-widget-drag-handle"
                    {...attributes}
                    {...listeners}
                    title="Drag to reposition"
                    style={{ touchAction: 'none' }}
                >
                    <Grip size={16} />
                </div>
            )}
            {children}
        </div>
    );
};

export default SortableWidgetWrapper;
