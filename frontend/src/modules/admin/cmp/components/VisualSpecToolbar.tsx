import React from 'react';
import { Plus, Minimize2, Maximize2, Undo2, RotateCcw } from 'lucide-react';

interface VisualSpecToolbarProps {
    isColumnMode: boolean;
    onCollapseAll: () => void;
    onExpandAll: () => void;
    onUndo: () => void;
    onReset: () => void;
    onAddCategory: () => void;
    canUndo: boolean;
}

export const VisualSpecToolbar: React.FC<VisualSpecToolbarProps> = ({
    isColumnMode,
    onCollapseAll,
    onExpandAll,
    onUndo,
    onReset,
    onAddCategory,
    canUndo
}) => {
    return (
        <div className={`visual-spec-toolbar ${isColumnMode ? 'is-column' : 'is-row'}`}>
            <div className="visual-spec-toolbar-left">
                <h3 className="visual-spec-title">Specifications</h3>
                <div className="visual-spec-toolbar-actions">
                    <button type="button" className="ui-button ui-button-ghost" onClick={onCollapseAll} title="Collapse All">
                        <Minimize2 size={16} />
                    </button>
                    <button type="button" className="ui-button ui-button-ghost" onClick={onExpandAll} title="Expand All">
                        <Maximize2 size={16} />
                    </button>
                    <span className="visual-spec-divider" />
                    <button
                        type="button"
                        className="ui-button ui-button-ghost"
                        onClick={onUndo}
                        disabled={!canUndo}
                        title="Undo"
                    >
                        <Undo2 size={16} />
                    </button>
                    <button type="button" className="ui-button ui-button-ghost ui-button-danger" onClick={onReset} title="Reset to Initial">
                        <RotateCcw size={16} />
                    </button>
                </div>
            </div>
            <button
                type="button"
                className="ui-button ui-button-primary"
                onClick={onAddCategory}
            >
                <Plus size={16} />
                Add Category
            </button>
        </div>
    );
};
